// The waitlist: when a seat frees up, the person who has waited longest is offered it
// for a limited time, and then it passes to the next person.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db/connection.js';
import { createMockPaymentGateway } from '../src/lib/mockPaymentGateway.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { createBookingService } from '../src/services/bookingService.js';
import { createEventService } from '../src/services/eventService.js';
import { createWaitlistService } from '../src/services/waitlistService.js';

const OFFER_SECONDS = 15 * 60;

// A clock the test controls, so "15 minutes later" takes no time.
async function setUp({ capacity = 1 } = {}) {
  let time = Date.parse('2026-12-02T12:00:00Z');
  const now = () => new Date(time);
  const advance = (seconds) => {
    time += seconds * 1000;
  };

  const db = openDatabase();
  const repository = createSqliteRepository({ db });
  const waitlist = createWaitlistService({ repository, now, offerSeconds: OFFER_SECONDS });
  const bookings = createBookingService({
    repository,
    paymentGateway: createMockPaymentGateway(),
    waitlistService: waitlist,
    now,
  });
  const events = createEventService({ repository });
  const event = await events.createEvent('org-1', { title: 'Waitlist Night', city: 'Lagos', startsAt: '2030-01-01T17:00:00Z' });
  const tier = await events.addTier('org-1', event.id, { name: 'General', priceCents: 500000, capacity });
  await events.publishEvent('org-1', event.id);
  return { db, repository, waitlist, bookings, tier, advance };
}

const statusOf = async (waitlist, userId) => (await waitlist.listMine(userId))[0].status;

describe('waitlist', () => {
  it('offers a freed seat to the person who has waited longest, and holds it for them', async () => {
    const { repository, waitlist, bookings, tier, advance } = await setUp();
    const booked = await bookings.book('buyer', { tierId: tier.id, quantity: 1 });
    await waitlist.join('ada', tier.id);
    advance(1);
    await waitlist.join('bola', tier.id);

    await bookings.cancel('buyer', booked.reference);

    assert.equal(await statusOf(waitlist, 'ada'), 'offered');
    assert.equal(await statusOf(waitlist, 'bola'), 'waiting');
    // The seat is held for Ada, so it still counts as sold and nobody else can book it.
    assert.equal((await repository.findTier(tier.id)).sold, 1);
    repository.close();
  });

  it('passes an unclaimed offer to the next person once the time is up', async () => {
    const { repository, waitlist, bookings, tier, advance } = await setUp();
    const booked = await bookings.book('buyer', { tierId: tier.id, quantity: 1 });
    await waitlist.join('ada', tier.id);
    advance(1);
    await waitlist.join('bola', tier.id);
    await bookings.cancel('buyer', booked.reference);

    advance(OFFER_SECONDS + 1);
    await waitlist.expireOffers();

    assert.equal(await statusOf(waitlist, 'ada'), 'expired');
    assert.equal(await statusOf(waitlist, 'bola'), 'offered');
    assert.equal((await repository.findTier(tier.id)).sold, 1);
    repository.close();
  });

  it('two accepts of the same offer create exactly one booking', async () => {
    const { db, repository, waitlist, bookings, tier } = await setUp();
    const booked = await bookings.book('buyer', { tierId: tier.id, quantity: 1 });
    await waitlist.join('ada', tier.id);
    await bookings.cancel('buyer', booked.reference);
    const [entry] = await waitlist.listMine('ada');

    const results = await Promise.allSettled([waitlist.accept('ada', entry.id), waitlist.accept('ada', entry.id)]);

    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    const { count } = db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE tier_id = ? AND status = 'pending'").get(tier.id);
    assert.equal(count, 1);
    repository.close();
  });

  it('two expiry sweeps at once free the seat only once', async () => {
    const { repository, waitlist, bookings, tier, advance } = await setUp();
    const booked = await bookings.book('buyer', { tierId: tier.id, quantity: 1 });
    await waitlist.join('ada', tier.id);
    advance(1);
    await waitlist.join('bola', tier.id);
    await bookings.cancel('buyer', booked.reference);

    advance(OFFER_SECONDS + 1);
    await Promise.all([waitlist.expireOffers(), waitlist.expireOffers()]);

    // Bola holds the one seat. If it had been freed twice, sold would drop to 0 while Bola still holds an offer.
    assert.equal(await statusOf(waitlist, 'bola'), 'offered');
    assert.equal((await repository.findTier(tier.id)).sold, 1);
    repository.close();
  });

  it('cancelling a booking of 3 tickets offers 3 seats to the first 3 people', async () => {
    const { repository, waitlist, bookings, tier, advance } = await setUp({ capacity: 3 });
    const booked = await bookings.book('buyer', { tierId: tier.id, quantity: 3 });
    for (const name of ['ada', 'bola', 'chi', 'dayo']) {
      await waitlist.join(name, tier.id);
      advance(1);
    }

    await bookings.cancel('buyer', booked.reference);

    assert.deepEqual(
      await Promise.all(['ada', 'bola', 'chi', 'dayo'].map((name) => statusOf(waitlist, name))),
      ['offered', 'offered', 'offered', 'waiting'],
    );
    assert.equal((await repository.findTier(tier.id)).sold, 3);
    repository.close();
  });
});