'use client';
// The dashboard page. Flow:
//   1. On load, GET /api/meta to learn which stocks and dates exist (retry every 3 s if the API is not up yet).
//   2. Whenever the user changes an input, wait 300 ms (so dragging a slider does not send
//      dozens of requests), then POST the choices to /api/analyze.
//   3. Store the JSON answer in `result`; React redraws the hero, scorecard and charts from it.
import { useEffect, useMemo, useState } from 'react';
import { analyze, downloadCsv, getMeta } from '@/lib/api';
import { palette } from '@/lib/theme';
import { longDate } from '@/lib/format';
import Sidebar, { equalWeights } from '@/components/Sidebar';
import { Hero, Scorecard } from '@/components/Summary';
import { BetaChart, CorrelationChart, GrowthChart, MovingAverageChart, RiskCharts, ScatterChart } from '@/components/Charts';
import Glossary from '@/components/Glossary';

const SECTIONS = [
  ['growth', '01', 'Growth'],
  ['risk', '02', 'Ups & downs'],
  ['corr', '03', 'Diversification'],
  ['beta', '04', 'Market sensitivity'],
  ['stocks', '05', 'Stock by stock'],
  ['glossary', '06', 'Words, explained'],
];

export default function Dashboard() {
  const [meta, setMeta] = useState(null);         // stock list + date range from the API
  const [choices, setChoices] = useState(null);   // what the user picked in the left rail
  const [result, setResult] = useState(null);     // numbers + chart data from /api/analyze
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [tab, setTab] = useState('growth');
  const [convention, setConvention] = useState('kr');   // 'kr' = red up / blue down, 'west' = green up / red down

  // Remember the colour choice in this browser only (a convenience; the page works without it).
  useEffect(() => {
    try { const saved = localStorage.getItem('colour-convention'); if (saved) setConvention(saved); } catch {}
  }, []);
  const switchConvention = (c) => {
    setConvention(c);
    try { localStorage.setItem('colour-convention', c); } catch {}
  };
  const pal = useMemo(() => palette(convention), [convention]);

  // 1. Load metadata once. If the API is not up yet, try again every 3 seconds.
  useEffect(() => {
    let timer;
    let stopped = false;
    const load = () => getMeta()
      .then((m) => {
        if (stopped) return;
        setError('');
        setMeta(m);
        const stocks = m.stocks.map((s) => s.ticker);
        setChoices({ stocks, weights: equalWeights(stocks), start: m.min_date, end: m.max_date,
                     benchmark: m.benchmarks[0].ticker, amount: m.default_amount, rf: m.default_rf });
      })
      .catch(() => {
        if (stopped) return;
        setError('Waiting for the API… (is the FastAPI server running on port 8000? see README). Retrying every 3 seconds.');
        timer = setTimeout(load, 3000);
      });
    load();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  // 2. Re-analyse 300 ms after the last change.
  useEffect(() => {
    if (!choices) return;
    if (choices.stocks.length < 2) { setResult(null); setError('Pick at least two stocks on the left.'); return; }
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      analyze(choices)
        .then((r) => { if (!cancelled) { setResult(r); setError(''); } })
        .catch((e) => !cancelled && setError(e.message))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [choices]);

  const chosen = useMemo(() => (meta?.stocks ?? []).filter((s) => choices?.stocks.includes(s.ticker)), [meta, choices]);

  const onDownload = async () => {
    setDownloading(true);
    try { await downloadCsv(choices); } catch (e) { setError(e.message); } finally { setDownloading(false); }
  };

  return (
    <div className="page" data-convention={convention}>
      <header className="masthead">
        <div className="mast-center">
          <h1 className="mast-title">The Portfolio <em>Ledger</em></h1>
          <div className="mast-tag">
            How would {meta ? `₩${(choices?.amount ?? meta.default_amount).toLocaleString('en-US')}` : 'your money'} in Korean &amp; US stocks have done
            {meta ? ` from ${longDate(meta.min_date)} to ${longDate(meta.max_date)}` : ''}?
          </div>
        </div>
        <div className="mast-right">
          <div className="toggle" role="group" aria-label="Colour for rises and falls">
            <button type="button" aria-pressed={convention === 'kr'} className={convention === 'kr' ? 'active' : ''}
                    onClick={() => switchConvention('kr')} title={palette('kr').label}>
              <i style={{ background: palette('kr').up }} />KR
            </button>
            <button type="button" aria-pressed={convention === 'west'} className={convention === 'west' ? 'active' : ''}
                    onClick={() => switchConvention('west')} title={palette('west').label}>
              <i style={{ background: palette('west').up }} />Western
            </button>
          </div>
          <div className="muted small">Educational analysis · not investment advice</div>
        </div>
      </header>

      {!meta || !choices ? (
        error ? <div className="alert">{error}</div> : <div className="muted pad">Loading…</div>
      ) : (
        <div className="layout">
          <aside><Sidebar meta={meta} choices={choices} onChange={setChoices} onDownload={onDownload} downloading={downloading} /></aside>

          <main className={loading ? 'is-loading' : ''} aria-busy={loading}>
            {error && <div className="alert" role="alert">{error}</div>}
            {result && !error && (
              <>
                <Hero s={result.summary} growth={result.growth} pal={pal} />
                <Scorecard s={result.summary} pal={pal} />

                <nav className="index reveal" style={{ '--d': '220ms' }} aria-label="Sections">
                  {SECTIONS.map(([id, n, label]) => (
                    <button key={id} type="button" aria-current={tab === id ? 'page' : undefined}
                            className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                      <span className="index-n">{n}</span>{label}
                    </button>
                  ))}
                </nav>

                {/* Only the active section is rendered, so hidden charts never draw at zero width. */}
                {tab === 'growth' && <GrowthChart result={result} pal={pal} />}
                {tab === 'risk' && <RiskCharts result={result} pal={pal} />}
                {tab === 'corr' && <CorrelationChart result={result} pal={pal} />}
                {tab === 'beta' && <BetaChart result={result} pal={pal} />}
                {tab === 'stocks' && (
                  <>
                    <ScatterChart result={result} pal={pal} />
                    <MovingAverageChart stocks={chosen} start={choices.start} end={choices.end} pal={pal} />
                  </>
                )}
                {tab === 'glossary' && <Glossary />}
              </>
            )}
          </main>
        </div>
      )}

      <footer className="colophon">
        Python Panthers · Team 6 · Prices from Yahoo Finance, calculated with our own Python code. Past results do not predict the future.
      </footer>
    </div>
  );
}
