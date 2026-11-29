'use client';
// One component per chart. Each one turns the JSON from /api/analyze into Plotly traces.
// Style rule: evergreen for the portfolio, grey for the benchmark, red/blue ONLY for up/down (from `pal`).
// Each panel rises in when it appears, so switching sections feels like turning a page.
// useMemo keeps the same trace objects between renders, so charts only redraw when the data changes.
import { useEffect, useMemo, useState } from 'react';
import Plot from './Plot';
import { getPrices } from '@/lib/api';

export function Panel({ n, title, subtitle, children, note, delay = 0 }) {
  return (
    <section className="panel reveal" style={{ '--d': `${delay}ms` }}>
      <div className="panel-head">
        {n && <span className="panel-n">{n}</span>}
        <div>
          <h3 className="panel-title">{title}</h3>
          <div className="panel-sub">{subtitle}</div>
        </div>
      </div>
      {children}
      {note && <div className="panel-note">{note}</div>}
    </section>
  );
}

// ---------------------------------------------------------------- 01 Growth
export function GrowthChart({ result, pal }) {
  const { growth, summary } = result;
  const bn = summary.benchmark_name;
  // Only two lines (your mix vs the market) keep the message clear; single stocks live in "Stock by stock".
  const data = useMemo(() => {
    const won = (name) => `%{x|%d %b %Y}<br>₩%{y:,.0f}<extra>${name}</extra>`;
    return [
      { x: growth.dates, y: growth.benchmark, name: bn, type: 'scatter', mode: 'lines',
        line: { color: pal.grey, width: 1.8, dash: 'dot' }, hovertemplate: won(bn) },
      { x: growth.dates, y: growth.portfolio, name: 'Your portfolio', type: 'scatter', mode: 'lines',
        line: { color: pal.brand, width: 2.6 }, hovertemplate: won('Your portfolio') },
    ];
  }, [growth, bn, pal]);
  const layout = useMemo(() => ({
    hovermode: 'x unified',
    yaxis: { tickprefix: '₩', tickformat: '~s' },
    shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: summary.amount, y1: summary.amount,
               line: { dash: 'dash', color: pal.brandSoft, width: 1 } }],
    annotations: [{ xref: 'paper', x: 0, y: summary.amount, text: 'what you put in', showarrow: false,
                    xanchor: 'left', yanchor: 'bottom', font: { color: pal.brandSoft, size: 11 } }],
  }), [summary.amount, pal]);
  return (
    <Panel n="01" title="What your money would be worth" subtitle="Solid line: your mix. Dotted line: the market.">
      <Plot data={data} layout={layout} height={440} label="Value of the investment over time, portfolio versus benchmark" />
    </Panel>
  );
}

// ---------------------------------------------------------------- 02 Ups & downs
export function RiskCharts({ result, pal }) {
  const { growth, risk, summary } = result;
  const bn = summary.benchmark_name;
  const dd = useMemo(() => [
    { x: growth.dates, y: risk.drawdown.benchmark, name: bn, type: 'scatter', mode: 'lines',
      line: { color: pal.grey, width: 1.2, dash: 'dot' },
      hovertemplate: `%{x|%d %b %Y}: %{y:.1%} below high<extra>${bn}</extra>` },
    { x: growth.dates, y: risk.drawdown.portfolio, name: 'Your portfolio', type: 'scatter', mode: 'lines',
      line: { color: pal.down, width: 1.6 }, fill: 'tozeroy', fillcolor: `${pal.down}22`,
      hovertemplate: '%{x|%d %b %Y}: %{y:.1%} below high<extra>Your portfolio</extra>' },
  ], [growth.dates, risk, bn, pal]);
  const roll = useMemo(() => [
    { x: growth.dates, y: risk.rolling.benchmark, name: bn, type: 'scatter', mode: 'lines',
      line: { color: pal.grey, width: 1.6, dash: 'dot' }, hovertemplate: `%{x|%d %b %Y}: ±%{y:.0%} a year<extra>${bn}</extra>` },
    { x: growth.dates, y: risk.rolling.portfolio, name: 'Your portfolio', type: 'scatter', mode: 'lines',
      line: { color: pal.brand, width: 2 }, hovertemplate: '%{x|%d %b %Y}: ±%{y:.0%} a year<extra>Your portfolio</extra>' },
  ], [growth.dates, risk, bn, pal]);
  const pctAxis = useMemo(() => ({ yaxis: { tickformat: '.0%' } }), []);
  return (
    <>
      <Panel n="02" title="How far below its last high" subtitle="0% = at a new high. The deeper the valley, the more painful the period.">
        <Plot data={dd} layout={pctAxis} label="Drawdown from previous high over time" />
      </Panel>
      <Panel delay={120} title="When was it bumpy?" subtitle="Volatility over the previous 60 trading days. Spikes = nervous markets.">
        <Plot data={roll} layout={pctAxis} label="60-day rolling volatility over time" />
      </Panel>
    </>
  );
}

