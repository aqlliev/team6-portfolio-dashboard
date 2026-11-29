// Display-only helpers. They format numbers the API already calculated; no finance logic here.

export const pct = (x, digits = 0) => `${(x * 100).toFixed(digits)}%`;
export const signedPct = (x, digits = 0) => `${x >= 0 ? '+' : ''}${pct(x, digits)}`;

// Same rule as won_short() in src/explain.py, so the animated number lands on exactly the API's text.
export const wonShort = (amount) => {
  const sign = amount < 0 ? '-' : '';
  const x = Math.abs(amount);
  if (x >= 1e9) return `${sign}₩${(x / 1e9).toFixed(2)}B`;
  if (x >= 1e6) return `${sign}₩${(x / 1e6).toFixed(1)}M`;
  return `${sign}₩${Math.round(x).toLocaleString('en-US')}`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2022-10-14' -> 'Oct 2022'
export const monthYear = (iso) => {
  const [y, m] = iso.split('-');
  return `${MONTHS[Number(m) - 1]} ${y}`;
};

// '2022-10-14' -> '14 Oct 2022'
export const longDate = (iso) => {
  const [y, m, d] = iso.split('-');
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
};
