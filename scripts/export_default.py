"""Save the website's ready-made numbers as small files that ship with the website.

1. web/public/default-analysis.json : the calculator's DEFAULT view (all 8 stocks, equal weights,
   full period, vs KOSPI, ₩100M), so the page shows results instantly while the free API wakes up.
2. web/public/story.json : every fact the story chapters state ("was it one lucky stock?",
   "do the stocks move together?", "does the model hold on data it never saw?", data counts).
   The story text never says a number this script did not calculate.

All numbers come from the same code as the API (api/main.py → src/portfolio.py, src/explain.py),
plus scikit-learn for the train/test check (as in the notebook).

Run from the repo root after changing the data or the calculations, then commit both files:
    python scripts/export_default.py
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score

ROOT = Path(__file__).resolve().parents[1]
sys.path.append(str(ROOT))
from api.main import ALL_STOCKS, BENCHMARKS, NAMES, AnalyzeRequest, analyze, get_meta, prices, stocks_meta  # noqa: E402
from src import explain as ex  # noqa: E402
from src import portfolio as pf  # noqa: E402

OUT = ROOT / 'web' / 'public'
OUT.mkdir(parents=True, exist_ok=True)


def write(name, payload):
    path = OUT / name
    path.write_text(json.dumps(payload, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
    print(f'Wrote {path.relative_to(ROOT)} ({path.stat().st_size / 1024:.0f} KB)')


def equal(stocks):
    return {t: round(100 / len(stocks)) for t in stocks}   # same as equalWeights() in the website


def iso(ts):
    return None if ts is None else pd.Timestamp(ts).strftime('%Y-%m-%d')


# ====================================================================== 1. default calculator view
meta = get_meta()
request = AnalyzeRequest(stocks=ALL_STOCKS, weights=equal(ALL_STOCKS), start=meta['min_date'], end=meta['max_date'],
                         benchmark='^KS11', amount=meta['default_amount'], rf=meta['default_rf'])
default = analyze(request)
write('default-analysis.json', {'meta': meta, 'choices': request.model_dump(), 'analysis': default})

# ====================================================================== 2. story facts
s = default['summary']
amount = request.amount
vs_sp500 = analyze(request.model_copy(update={'benchmark': '^GSPC'}))['summary']

# --- the daily returns used everywhere below (same window and weights as the default view)
window = prices.loc[request.start:request.end]
returns = pf.daily_returns(window[ALL_STOCKS + list(BENCHMARKS)])
weights = pf.normalise_weights(request.weights)
port = pf.portfolio_returns(returns, weights)

# --- Chapter "Was it one lucky stock?": rebuild the mix 8 times, each time without one stock
leave_one_out = []
for t in ALL_STOCKS:
    rest = [x for x in ALL_STOCKS if x != t]
    r = analyze(request.model_copy(update={'stocks': rest, 'weights': equal(rest)}))['summary']
    leave_one_out.append({
        'ticker': t, 'name': NAMES[t],
        'final': r['portfolio']['final'], 'final_text': r['portfolio']['final_text'],
        'beats_kospi': bool(r['portfolio']['final'] >= s['benchmark']['final']),
    })
leave_one_out.sort(key=lambda x: x['final'])
stock_results = sorted(
    [{'ticker': t, 'name': NAMES[t], 'country': stocks_meta.loc[t, 'Country'],
      'total_return': float(pf.total_return(returns[t])),
      'final_text': ex.won_short(amount * (1 + pf.total_return(returns[t])))} for t in ALL_STOCKS],
    key=lambda x: -x['total_return'])

# --- Chapter "Why it worked": how much the stocks move together, and how much mixing calmed the ride
corr = returns[ALL_STOCKS].corr()
kr = [t for t in ALL_STOCKS if stocks_meta.loc[t, 'Country'] == 'KR']
us = [t for t in ALL_STOCKS if stocks_meta.loc[t, 'Country'] == 'US']


def avg_corr(a, b):
    vals = [corr.loc[x, y] for x in a for y in b if x != y and (a is not b or a.index(x) < a.index(y))]
    return float(np.mean(vals))


single_vols = pf.annual_volatility(returns[ALL_STOCKS])
diversification = {
    'avg_corr_kr_kr': avg_corr(kr, kr), 'avg_corr_us_us': avg_corr(us, us), 'avg_corr_kr_us': avg_corr(kr, us),
    'avg_single_stock_volatility': float(single_vols.mean()),
    'portfolio_volatility': float(pf.annual_volatility(port)),
    'calmest_stock': NAMES[single_vols.idxmin()], 'calmest_stock_volatility': float(single_vols.min()),
    'wildest_stock': NAMES[single_vols.idxmax()], 'wildest_stock_volatility': float(single_vols.max()),
}

# --- Chart notes: dates and values read from the data (no outside events are claimed)
dd = pf.drawdown_details(port)
growth = amount * (1 + pf.cumulative_returns(port))
moments = {
    'peak_before_fall': {'date': iso(dd['peak']), 'value': float(growth.loc[dd['peak']])},
    'worst_point': {'date': iso(dd['trough']), 'value': float(growth.loc[dd['trough']]),
                    'drawdown': float(dd['max_drawdown'])},
    'recovered': {'date': iso(dd['recovery'])},
    'highest': {'date': iso(growth.idxmax()), 'value': float(growth.max())},
    'best_day': {'date': iso(port.idxmax()), 'return': float(port.max())},
    'worst_day': {'date': iso(port.idxmin()), 'return': float(port.min())},
}

# --- Chapter "How sure are we?": does each stock's beta hold on the last year, which the model never saw?
split = int(len(returns) * 0.8)
train, test = returns.iloc[:split], returns.iloc[split:]
beta_check = []
for t in ALL_STOCKS:
    b = stocks_meta.loc[t, 'LocalBenchmark']
    model = LinearRegression().fit(train[[b]], train[t])
    beta_check.append({
        'name': NAMES[t], 'market': BENCHMARKS[b],
        'beta_train': float(model.coef_[0]),
        'beta_test': float(LinearRegression().fit(test[[b]], test[t]).coef_[0]),
        'r2_test': float(r2_score(test[t], model.predict(test[[b]]))),
    })
stable = [x for x in beta_check if abs(x['beta_test'] - x['beta_train']) <= 0.25]

raw = pd.read_csv(ROOT / 'data' / 'raw_prices.csv', usecols=['Ticker'])
story = {
    'question': {
        'amount_text': ex.won_short(amount), 'n_stocks': len(ALL_STOCKS),
        'stocks': [{'name': NAMES[t], 'country': stocks_meta.loc[t, 'Country'], 'sector': stocks_meta.loc[t, 'Sector']}
                   for t in ALL_STOCKS],
        'start': s['start'], 'end': s['end'], 'years': round((pd.Timestamp(s['end']) - pd.Timestamp(s['start'])).days / 365.25, 1),
    },
    'answer': {
        'verdict': s['verdict'], 'portfolio_final': s['portfolio']['final'], 'kospi_final': s['benchmark']['final'],
        'portfolio_final_text': s['portfolio']['final_text'],
        'kospi_final_text': s['benchmark']['final_text'], 'sp500_final_text': vs_sp500['benchmark']['final_text'],
        'portfolio_total_return': s['portfolio']['total_return'], 'kospi_total_return': s['benchmark']['total_return'],
        'sp500_total_return': vs_sp500['benchmark']['total_return'],
        'portfolio_max_drawdown': s['portfolio']['max_drawdown'], 'kospi_max_drawdown': s['benchmark']['max_drawdown'],
        'sp500_max_drawdown': vs_sp500['benchmark']['max_drawdown'],
        'loss_at_worst_text': s['portfolio']['loss_at_worst_text'],
        'kospi_loss_at_worst_text': ex.won_short(amount * s['benchmark']['max_drawdown']),
        'portfolio_sharpe': s['portfolio']['sharpe'], 'kospi_sharpe': s['benchmark']['sharpe'],
        'risk_free_rate': request.rf,
    },
    'moments': moments,
    'stock_results': stock_results,
    'leave_one_out': leave_one_out,
    'all_without_one_beat_kospi': all(x['beats_kospi'] for x in leave_one_out),
    'diversification': diversification,
    'volatility': [{'name': NAMES[t], 'volatility': float(single_vols[t])} for t in ALL_STOCKS],
    'beta_check': beta_check,
    'beta_check_summary': {'n_stable': len(stable), 'n_total': len(beta_check),
                           'train_end': iso(train.index[-1]), 'test_start': iso(test.index[0])},
    'data': {
        'source': 'Yahoo Finance (yfinance), prices adjusted for dividends and splits',
        'n_tickers': int(raw['Ticker'].nunique()), 'raw_rows': int(len(raw)),
        'trading_days': int(len(prices)), 'first_date': iso(prices.index.min()), 'last_date': iso(prices.index.max()),
        'cleaning_steps': 9,
    },
}
write('story.json', story)
