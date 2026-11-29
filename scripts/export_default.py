"""Save the dashboard's DEFAULT view as a small file that ships with the website.

Why: the API runs on a free server that sleeps when unused and takes up to a minute to wake.
With this file the website shows the default analysis (all 8 stocks, equal weights, full period,
vs KOSPI, ₩100M) instantly, while the API wakes up in the background for any changes the user makes.

The numbers are calculated by exactly the same API code (api/main.py → src/portfolio.py),
so they are identical to what the live API returns.

Run from the repo root after changing the data or the calculations, then commit the file:
    python scripts/export_default.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.append(str(ROOT))
from api.main import ALL_STOCKS, AnalyzeRequest, analyze, get_meta  # noqa: E402

meta = get_meta()
request = AnalyzeRequest(
    stocks=ALL_STOCKS,
    weights={t: round(100 / len(ALL_STOCKS)) for t in ALL_STOCKS},   # same as equalWeights() in the website
    start=meta['min_date'], end=meta['max_date'], benchmark='^KS11',
    amount=meta['default_amount'], rf=meta['default_rf'],
)
payload = {'meta': meta, 'choices': request.model_dump(), 'analysis': analyze(request)}

out = ROOT / 'web' / 'public' / 'default-analysis.json'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(payload, separators=(',', ':')), encoding='utf-8')
print(f'Wrote {out.relative_to(ROOT)} ({out.stat().st_size / 1024:.0f} KB)')
