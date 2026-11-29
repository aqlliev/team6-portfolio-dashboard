"""Portfolio API (Team 6, Python Panthers), built with FastAPI.

This is the "brain" of the new Next.js dashboard. The React front end (web/) only draws the screen;
every number it shows is calculated here with OUR OWN functions in src/portfolio.py and labelled
with src/explain.py, so the notebook, the old Dash app and this API all share one source of truth.

Run from the repo root:   uvicorn api.main:app --reload --port 8000
Interactive docs (try every endpoint in the browser):   http://127.0.0.1:8000/docs
"""
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parents[1]
sys.path.append(str(ROOT))
from src import explain as ex          # noqa: E402  plain-language labels
from src import portfolio as pf        # noqa: E402  our finance functions

# ====================================================================== data (loaded once at start-up)
prices = pd.read_csv(ROOT / 'data' / 'clean_prices.csv', index_col='Date', parse_dates=True)
meta = pd.read_csv(ROOT / 'data' / 'metadata.csv')
stocks_meta = meta[meta['Type'] == 'Stock'].set_index('Ticker')
ALL_STOCKS = stocks_meta.index.tolist()
NAMES = meta.set_index('Ticker')['Name'].to_dict()
BENCHMARKS = {'^KS11': 'KOSPI', '^GSPC': 'S&P 500'}
DEFAULT_RF = round(float(prices['^IRX'].mean()), 2)   # ^IRX is already in percent

app = FastAPI(title='Portfolio API', description='Team 6 portfolio analytics, used by the Next.js dashboard.')

# The website and this API live at different addresses. Browsers block calls between different
# addresses unless the API allows it (CORS). We allow:
#   - the local Next.js dev server (localhost:3000),
#   - our website on Vercel: any https://<something>.vercel.app address (production and preview links),
#   - any extra address listed in the ALLOWED_ORIGINS environment variable (comma-separated).
# This is safe here because the API only serves public, read-only data: no logins, cookies or user data.
EXTRA_ORIGINS = [o.strip().rstrip('/') for o in os.environ.get('ALLOWED_ORIGINS', '').split(',') if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=['http://localhost:3000', 'http://127.0.0.1:3000', *EXTRA_ORIGINS],
    allow_origin_regex=r'https://[a-z0-9-]+\.vercel\.app',
    allow_methods=['*'],
    allow_headers=['*'],
)


# ====================================================================== helpers
def to_list(series, digits=5):
    """pandas Series -> plain list for JSON. NaN (e.g. first 59 days of rolling volatility) -> None.

    Numbers are rounded so the phone downloads less: 5 decimals for returns/percentages
    (0.00001 = 0.001%), and digits=0 for won amounts (no one needs fractions of a won).
    """
    return [None if pd.isna(v) else round(float(v), digits) for v in series]


def to_dates(index):
    return [d.strftime('%Y-%m-%d') for d in index]


def iso(ts):
    return None if ts is None else ts.strftime('%Y-%m-%d')


class AnalyzeRequest(BaseModel):
    """What the user chose in the sidebar. Same six inputs as the Dash app."""
    stocks: list[str]
    weights: dict[str, float] = {}     # ticker -> slider value (any scale, we rescale to 100%)
    start: str                         # 'YYYY-MM-DD'
    end: str
    benchmark: str = '^KS11'
    amount: float = 100_000_000        # Korean won
    rf: float = DEFAULT_RF             # risk-free rate in % per year


def compute(req):
    """Validate the request, then return daily returns of the stocks, the portfolio and the benchmark."""
    stocks = [t for t in req.stocks if t in ALL_STOCKS]
    if len(stocks) < 2:
        raise HTTPException(400, 'Pick at least two stocks.')
    if req.benchmark not in BENCHMARKS:
        raise HTTPException(400, f'Unknown benchmark {req.benchmark}.')

    # Any stock without a weight gets an equal share; pf.normalise_weights rescales them to add up to 1.
    raw = {t: max(req.weights.get(t, 100 / len(stocks)), 0) for t in stocks}
    if sum(raw.values()) == 0:
        raw = {t: 1 for t in stocks}
    weights = pf.normalise_weights(raw)

    window = prices.loc[req.start:req.end]
    if len(window) < 30:
        raise HTTPException(400, 'Please choose a period of at least about 30 trading days.')
    returns = pf.daily_returns(window[stocks + list(BENCHMARKS)])
    port = pf.portfolio_returns(returns, weights).rename('Your portfolio')
    bench = returns[req.benchmark].rename(BENCHMARKS[req.benchmark])
    return stocks, weights, window, returns, port, bench


