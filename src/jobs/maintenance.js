export function createMaintenance({ repository, waitlistService, now = () => new Date(), holdSeconds = 10 * 60 }) {
  return {
    async run() {
      const current = now();
      const cutoff = new Date(current.getTime() - holdSeconds * 1000).toISOString();
      let releasedPending = 0;
      for (const booking of await repository.listPendingBookings()) {
        if (booking.createdAt > cutoff) continue;

        // Only the request that actually cancels the booking frees its seats.
        if (await repository.cancelPendingBooking(booking.reference, current.toISOString())) {
          await repository.releaseSeats(booking.tierId, booking.quantity);
          await waitlistService.offerNext(booking.tierId);
          releasedPending += 1;
        }
      }
      await waitlistService.expireOffers();
      return { releasedPending };
    },
  };
}
