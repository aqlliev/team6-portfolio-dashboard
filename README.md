# Build and Track a Portfolio: Stock Market Dashboard

**Team 6 – Python Panthers** · Programming for Business Analytics · Final Group Project

> Educational analysis only, not investment advice.

**Live website:** https://team6-portfolio-dashboard.vercel.app
**Live API (used by the website):** https://team6-portfolio-api.onrender.com/docs
The API runs on Render's free plan, which sleeps when unused. The website still opens instantly:
it ships the default analysis as `web/public/default-analysis.json` (made by
`python scripts/export_default.py` with the same Python code as the API) and wakes the API in the
background. Only the first *change* after a quiet period can take up to a minute.
**After changing the data or the calculations, re-run `python scripts/export_default.py` and commit
the file**, or the first view will show old numbers.

## Business question
A client, a Korean retail investor with **₩100,000,000** to invest, wants to know how a mix of
Korean and US stocks would have performed over the last 5 years (Nov 2021 – Nov 2026) compared
with the market before they decide how to invest. We measure each stock's return, risk (volatility,
maximum drawdown), how the stocks move together (correlation), how strongly each one follows the
market (beta), and how an equal-weight portfolio compares with the benchmark (Sharpe ratio).

## Repository structure
```
team6/
├── data/
│   ├── raw_prices.csv        # downloaded by scripts/download_data.py (long format, untouched)
│   ├── clean_prices.csv      # written by the notebook after cleaning (wide format)
│   └── metadata.csv          # ticker -> name, sector, country, local benchmark
├── notebook/
│   └── portfolio_analysis.ipynb
├── app/                      # ORIGINAL dashboard (Dash), kept as a backup
│   ├── app.py                # Dash "Portfolio Dashboard"
│   └── assets/style.css      # app styling (loaded automatically by Dash)
├── api/
│   └── main.py               # NEW: FastAPI backend, calculates everything with src/
├── web/                      # NEW: Next.js (React) front end, draws the dashboard
│   ├── app/page.js           #   the dashboard page (state + calls to the API)
│   ├── app/layout.js, globals.css
│   ├── components/           #   Sidebar, Summary (story + KPI cards), Charts, Plot, Glossary
│   └── lib/api.js            #   the only file that talks to the API
├── src/
│   ├── portfolio.py          # our own finance functions, shared by notebook and app
│   └── explain.py            # turns numbers into plain-language labels for the app
├── scripts/
│   └── download_data.py      # one-off download from Yahoo Finance -> data/raw_prices.csv
├── docs/
│   ├── ai_log.md             # AI use log (export to ai_log.pdf)
│   └── contribution_sheet.md
├── report.pdf                # (to add)
├── slides.pdf                # (to add)
├── requirements.txt
└── README.md
```

## How to run
```bash
# 1. Create a virtual environment and install packages (Python 3.10+; tested with 3.12, pandas 3.1)
python -m venv .venv
.venv\Scripts\activate          # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt

# 2. (Optional) Re-download prices. data/raw_prices.csv is already in the repo,
#    so you can skip this step if Yahoo Finance is unavailable.
python scripts/download_data.py

# 3. Run the notebook top to bottom (this also writes data/clean_prices.csv)
jupyter notebook notebook/portfolio_analysis.ipynb

# 4a. NEW dashboard (Next.js + FastAPI): needs TWO terminals, see "Run the Next.js dashboard" below.
# 4b. Old Dash dashboard (still works on its own), then open http://127.0.0.1:8050
python app/app.py
```

### Run the Next.js dashboard
Requires Node.js 18.18 or newer (check with `node -v`).

**Easiest (Windows): double-click `start-dashboard.cmd`** in the project folder. It opens two windows
(API + website) and then the browser at http://localhost:3000. Close both windows to stop.

Common problems if you start it by hand:
- *"npm.ps1 cannot be loaded because running scripts is disabled"*: PowerShell blocks `npm`.
  Type `npm.cmd` instead of `npm` (e.g. `npm.cmd run dev`).
- *"only one usage of each socket address"* / *"port in use"*: the dashboard is already running
  in another window. Close it first.
- *"Missing script: dev"*: you are in the wrong folder. Run npm commands inside `team6\web`.

**Terminal 1, the API (Python):**
```bash
cd C:\Users\PC\Documents\team6
.venv\Scripts\activate
pip install -r requirements.txt        # first time only (adds fastapi + uvicorn)
uvicorn api.main:app --reload --port 8000
```
Check it at http://127.0.0.1:8000/docs (FastAPI's built-in page where you can try every endpoint).

**Terminal 2, the front end (Node.js):**
```bash
cd C:\Users\PC\Documents\team6\web
npm.cmd install                        # first time only
npm.cmd run dev
```
Then open http://localhost:3000. Keep both terminals running.

