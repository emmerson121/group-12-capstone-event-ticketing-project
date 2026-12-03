// import { DomainError } from '../domain/errors.js';
// import { newId, referenceCode } from '../domain/ids.js';
// import { requireActor } from './eventService.js';

// export const WAITLIST_OFFER_SECONDS = 15 * 60;

// export function createWaitlistService({ repository, now = () => new Date(), offerSeconds = WAITLIST_OFFER_SECONDS }) {
//   async function offerNext(tierId) {
//     const tier = await repository.findTier(tierId);
//     if (!tier || tier.capacity - tier.sold <= 0) return null;

//     const entries = await repository.listWaitlistEntries(tierId);
//     if (entries.length === 0) return null;
//     const next = entries[0];

//     if (!(await repository.reserveSeats(tierId, 1))) return null;
//     const offerExpiresAt = new Date(now().getTime() + offerSeconds * 1000).toISOString();
//     if (!(await repository.offerWaitlistEntry(next.id, offerExpiresAt))) {
//       await repository.releaseSeats(tierId, 1);
//       return null;
//     }
//     return { ...next, status: 'offered', offerExpiresAt };
//   }

//   async function expireOffers() {
//     const expired = await repository.listExpiredWaitlistOffers(now().toISOString());
//     for (const entry of expired) {
//       await repository.releaseSeats(entry.tierId, 1);
//       await repository.updateWaitlistEntry({ ...entry, status: 'expired', offerExpiresAt: null });
//       await offerNext(entry.tierId);
//     }
//   }

//   return {
//     offerNext,
//     expireOffers,

//     async join(actorId, tierId) {
//       requireActor(actorId);
//       if (!tierId) throw new DomainError('VALIDATION', 'tierId is required');
//       const tier = await repository.findTier(tierId);
//       if (!tier) throw new DomainError('NOT_FOUND', 'Ticket tier not found');
//       if (tier.sold < tier.capacity) throw new DomainError('NOT_SOLD_OUT', 'This tier still has seats available');

//       const existing = await repository.findWaitlistEntry(tierId, actorId);
//       if (existing && existing.status !== 'expired') {
//         throw new DomainError('ALREADY_ON_WAITLIST', 'You are already on this waitlist');
//       }

//       const event = await repository.findEvent(tier.eventId);
//       if (existing?.status === 'expired') {
//         return repository.updateWaitlistEntry({
//           ...existing,
//           status: 'waiting',
//           joinedAt: now().toISOString(),
//           offerExpiresAt: null,
//         });
//       }
//       const entry = await repository.insertWaitlistEntry({
//         id: newId(),
//         tierId,
//         eventId: event.id,
//         userId: actorId,
//         status: 'waiting',
//         joinedAt: now().toISOString(),
//       });
//       return entry;
//     },

//     async listMine(actorId) {
//       return repository.listWaitlistForUser(requireActor(actorId));
//     },

//     async accept(actorId, entryId) {
//       requireActor(actorId);
//       const entry = await repository.findWaitlistEntryById(entryId);
//       if (!entry) throw new DomainError('NOT_FOUND', 'Waitlist offer not found');
//       if (entry.userId !== actorId) throw new DomainError('FORBIDDEN', 'This offer belongs to another attendee');
//       if (entry.status !== 'offered') throw new DomainError('OFFER_EXPIRED', 'This waitlist offer is no longer available');
//       if (new Date(entry.offerExpiresAt).getTime() <= now().getTime()) {
//         await repository.releaseSeats(entry.tierId, 1);
//         await repository.updateWaitlistEntry({ ...entry, status: 'expired', offerExpiresAt: null });
//         await offerNext(entry.tierId);
//         throw new DomainError('OFFER_EXPIRED', 'This waitlist offer has expired');
//       }

//       const tier = await repository.findTier(entry.tierId);
//       let reference;
//       do {
//         reference = referenceCode();
//       } while (await repository.findBookingByReference(reference));

//       const booking = await repository.insertBooking({
//         id: newId(),
//         reference,
//         userId: actorId,
//         eventId: entry.eventId,
//         tierId: entry.tierId,
//         quantity: 1,
//         amountCents: tier.priceCents,
//         status: 'pending',
//         createdAt: now().toISOString(),
//       });
//       await repository.updateWaitlistEntry({ ...entry, status: 'accepted', offerExpiresAt: null });
//       const { id, userId, chargeId, ...visible } = booking;
//       return { ...visible, holdUntil: new Date(now().getTime() + 10 * 60 * 1000).toISOString() };
//     },
//   };
// }

import { DomainError } from '../domain/errors.js';
import { newId, referenceCode } from '../domain/ids.js';
import { requireActor } from './eventService.js';

export const WAITLIST_OFFER_SECONDS = 15 * 60;

