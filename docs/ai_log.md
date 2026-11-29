# AI Use Log – Team 6, Python Panthers

Policy reminder: every team member must be able to explain every line of code. Record 5–10 important
prompts. Include at least one case where the AI was wrong and how we caught it.

| # | Date | Member | Tool | Prompt (short) | What the AI suggested | What we changed / rejected, and why |
|---|---|---|---|---|---|---|
| 1 | 2026-11-29 | _name_ | Claude (Claude Code) | Read the project handbook and set up the repo structure, data download script, helper functions, starter notebook and Streamlit app | Folder layout, `scripts/download_data.py`, `src/portfolio.py` (returns, volatility, max drawdown, Sharpe, beta), notebook skeleton with a 9-step cleaning log, Streamlit app with 6 inputs and 5 tabs | _TODO: what we reviewed, changed or removed. Every takeaway and recommendation was left blank for us to write from our own results._ |
| 2 | 2026-11-29 | _name_ | Claude (Claude Code) | Make the app look more modern and explain numbers for an average user; move away from Streamlit | Rebuilt the app in Dash (allowed by the handbook) with custom CSS, a plain-English summary sentence, KPI cards with risk labels, ₩ amounts instead of percentages, and a glossary tab. Rule-of-thumb thresholds (e.g. volatility under 15% = low risk) live in `src/explain.py` | _TODO: check the thresholds and wording, and decide if we agree. Deployment moves from Streamlit Cloud to Render._ |
| 3 | 2026-11-29 | _name_ | Claude (Claude Code) | Rebuild the dashboard in React / Next.js (professor allowed any tool) | Split the app in two: a FastAPI backend (`api/main.py`) that calls our existing `src/portfolio.py` and `src/explain.py`, and a Next.js front end (`web/`) that only draws the screen. Tested every endpoint, ran a production build, and checked every tab in the browser. Fixed date inputs spilling out of the sidebar and clipped chart labels | _TODO: each member should be able to explain one request end to end (slider → `lib/api.js` → `/api/analyze` → `pf` functions → JSON → chart)._ |
| 4 | 2026-11-29 | _name_ | Claude (Claude Code) + vidIQ X search + UI/UX Pro Max skill | The dashboard looks like generic AI output; find dashboard designs on X and redesign | Searched trending X dashboard posts, studied the top ones, and redesigned the front end as "The Portfolio Ledger": paper and ink, serif headlines, a scorecard table, Korean red-up/blue-down colours with a Western switch. Sources are in `docs/design_notes.md` | We asked to clone a post's design; the AI declined to copy one designer's work and used the shared patterns as inspiration instead (copying would be a copyright/plagiarism problem). _TODO: say whether we agree._ |
| 5 | 2026-11-29 | _name_ | Claude (Claude Code) | The website is confusing for average people; turn it into a story that explains what it is, what it shows and why to trust it | Rebuilt the page as a scrolling story (question → answer → how it works → result → worst fall → why it worked → was it luck → how sure are we) with the calculator at the end. Added a "remove each stock" test and a beta check on the last year to `scripts/export_default.py`, so every claim is calculated by our code | The AI warned that the result is driven by SK Hynix (+929%) and that a plain "diversification wins" story would mislead; the leave-one-out test showed the mix still beats KOSPI without any single stock. It also kept the 3 stocks whose beta changed visible instead of hiding them. _TODO: check the wording in each chapter._ |

## Cases where the AI was wrong
Two real ones from the setup session (2026-11-29). Check them yourselves so you can explain them in Q&A:

1. **Extreme-returns check listed 12,960 rows of NaN.** The AI wrote `check[check.abs() > 0.20].stack()`, expecting
   `stack()` to drop missing values. In pandas 3 it no longer does, so the output was every cell. We noticed because
   the table was huge and empty, and fixed it with `.stack().dropna()`. After the fix only 2 rows remain (Samsung and
   SK Hynix on 2026-07-31, when KOSPI also rose 18 %), and we kept them as genuine moves. _TODO: find the news._
2. **Wrong reason for zero-volume rows.** The AI's first cleaning-log reason said zero-volume Korean rows were market
   holidays. Looking at the actual dates (e.g. 2022-02-08, 2022-02-21 to 23) showed the Korean market was open, so these
   are gaps in Yahoo's data, not holidays. We corrected the reason.

Other mistakes to watch for:
- AI code that reads `df['Adj Close']`: newer yfinance versions adjust prices by default and that column may not exist (KeyError).
- Annualising volatility by multiplying by 252 instead of √252.
- Converting mixed-timezone dates with `utc=True`, which moves every Korean trading date back one day.
- Regressing Korean stocks on the S&P 500 using same-day returns, which understates beta because Seoul closes before New York opens.
