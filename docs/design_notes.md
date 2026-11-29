# Design notes: "The Portfolio Ledger"

## Why we redesigned
The first versions used default dashboard styling (white rounded cards, Inter font, indigo accent).
It looked like every template, so we redesigned the front end around a clear idea:
**a financial newspaper page that explains one investment decision in plain words.**

## Research (29 Nov 2026)
We searched X for well-received dashboard designs posted in the last 3 months (vidIQ X search,
posts with 10k+ views), then looked at the top ones. We took **ideas**, not their designs:

| Post | What we noticed | What we used |
|---|---|---|
| [@augustasdesign, "the most detailed dashboard I've ever built"](https://x.com/augustasdesign/status/2110393766754341153) (834 likes) | Near-black monochrome, small grey labels, one big number, tiny bar sparklines | One big number with a small label; a sparkline under it |
| [@AfolabiDewale, "Finance dashboard ui design"](https://x.com/AfolabiDewale/status/2095077867381981411) (318 likes) | Black/white/grey only, one inverted black block for the headline figures, black bar charts | The inverted black hero block; ink-coloured charts instead of rainbow colours |
| [@vietdanng, "this style of Finance Dashboard"](https://x.com/vietdanng/status/2121177537266999769) (349 likes) | Images did not load without logging in | Not used |

The common pattern: **monochrome base, colour only where it means something.**
We also generated a design system with the UI/UX Pro Max skill (it suggested IBM Plex, high
contrast, sharp corners and green-for-gains on dark). We kept IBM Plex and the sharp, high-contrast
look, but chose paper instead of a dark background so long explanations stay easy to read.

## Our own decisions
- **Korean red/blue.** Korean stock apps and KRX show rises in **red** and falls in **blue**, the
  opposite of Western apps. Our client is a Korean investor, so this is the default, with a switch
  for Western colours (green up, red down). The choice is remembered in the browser.
- **Scorecard table instead of four identical cards.** Each row compares "your portfolio" with the
  market side by side, marks the better side with ●, and says what the number means in one sentence.
- **Type:** Instrument Serif for headlines and big figures (newspaper feel), IBM Plex Sans for text,
  IBM Plex Mono for every number so digits line up.
- **Paper and ink:** warm off-white paper `#F3F0E8`, ink `#141414`, hairline rules, no rounded
  corners or drop shadows. Muted text `#66625A` keeps a 5.3:1 contrast ratio (passes WCAG AA).
- **Numbered sections** (01 Growth … 06 Words, explained), like a printed report's index.
- **Phones:** results come first and the controls move below; the scorecard turns into one small
  block per measure.

## Round 2: marigold and less noise (29 Nov 2026)
- **Brand colour is now marigold `#FFC629`** instead of black: the hero block, the highlighted "better
  side" in the scorecard, the active section marker and the main button. Ink on marigold is about 12:1
  contrast. Marigold is never used for gains or losses, which stay red/blue (or green/red).
- **One clear message first.** The hero now answers the question in a sentence, e.g. "This mix beat
  KOSPI: more money and smaller falls." The sentence is chosen in Python (`src/explain.py: verdict`)
  from two comparisons (money at the end, worst fall), so it is never more optimistic than the numbers.
- **Removed noise:** the repeated "short version" paragraph, the "What it means" column (merged into the
  row hints), the ● footnote (the better cell is highlighted instead), the 8 greyed stock names in the
  growth legend (only "your mix" vs "the market" now), the source strip under the title (moved to the
  footer), and the risk-free rate input (folded into "Advanced").

## Round 3: three-colour palette and motion (29 Nov 2026)
Bright marigold on cream looked like a sticky note, so we moved to a **60-30-10 composition**:

| Share | Colour | Where |
|---|---|---|
| 60% | Ivory `#F5F2EB` | page background |
| 30% | Evergreen `#16302B` | hero block, selected chips and buttons, the portfolio's chart line |
| 10% | Antique gold `#D4A84B` | hero offset shadow, "better side" highlight, active section, main button |

We chose evergreen over navy because in Korean apps blue means "down". Contrast (WCAG): ivory on
evergreen 12.6:1, gold on evergreen 6.4:1, ink on gold 8.0:1. The Korean "up" red was darkened to
`#B81D30` so it also passes 4.5:1 on the gold highlight.

**Motion**: every animation explains a change, lasts 0.2–0.9 s and eases out:
- sections rise in one after another when the page loads, and each chart panel rises in when you open it;
- the big ₩ number counts from the old value to the new one when you change the mix;
- the hero line draws itself from left to right;
- the verdict sentence fades in when it changes;
- scorecard values that changed glow gold once (unchanged values stay still);
- a thin gold bar slides along the top while new numbers are being calculated;
- buttons and chips respond to hover and press.
Everything switches off for users who turn on "reduce motion" in their operating system.

## Accessibility checks we did
Every chart has a text description (`aria-label`); toggle buttons use `aria-pressed`; all inputs
have labels; focus outlines are visible; animations switch off for users who ask for reduced motion;
no horizontal scrolling at 375 px or 1440 px wide.
