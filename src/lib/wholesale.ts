/**
 * Dealer (wholesale) price. The tier % comes off the retail PROFIT only, never the whole price:
 *   dealer price = cost + (retail − cost) × (1 − pct/100)
 * e.g. cost 800, retail 1000, 15% → 800 + 200 × 0.85 = 970.
 * Rounded to whole taka, never below cost, never above retail. Items sold at or below cost get no dealer discount.
 * A product with no cost price yet (0, i.e. never received through a purchase) sells at retail: its profit is unknown.
 */
export function dealerPrice(retail: number, cost: number, pct: number): number {
  const p = Math.min(Math.max(pct, 0), 100);
  if (!(cost > 0) || !(retail > cost) || p === 0) return retail;
  const raw = cost + (retail - cost) * (1 - p / 100);
  return Math.min(retail, Math.max(Math.round(raw), Math.round(cost * 100) / 100));
}

/** Label for a tier, e.g. "Gold dealer · 15% of profit off". */
export const tierLabel = (name: string, pct: number) => `${name} · ${pct}% off profit`;
