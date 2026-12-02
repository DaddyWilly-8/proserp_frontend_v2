/**
 * Amounts between -0.05 and 0.05 are rounding noise in reports: treat them
 * as 0 so they neither show a stray minus sign nor look like a real balance.
 */
export const AMOUNT_ZERO_TOLERANCE = 0.05;

export const zeroIfNegligible = (value: number | null | undefined): number => {
  const n = Number(value) || 0;
  return Math.abs(n) <= AMOUNT_ZERO_TOLERANCE ? 0 : n;
};
