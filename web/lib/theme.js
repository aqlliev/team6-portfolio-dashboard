// Chart colours for the "Ledger" design: a three-colour composition (60-30-10)
//   ivory paper (base) · evergreen (primary: your portfolio) · antique gold (accent).
// Up/down have their own colours and never reuse the brand colours.
//
// Korean stock apps (and KRX) show rises in RED and falls in BLUE, the opposite of Western apps.
// Our client is a Korean investor, so 'kr' is the default; 'west' switches to green-up / red-down.

export const INK = '#151A18';
export const INK_SOFT = '#5F6762';
export const GREY = '#A7A99F';
export const PAPER = '#F5F2EB';
export const RULE = '#DAD5C9';
export const BRAND = '#16302B';   // evergreen
export const ACCENT = '#D4A84B';  // antique gold

const CONVENTIONS = {
  kr:   { up: '#B81D30', down: '#1F5BD0', label: 'Korean colours: red = up, blue = down' },
  west: { up: '#127A55', down: '#C4352D', label: 'Western colours: green = up, red = down' },
};

export function palette(convention = 'kr') {
  const c = CONVENTIONS[convention] ?? CONVENTIONS.kr;
  return {
    ...c,
    ink: INK, inkSoft: INK_SOFT, grey: GREY, paper: PAPER, rule: RULE,
    brand: BRAND, accent: ACCENT,
  };
}