export function createWaitlistService({ repository, now = () => new Date(), offerSeconds = WAITLIST_OFFER_SECONDS }) {
  // NEW: now offers EVERY free seat, not just one. A cancelled booking of 3 tickets frees 3 seats,
  // so up to 3 people (longest waiting first) get an offer. Returns the first offer made, or null.
  async function offerNext(tierId) {
    const offered = [];
    for (;;) {
      const tier = await repository.findTier(tierId);
      if (!tier || tier.capacity - tier.sold <= 0) break;

      const entries = await repository.listWaitlistEntries(tierId);
      if (entries.length === 0) break;

      // The seat is held (counted as sold) for the person we offer it to, so nobody else can book it.
      if (!(await repository.reserveSeats(tierId, 1))) break;
      const offerExpiresAt = new Date(now().getTime() + offerSeconds * 1000).toISOString();

      // NEW: if another request already offered the first person, try the next one in line
      // instead of giving up, so two seats freed at the same moment both get offered.
      let taken = false;
      for (const entry of entries) {
        if (await repository.offerWaitlistEntry(entry.id, offerExpiresAt)) {
          offered.push({ ...entry, status: 'offered', offerExpiresAt });
          taken = true;
          break;
        }
      }
      if (!taken) {
        await repository.releaseSeats(tierId, 1);
        break;
      }
    }
    return offered[0] ?? null;
  }

  async function expireOffers() {
    const nowIso = now().toISOString(); // NEW: one fixed time for the whole sweep
    const expired = await repository.listExpiredWaitlistOffers(nowIso);
    for (const entry of expired) {
      // NEW: only the request that actually flips the offer to "expired" frees the seat.
      // Without this, two sweeps (or a sweep plus an accept) freed the same seat twice.
      if (await repository.expireWaitlistOffer(entry.id, nowIso)) {
        await repository.releaseSeats(entry.tierId, 1);
        await offerNext(entry.tierId);
      }
    }
  }

  return {
    offerNext,
    expireOffers,

    async join(actorId, tierId) {
      requireActor(actorId);
      if (!tierId) throw new DomainError('VALIDATION', 'tierId is required');
      const tier = await repository.findTier(tierId);
      if (!tier) throw new DomainError('NOT_FOUND', 'Ticket tier not found');
      if (tier.sold < tier.capacity) throw new DomainError('NOT_SOLD_OUT', 'This tier still has seats available');

      const existing = await repository.findWaitlistEntry(tierId, actorId);
      if (existing && existing.status !== 'expired') {
        throw new DomainError('ALREADY_ON_WAITLIST', 'You are already on this waitlist');
      }

      const event = await repository.findEvent(tier.eventId);
      if (existing?.status === 'expired') {
        return repository.updateWaitlistEntry({
          ...existing,
          status: 'waiting',
          joinedAt: now().toISOString(),
          offerExpiresAt: null,
        });
      }
      const entry = await repository.insertWaitlistEntry({
        id: newId(),
        tierId,
        eventId: event.id,
        userId: actorId,
        status: 'waiting',
        joinedAt: now().toISOString(),
      });
      return entry;
    },

    async listMine(actorId) {
      return repository.listWaitlistForUser(requireActor(actorId));
    },

    async accept(actorId, entryId) {
      requireActor(actorId);
      const entry = await repository.findWaitlistEntryById(entryId);
      if (!entry) throw new DomainError('NOT_FOUND', 'Waitlist offer not found');
      if (entry.userId !== actorId) throw new DomainError('FORBIDDEN', 'This offer belongs to another attendee');
      if (entry.status !== 'offered') throw new DomainError('OFFER_EXPIRED', 'This waitlist offer is no longer available');

      // NEW: claim the offer in one atomic step BEFORE creating the booking. Two accepts at the same
      // moment used to both pass the status check above and both create a booking for one held seat.
      const nowIso = now().toISOString();
      if (!(await repository.claimWaitlistOffer(entry.id, nowIso))) {
        // Either the time ran out, or another request claimed it first.
        if (await repository.expireWaitlistOffer(entry.id, nowIso)) {
          await repository.releaseSeats(entry.tierId, 1);
          await offerNext(entry.tierId);
        }
        throw new DomainError('OFFER_EXPIRED', 'This waitlist offer has expired');
      }

      const tier = await repository.findTier(entry.tierId);
      let reference;
      do {
        reference = referenceCode();
      } while (await repository.findBookingByReference(reference));

      let booking;
      try {
        booking = await repository.insertBooking({
          id: newId(),
          reference,
          userId: actorId,
          eventId: entry.eventId,
          tierId: entry.tierId,
          quantity: 1,
          amountCents: tier.priceCents,
          status: 'pending',
          createdAt: now().toISOString(),
        });
      } catch (error) {
        // NEW: the booking was not saved, so hand the offer back instead of losing the seat.
        await repository.updateWaitlistEntry({ ...entry, status: 'offered' });
        throw error;
      }
      const { id, userId, chargeId, ...visible } = booking;
      return { ...visible, holdUntil: new Date(now().getTime() + 10 * 60 * 1000).toISOString() };
    },
  };
}