# ====================================================================== endpoints
@app.get('/api/meta')
def get_meta():
    """Everything the front end needs to build the sidebar: stock list, benchmarks, date range."""
    return {
        'stocks': [{'ticker': t, 'name': NAMES[t], 'sector': row['Sector'], 'country': row['Country'],
                    'benchmark': row['LocalBenchmark']} for t, row in stocks_meta.iterrows()],
        'benchmarks': [{'ticker': k, 'name': v} for k, v in BENCHMARKS.items()],
        'min_date': iso(prices.index.min()),
        'max_date': iso(prices.index.max()),
        'default_rf': DEFAULT_RF,
        'default_amount': 100_000_000,
    }


@app.post('/api/analyze')
def analyze(req: AnalyzeRequest):
    """All headline numbers and chart data for one set of sidebar choices (the Dash 'update_dashboard')."""
    stocks, weights, window, returns, port, bench = compute(req)
    b_name = bench.name
    amount = req.amount or 100_000_000
    rf = (req.rf or 0) / 100

    # ---------------- headline numbers (KPI cards + summary sentence)
    p_total, b_total = pf.total_return(port), pf.total_return(bench)
    p_final, b_final = amount * (1 + p_total), amount * (1 + b_total)
    p_vol, b_vol = pf.annual_volatility(port), pf.annual_volatility(bench)
    p_dd, b_dd = pf.drawdown_details(port), pf.drawdown_details(bench)
    p_sharpe, b_sharpe = pf.sharpe_ratio(port, rf), pf.sharpe_ratio(bench, rf)

    def label(fn, value):
        text, color = fn(value)
        return {'text': text, 'color': color}

    headline, tone = ex.verdict(p_final, b_final, p_dd['max_drawdown'], b_dd['max_drawdown'], b_name)
    summary = {
        'verdict': {'headline': headline, 'tone': tone},
        'benchmark_name': b_name,
        'amount': amount, 'amount_text': ex.won_short(amount),
        'start': iso(window.index[0]), 'end': iso(returns.index[-1]),
        'portfolio': {
            'final': p_final, 'final_text': ex.won_short(p_final),
            'total_return': p_total, 'cagr': pf.annual_return(port),
            'volatility': p_vol, 'risk': label(ex.risk_level, p_vol),
            'max_drawdown': p_dd['max_drawdown'], 'loss_at_worst_text': ex.won_short(amount * p_dd['max_drawdown']),
            'peak': iso(p_dd['peak']), 'trough': iso(p_dd['trough']), 'recovery': iso(p_dd['recovery']),
            'sharpe': p_sharpe, 'sharpe_label': label(ex.sharpe_level, p_sharpe),
        },
        'benchmark': {
            'final': b_final, 'final_text': ex.won_short(b_final),
            'total_return': b_total, 'volatility': b_vol, 'risk': label(ex.risk_level, b_vol),
            'max_drawdown': b_dd['max_drawdown'],
            'sharpe': b_sharpe, 'sharpe_label': label(ex.sharpe_level, b_sharpe),
        },
        'difference_text': ex.won_short(abs(p_final - b_final)),
        'beat_benchmark': bool(p_final >= b_final),
    }

    # ---------------- growth of the invested amount (Growth tab + hero line)
    # Only the portfolio and the benchmark: the page shows single stocks in "Stock by stock" instead.
    growth = {
        'dates': to_dates(returns.index),
        'portfolio': to_list(amount * (1 + pf.cumulative_returns(port)), digits=0),
        'benchmark': to_list(amount * (1 + pf.cumulative_returns(bench)), digits=0),
    }

    # ---------------- drawdown + 60-day rolling volatility (Ups & downs tab)
    both = pd.concat([port, bench], axis=1)
    dd = pf.drawdown_series(both)
    roll = pf.rolling_volatility(both, 60)
    risk = {
        'drawdown': {'portfolio': to_list(dd['Your portfolio']), 'benchmark': to_list(dd[b_name])},
        'rolling': {'portfolio': to_list(roll['Your portfolio']), 'benchmark': to_list(roll[b_name])},
    }

    # ---------------- correlation (Diversification tab)
    corr = returns[stocks].corr()
    upper = np.triu(np.ones(corr.shape, dtype=bool), k=1)       # each pair once, no diagonal
    pairs = corr.where(upper).stack().dropna()                   # pandas 3: stack() keeps NaN, so drop it
    hi, lo = pairs.idxmax(), pairs.idxmin()
    correlation = {
        'labels': [NAMES[t] for t in stocks],
        'matrix': [[float(v) for v in row] for row in corr.values],
        'most_alike': {'pair': [NAMES[hi[0]], NAMES[hi[1]]], 'value': float(pairs.max()),
                       'words': ex.corr_words(pairs.max())},
        'best_balance': {'pair': [NAMES[lo[0]], NAMES[lo[1]]], 'value': float(pairs.min()),
                         'words': ex.corr_words(pairs.min())},
    }

    # ---------------- beta, each stock against its OWN market (Market sensitivity tab)
    betas = []
    for t in stocks:
        local = stocks_meta.loc[t, 'LocalBenchmark']
        b = pf.estimate_beta(returns[t], returns[local])
        betas.append({'ticker': t, 'name': NAMES[t], 'beta': float(b['beta']),
                      'r_squared': float(b['r_squared']), 'market': BENCHMARKS[local],
                      'sentence': ex.beta_sentence(NAMES[t], b['beta'], BENCHMARKS[local])})
    betas.sort(key=lambda x: x['beta'])

    # ---------------- risk vs reward table (Stock by stock tab)
    table = pf.summary_table(pd.concat([returns[stocks], port, bench], axis=1), rf)
    scatter = [{'name': NAMES.get(name, name),
                'kind': 'portfolio' if name == 'Your portfolio' else 'benchmark' if name == b_name else 'stock',
                'volatility': float(row['Annual volatility']), 'cagr': float(row['Annual return (CAGR)']),
                'total_return': float(row['Total return']), 'max_drawdown': float(row['Max drawdown']),
                'sharpe': float(row['Sharpe ratio'])}
               for name, row in table.iterrows()]

    return {'weights': {t: float(w) for t, w in weights.items()}, 'summary': summary, 'growth': growth,
            'risk': risk, 'correlation': correlation, 'beta': betas, 'scatter': scatter}


@app.get('/api/prices/{ticker}')
def price_with_moving_averages(ticker: str, start: str, end: str):
    """One stock's price with 50- and 200-day moving averages (the 'Price trend' chart)."""
    if ticker not in ALL_STOCKS:
        raise HTTPException(404, f'Unknown ticker {ticker}.')
    window = prices.loc[start:end, ticker]
    return {'ticker': ticker, 'name': NAMES[ticker], 'dates': to_dates(window.index),
            'price': to_list(window, 2), 'ma50': to_list(window.rolling(50).mean(), 2),
            'ma200': to_list(window.rolling(200).mean(), 2)}


@app.post('/api/download')
def download_csv(req: AnalyzeRequest):
    """Daily returns of the portfolio, benchmark and each chosen stock, as a CSV file."""
    stocks, _, _, returns, port, bench = compute(req)
    out = pd.concat([port, bench, returns[stocks]], axis=1)
    filename = f'portfolio_returns_{req.start[:10]}_{req.end[:10]}.csv'
    return Response(out.to_csv(), media_type='text/csv',
                    headers={'Content-Disposition': f'attachment; filename="{filename}"'})
