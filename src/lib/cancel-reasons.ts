/** Ready-made cancel reasons. The customer reads these in the email and on the order page. */
export const CANCEL_REASONS = [
  "The part is not available right now",
  "We couldn't reach you by phone to confirm the order",
  "You asked us to cancel it",
  "This was a duplicate of another order",
  "The part doesn't fit your bike model",
  "We can't deliver to this address",
] as const;
export const OTHER_REASON = "OTHER";

/** Chosen reason plus the optional details, as one line. */
export function cancelReasonText(pick: string, details: string) {
  const d = details.trim();
  if (pick === OTHER_REASON) {
    if (d.length < 3) throw new Error("Write the reason in the details box");
    return d.slice(0, 300);
  }
  if (!(CANCEL_REASONS as readonly string[]).includes(pick)) throw new Error("Choose why the order is cancelled");
  return (d ? `${pick}. ${d}` : pick).slice(0, 300);
}
