export function calculateTotalPrice(ticketPrice: number, tickets: number): number {
  if (!Number.isFinite(ticketPrice) || ticketPrice < 0) {
    throw new Error('Ticket price must be a non-negative number');
  }
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new Error('Tickets must be a whole number of at least 1');
  }

  const priceInCents = Math.round(ticketPrice * 100);
  return (priceInCents * tickets) / 100;
}
