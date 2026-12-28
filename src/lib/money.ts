// Money is stored as whole paise (1 rupee = 100 paise) so sums never drift.

export const MAX_AMOUNT_PAISE = 1_000_000_000_000; // technical ceiling: Rs 1,000 crore per entry

/**
 * Turns what a person typed ("1,250.50") into paise. Returns null when it is
 * not a valid amount: empty, not a number, zero or negative, more than two
 * decimals, or above the ceiling.
 */
export function toPaise(input: string | number): number | null {
  const text = String(input).trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole = "0", fraction = ""] = text.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise) || paise <= 0 || paise > MAX_AMOUNT_PAISE) return null;
  return paise;
}

const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

export function formatMoney(paise: number): string {
  return formatter.format(paise / 100);
}