// ---------------------------------------------------------------- 03 Diversification
export function CorrelationChart({ result, pal }) {
  const c = result.correlation;
  const data = useMemo(() => [{
    type: 'heatmap', z: c.matrix, x: c.labels, y: c.labels, zmin: -1, zmax: 1, xgap: 2, ygap: 2,
    // -1 = the "down" colour, 0 = paper, +1 = ink: dark squares move together.
    colorscale: [[0, pal.down], [0.5, pal.paper], [1, pal.brand]],
    text: c.matrix.map((r) => r.map((v) => v.toFixed(2))), texttemplate: '%{text}',
    hovertemplate: '%{y} & %{x}: %{z:.2f}<extra></extra>',
    colorbar: { thickness: 8, outlinewidth: 0, tickfont: { size: 10 } },
  }], [c, pal]);
  const layout = useMemo(() => ({ yaxis: { autorange: 'reversed', showgrid: false }, xaxis: { tickangle: -30, showgrid: false, showline: false },
                                  margin: { l: 140, r: 20, t: 10, b: 100 } }), []);
  const note = (
    <>
      <p><b>Most alike:</b> {c.most_alike.pair.join(' & ')} ({c.most_alike.value.toFixed(2)}) {c.most_alike.words}. Holding both adds less safety.</p>
      <p><b>Best balance:</b> {c.best_balance.pair.join(' & ')} ({c.best_balance.value.toFixed(2)}) {c.best_balance.words}, so one can hold up when the other falls.</p>
      <p className="muted">Korean and US stocks look less linked partly because Seoul closes before New York opens, so the same news reaches them on different days.</p>
    </>
  );
  return (
    <Panel n="03" title="Do the stocks move together?" subtitle="Darker square = they rise and fall on the same days. Pale = independent." note={note}>
      <Plot data={data} layout={layout} height={500} label="Correlation heatmap of daily returns" />
    </Panel>
  );
}

// ---------------------------------------------------------------- 04 Market sensitivity
export function BetaChart({ result, pal }) {
  const betas = result.beta;   // already sorted from lowest to highest by the API
  const data = useMemo(() => [{
    type: 'bar', orientation: 'h', x: betas.map((b) => b.beta), y: betas.map((b) => b.name),
    marker: { color: betas.map((b) => (b.beta > 1 ? pal.brand : pal.grey)) },
    text: betas.map((b) => `${(b.beta * 10).toFixed(0)}%`), textposition: 'outside', cliponaxis: false,
    customdata: betas.map((b) => b.sentence), hovertemplate: '%{customdata}<extra></extra>',
  }], [betas, pal]);
  const layout = useMemo(() => ({
    xaxis: { title: { text: 'Beta (1 = moves exactly like its market)' }, showgrid: true },
    yaxis: { showgrid: false },
    margin: { l: 140, r: 48, t: 30, b: 50 }, bargap: 0.45,
    shapes: [{ type: 'line', yref: 'paper', y0: 0, y1: 1, x0: 1, x1: 1, line: { dash: 'dash', color: pal.brandSoft, width: 1 } }],
    annotations: [{ yref: 'paper', y: 1, x: 1, text: 'moves like the market', showarrow: false, yanchor: 'bottom',
                    font: { color: pal.brandSoft, size: 11 } }],
  }), [pal]);
  const most = betas[betas.length - 1], least = betas[0];
  const note = (
    <>
      <p><b>Most sensitive:</b> {most.sentence}</p>
      <p><b>Calmest:</b> {least.sentence}</p>
      <p className="muted">Black bars amplify market moves; grey bars soften them. Bar label = move when its market moves 10%.</p>
    </>
  );
  return (
    <Panel n="04" title="How much each stock reacts to the market" subtitle="Beta, each stock against its own market (KOSPI or S&P 500)." note={note}>
      <Plot data={data} layout={layout} label="Beta of each stock against its local market" />
    </Panel>
  );
}

