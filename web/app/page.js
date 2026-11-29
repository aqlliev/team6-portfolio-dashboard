'use client';
// The dashboard page. Flow:
//   1. On load, show the DEFAULT analysis at once from /default-analysis.json, a small file that ships
//      with the website (made by scripts/export_default.py with the same Python code as the API).
//      At the same time: start downloading the chart library, and wake the API (free servers sleep).
//   2. Whenever the user changes an input, wait 300 ms (so dragging a slider does not send
//      dozens of requests), then POST the choices to /api/analyze.
//   3. Store the JSON answer in `result`; React redraws the hero, scorecard and charts from it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { analyze, downloadCsv, getMeta } from '@/lib/api';
import { loadPlotly } from '@/lib/plotly';
import { palette } from '@/lib/theme';
import Sidebar, { equalWeights } from '@/components/Sidebar';
import { HowItWorks, LuckChapter, Opening, ProofChapter, ResultChapter, RiskChapter, WhyChapter } from '@/components/Story';
import { Hero, Scorecard } from '@/components/Summary';
import { BetaChart, CorrelationChart, GrowthChart, MovingAverageChart, RiskCharts, ScatterChart } from '@/components/Charts';
import Glossary from '@/components/Glossary';

const CHAPTERS = [
  ['how', 'How'],
  ['result', 'Result'],
  ['risk', 'Risk'],
  ['why', 'Why'],
  ['luck', 'Luck?'],
  ['proof', 'Proof'],
  ['try', 'Try it'],
];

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

  const [apiAwake, setApiAwake] = useState(false);
  const [story, setStory] = useState(null);         // facts for the story chapters (/story.json)
  const [baseline, setBaseline] = useState(null);   // the default analysis, kept fixed for the story charts
  // True while `result` already matches `choices` (the pre-made default), so we skip one API call.
  const resultIsCurrent = useRef(false);
  const defaultShown = useRef(false);   // the instant default view is on screen

  // 1. Show the default view instantly, start the chart library, and wake the API in the background.
  useEffect(() => {
    let stopped = false;
    let timer;
    loadPlotly();   // start the 1.4 MB download now, not after the data arrives

    const defaultLoad = fetch('/default-analysis.json')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (stopped) return;
        resultIsCurrent.current = true;
        defaultShown.current = true;
        setError('');
        setMeta(d.meta);
        setChoices(d.choices);
        setResult(d.analysis);
        setBaseline(d.analysis);
      })
      .catch(() => {});

    fetch('/story.json')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((s) => { if (!stopped) setStory(s); })
      .catch(() => {});   // no file (e.g. local development): the API call below fills the page instead

    // Wake the API. Only if the default file was missing do we use its answer to set up the page,
    // and we wait for the file first, so the two never race each other.
    const wake = () => getMeta()
      .then((m) => defaultLoad.then(() => {
        if (stopped) return;
        setApiAwake(true);
        if (defaultShown.current) return;
        setError('');
        setMeta(m);
        const stocks = m.stocks.map((s) => s.ticker);
        setChoices({ stocks, weights: equalWeights(stocks), start: m.min_date, end: m.max_date,
                     benchmark: m.benchmarks[0].ticker, amount: m.default_amount, rf: m.default_rf });
      }))
      .catch(() => {
        if (stopped) return;
        // With the default view on screen there is nothing to complain about yet; keep retrying quietly.
        if (!defaultShown.current) setError('Waiting for the API… (is the FastAPI server running on port 8000? see README). Retrying every 3 seconds.');
        timer = setTimeout(wake, 3000);
      });
    wake();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  // 2. Re-analyse 300 ms after the last change.
  useEffect(() => {
    if (!choices) return;
    if (resultIsCurrent.current) { resultIsCurrent.current = false; return; }   // default view is already on screen
    if (choices.stocks.length < 2) { setResult(null); setError('Pick at least two stocks on the left.'); return; }
    let cancelled = false;
    let timer;
    const run = () => {
      setLoading(true);
      analyze(choices)
        .then((r) => { setApiAwake(true); if (!cancelled) { setResult(r); setError(''); setLoading(false); } })
        .catch((e) => {
          if (cancelled) return;
          if (e instanceof TypeError) {
            // Network problem (server asleep or unreachable): keep the last results on screen,
            // explain in plain words, and try again by itself.
            setApiAwake(false);
            setError('Can’t reach the calculation server right now. The numbers below are from your previous choices; retrying every 5 seconds…');
            timer = setTimeout(run, 5000);
          } else {
            setError(e.message);   // a real message from the API, e.g. "Pick at least two stocks."
            setLoading(false);
          }
        });
    };
    timer = setTimeout(run, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [choices]);

  const chosen = useMemo(() => (meta?.stocks ?? []).filter((s) => choices?.stocks.includes(s.ticker)), [meta, choices]);

  const onDownload = async () => {
    setDownloading(true);
    try { await downloadCsv(choices); } catch (e) { setError(e.message); } finally { setDownloading(false); }
  };

  const toTry = () => document.getElementById('try')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="page" data-convention={convention}>
      {/* Thin sticky bar: what this is, where you are, and the colour switch */}
      <nav className="topbar" aria-label="Chapters">
        <a className="brand" href="#question">Team 6 · <b>5-Year Portfolio Test</b></a>
        <div className="chapter-links">
          {CHAPTERS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </div>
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
      </nav>

      {/* The story always uses the fixed default analysis, so it never changes while you play with the calculator */}
      {story && baseline ? (
        <article className="story">
          <Opening story={story} onTry={toTry} />
          <HowItWorks story={story} />
          <ResultChapter story={story} growth={baseline.growth} pal={pal} />
          <RiskChapter story={story} risk={baseline.risk} growth={baseline.growth} pal={pal} />
          <WhyChapter story={story} pal={pal} />
          <LuckChapter story={story} pal={pal} />
          <ProofChapter story={story} />
        </article>
      ) : (
        <div className="muted pad">Loading the story…</div>
      )}

      <section id="try" className="try" aria-labelledby="try-title">
        <div className="try-head">
          <div className="chapter-kicker"><span>07</span>Your turn</div>
          <h2 id="try-title" className="chapter-message">Build your own mix and see how it would have done.</h2>
          <p className="chapter-detail">Pick stocks, set how much goes into each, change the dates. The verdict, the scorecard and the charts recalculate with the same code as above.</p>
        </div>

      {!meta || !choices ? (
        error ? <div className="alert">{error}</div> : <div className="muted pad">Loading…</div>
      ) : (
        <div className="layout">
          <aside><Sidebar meta={meta} choices={choices} onChange={setChoices} onDownload={onDownload} downloading={downloading} /></aside>

          <main className={loading ? 'is-loading' : ''} aria-busy={loading}>
            {error && <div className="alert" role="alert">{error}</div>}
            {loading && !apiAwake && !error && (
              <div className="alert" role="status">
                Waking up the free calculation server… your first change can take up to a minute. Later changes are instant.
              </div>
            )}
            {/* Keep showing the last results even when a message is shown above them */}
            {result && (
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
      </section>

      <footer className="colophon">
        Python Panthers · Team 6 · Prices from Yahoo Finance, calculated with our own Python code. Past results do not predict the future.
      </footer>
    </div>
  );
}
