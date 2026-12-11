import { describe, expect, it } from 'vitest';
import { calculateTotalPrice } from '../../src/modules/bookings/bookings.pricing.js';

describe('calculateTotalPrice (unit)', () => {
  it('computes exact total price without floating-point drift', () => {
    expect(calculateTotalPrice(19.99, 3)).toBe(59.97);
    expect(calculateTotalPrice(0.1, 3)).toBe(0.3);
    expect(calculateTotalPrice(125.5, 4)).toBe(502);
    expect(calculateTotalPrice(0, 5)).toBe(0);
  });

  it('throws when tickets is not a positive whole number or ticketPrice is negative', () => {
    expect(() => calculateTotalPrice(50, 0)).toThrow();
    expect(() => calculateTotalPrice(50, -2)).toThrow();
    expect(() => calculateTotalPrice(50, 1.5)).toThrow();
    expect(() => calculateTotalPrice(-10, 2)).toThrow();
  });
});
