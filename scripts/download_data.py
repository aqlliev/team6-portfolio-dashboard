"""Download 5 years of daily prices from Yahoo Finance and save them untouched to CSV.

Run once from the repo root:   python scripts/download_data.py

The notebook reads data/raw_prices.csv, so the analysis still runs if Yahoo Finance is down
or rate-limits us later. We deliberately save the data *raw* (long format, timezone-aware dates,
zero-volume rows kept) so that every cleaning step happens visibly in the notebook.
"""
import time
from pathlib import Path

import pandas as pd
import yfinance as yf

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / 'data'

# Fixed dates so everyone in the team gets the same numbers.
START = '2021-11-29'
END = '2026-11-28'   # yfinance treats `end` as exclusive

COLUMNS = ['Open', 'High', 'Low', 'Close', 'Volume', 'Dividends', 'Stock Splits']


def download_one(ticker, retries=3):
    """Download one ticker's history; retry a few times because Yahoo sometimes fails."""
    for attempt in range(1, retries + 1):
        try:
            hist = yf.Ticker(ticker).history(start=START, end=END, auto_adjust=True)
            if not hist.empty:
                hist = hist.reindex(columns=COLUMNS)   # same columns for every ticker
                hist.index.name = 'Date'
                hist = hist.reset_index()
                hist.insert(1, 'Ticker', ticker)
                return hist
            print(f'  {ticker}: empty result (attempt {attempt})')
        except Exception as err:  # network errors, rate limits, ...
            print(f'  {ticker}: {err} (attempt {attempt})')
        time.sleep(2 * attempt)
    return None


def main():
    meta = pd.read_csv(DATA_DIR / 'metadata.csv')
    frames, failed = [], []
    for ticker in meta['Ticker']:
        print(f'Downloading {ticker} ...')
        df = download_one(ticker)
        if df is None:
            failed.append(ticker)
        else:
            frames.append(df)
            print(f'  {len(df)} rows')

    if not frames:
        raise SystemExit('Nothing downloaded. Check your internet connection and try again.')

    raw = pd.concat(frames, ignore_index=True)
    out = DATA_DIR / 'raw_prices.csv'
    raw.to_csv(out, index=False)
    print(f'\nSaved {len(raw):,} rows for {raw["Ticker"].nunique()} tickers to {out}')
    if failed:
        print('WARNING, these tickers failed and are missing:', failed)


if __name__ == '__main__':
    main()