// ---------------------------------------------------------------- 05 Stock by stock
export function ScatterChart({ result, pal }) {
  const data = useMemo(() => result.scatter.map((r) => ({
    type: 'scatter', mode: 'markers+text', x: [r.volatility], y: [r.cagr], text: [r.name],
    textposition: 'top center', showlegend: false, cliponaxis: false,   // don't cut labels at the chart edge
    textfont: { size: 11, color: r.kind === 'portfolio' ? pal.brand : pal.brandSoft },
    marker: { size: r.kind === 'portfolio' ? 16 : 10, symbol: r.kind === 'portfolio' ? 'diamond' : r.kind === 'benchmark' ? 'circle-open' : 'circle',
              color: r.kind === 'portfolio' ? pal.brand : r.kind === 'benchmark' ? pal.brandSoft : pal.grey,
              line: { width: r.kind === 'benchmark' ? 2 : 0 } },
    hovertemplate: `<b>${r.name}</b><br>Bumpiness ±%{x:.0%}<br>Growth %{y:.1%} a year<extra></extra>`,
  })), [result.scatter, pal]);
  const layout = useMemo(() => ({
    xaxis: { title: { text: 'Bumpiness (annual volatility) →' }, tickformat: '.0%' },
    yaxis: { title: { text: 'Average growth per year →' }, tickformat: '.0%' },
    margin: { l: 64, r: 70, t: 30, b: 50 },
  }), []);
  return (
    <Panel n="05" title="Risk vs reward" subtitle="Top-left is the sweet spot: more growth for less bumpiness. ◆ = your mix, ○ = the market.">
      <Plot data={data} layout={layout} height={440} label="Risk versus return of each stock, the portfolio and the benchmark" />
    </Panel>
  );
}

export function MovingAverageChart({ stocks, start, end, pal }) {
  const [ticker, setTicker] = useState(stocks[0]?.ticker);
  const [series, setSeries] = useState(null);
  const [error, setError] = useState('');

  // If the chosen stock is removed from the portfolio, fall back to the first one still chosen.
  useEffect(() => {
    if (stocks.length && !stocks.some((s) => s.ticker === ticker)) setTicker(stocks[0].ticker);
  }, [stocks, ticker]);

  // Ask the API again whenever the stock or the dates change.
  useEffect(() => {
    if (!ticker) return;
    let cancelled = false;
    getPrices(ticker, start, end)
      .then((d) => { if (!cancelled) { setSeries(d); setError(''); } })
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [ticker, start, end]);

  const data = useMemo(() => (series ? [
    { x: series.dates, y: series.price, name: 'Price', type: 'scatter', mode: 'lines', line: { color: pal.grey, width: 1 } },
    { x: series.dates, y: series.ma50, name: '50-day average', type: 'scatter', mode: 'lines', line: { color: pal.brandSoft, width: 1.6, dash: 'dot' } },
    { x: series.dates, y: series.ma200, name: '200-day average', type: 'scatter', mode: 'lines', line: { color: pal.brand, width: 2.4 } },
  ] : []), [series, pal]);
  const layout = useMemo(() => ({ hovermode: 'x unified', yaxis: { title: { text: 'Price (local currency)' }, tickformat: '~s' } }), []);

  return (
    <Panel delay={120} title="Price trend with moving averages" subtitle="The 50- and 200-day averages smooth out daily noise to show the direction.">
      <select className="input select" aria-label="Choose a stock" value={ticker} onChange={(e) => setTicker(e.target.value)}>
        {stocks.map((s) => <option key={s.ticker} value={s.ticker}>{s.name}</option>)}
      </select>
      {error ? <div className="alert">{error}</div> : <Plot data={data} layout={layout} label="Stock price with 50 and 200 day moving averages" />}
    </Panel>
  );
}