## How it works (architecture)
```
 Browser (localhost:3000)            FastAPI (127.0.0.1:8000)             Our Python code
 ┌──────────────────────┐   JSON    ┌───────────────────────────┐        ┌──────────────────┐
 │ Next.js / React       │ ───────▶ │ api/main.py                │ ─────▶ │ src/portfolio.py │
 │ sidebar, cards, charts│ ◀─────── │ validates input, returns   │ ◀───── │ src/explain.py   │
 └──────────────────────┘           │ numbers + chart data       │        └──────────────────┘
                                    └───────────────────────────┘
                                         reads data/clean_prices.csv once at start-up
```
- **Separation of concerns.** React only *shows* things; Python *calculates* them. No finance formula
  exists in JavaScript, so every number on screen comes from the same functions the notebook uses.
- **One user action, step by step.** The user moves a slider → React updates its `choices` state →
  after a 300 ms pause (so dragging doesn't send dozens of requests) `web/lib/api.js` sends the choices
  to `POST /api/analyze` → FastAPI picks the date window from `clean_prices.csv`, computes daily
  returns, the weighted portfolio, return, volatility, drawdown, Sharpe, correlation and beta with
  `src/portfolio.py`, adds plain-language labels with `src/explain.py`, and replies with JSON →
  React stores the reply and redraws the cards and Plotly charts.
- **Why two servers?** The analysis stays in Python (the language of the course and of our notebook),
  while React/Next.js gives full control over the interface. Browsers block requests between different
  ports by default, so the API explicitly allows `localhost:3000` (CORS, in `api/main.py`).

| Endpoint | Method | What it returns |
|---|---|---|
| `/api/meta` | GET | Stock list, benchmarks, available dates, default risk-free rate (fills the sidebar) |
| `/api/analyze` | POST | Summary sentence numbers, 4 KPI cards, data for every chart |
| `/api/prices/{ticker}?start=&end=` | GET | One stock's price with 50- and 200-day moving averages |
| `/api/download` | POST | CSV of daily returns for the chosen stocks, portfolio and benchmark |

`/api/analyze` and `/api/download` receive the six sidebar inputs as JSON, e.g.
`{"stocks": ["AAPL", "005930.KS"], "weights": {"AAPL": 50, "005930.KS": 50}, "start": "2021-11-29",
"end": "2026-11-27", "benchmark": "^KS11", "amount": 100000000, "rf": 2.5}`.
Weights can be on any scale; `pf.normalise_weights` rescales them to add up to 100%.

**Why Next.js + FastAPI (and the old Dash app):** the handbook lists Streamlit, Gradio or Dash, and we
first built the dashboard in Dash. Our professor later allowed any tool, so we moved the interface to
Next.js (React) for more control over the UI, and kept all calculations in Python behind a FastAPI
backend. The Dash app in `app/` still works and is our backup for the demo.

### Deploying online (free)
The two halves are deployed separately. `data/clean_prices.csv` must be committed to GitHub first.

1. **API on [Render](https://render.com):** New → Web Service → connect the GitHub repo →
   build command `pip install -r requirements.txt` →
   start command `uvicorn api.main:app --host 0.0.0.0 --port $PORT`.
   Note the address Render gives you, e.g. `https://team6-api.onrender.com`.
2. **Front end on [Vercel](https://vercel.com):** Add New → Project → the same repo →
   Root Directory `web` → Environment Variable `NEXT_PUBLIC_API_URL` = the Render address → Deploy.
3. **Back on Render**, add the environment variable `ALLOWED_ORIGINS` = the Vercel address
   (e.g. `https://team6-portfolio.vercel.app`) so the API accepts requests from it (CORS).

Render's free plan sleeps when unused, so the first page load can take ~1 minute. Open the site a few
minutes before presenting. **Backup plan:** run both servers on a laptop (see above), or the old
Dash app with `python app/app.py`.

## Stocks and benchmarks
| Ticker | Company | Sector | Country |
|---|---|---|---|
| 005930.KS | Samsung Electronics | Technology | KR |
| 000660.KS | SK Hynix | Technology | KR |
| 105560.KS | KB Financial Group | Banking | KR |
| 005380.KS | Hyundai Motor | Consumer / Autos | KR |
| AAPL | Apple | Technology | US |
| MSFT | Microsoft | Technology | US |
| JPM | JPMorgan Chase | Banking | US |
| KO | Coca-Cola | Consumer goods | US |
| ^KS11 | KOSPI | Benchmark | KR |
| ^GSPC | S&P 500 | Benchmark | US |
| ^IRX | 13-week US T-bill yield | Risk-free rate | US |

## Key assumptions
- Prices are dividend- and split-adjusted (yfinance `auto_adjust=True`).
- Returns are in each stock's **local currency** (no KRW/USD conversion), noted as a limitation.
- Portfolio returns assume weights are rebalanced daily (weighted sum of daily returns).
- Annualisation uses 252 trading days; volatility scales by √252.
- Korean stocks' beta is estimated against KOSPI and US stocks' beta against the S&P 500, because
  the Korean market closes before the US market opens, which makes same-day KR-vs-US regressions
  understate beta.

## Team
| Member | Main responsibility |
|---|---|
| Member A | Data download, cleaning log, Q1–Q2, max drawdown |
| Member B | Q3–Q4, beta regression, report |
| Member C | Web app (Next.js + FastAPI), deployment, slides |
