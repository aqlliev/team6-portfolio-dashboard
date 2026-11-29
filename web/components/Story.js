'use client';
// The story: six short chapters that explain the analysis to someone who has never seen it.
// Rule for every chapter: ONE bold sentence with the message, ONE picture, TWO lines of detail.
// Every number comes from /story.json or /default-analysis.json (both made by scripts/export_default.py
// with our Python code); this file only words and draws them.
import { useMemo } from 'react';
import Plot from './Plot';
import useInView from '@/lib/useInView';
import { longDate, monthYear, pct, signedPct, wonShort } from '@/lib/format';

const GITHUB = 'https://github.com/aqlliev/team6-portfolio-dashboard';

// One chapter: number + kicker, bold message, then the picture and details. Fades up when scrolled to.
function Chapter({ id, n, kicker, message, children, aside }) {
  const [ref, inView] = useInView();
  return (
    <section id={id} ref={ref} className={`chapter ${inView ? 'in' : ''}`} aria-labelledby={`${id}-title`}>
      <div className="chapter-text">
        <div className="chapter-kicker"><span>{n}</span>{kicker}</div>
        <h2 id={`${id}-title`} className="chapter-message">{message}</h2>
        {aside}
      </div>
      <div className="chapter-visual">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------- opening: the question and the answer
export function Opening({ story, onTry }) {
  const q = story.question, a = story.answer;
  const yes = a.verdict.tone !== 'bad';
  return (
    <header className="opening" id="question">
      <div className="opening-eyebrow">A five-year test with real prices · Team 6</div>
      <h1 className="opening-question">
        Would {q.amount_text} in {q.n_stocks} well-known Korean &amp; US stocks have beaten the Korean stock market?
      </h1>
      <p className="opening-setup">
        We replayed every trading day from {longDate(q.start)} to {longDate(q.end)}, putting an equal share into each stock,
        and compared it with simply buying the whole market (the KOSPI index).
      </p>

      <div className="answer-card">
        <div className="answer-word">{yes ? 'Yes.' : 'No.'}</div>
        <div className="answer-lines">
          <div><span className="answer-label">Our mix</span><b>{q.amount_text} → {a.portfolio_final_text}</b></div>
          <div><span className="answer-label">KOSPI</span><span>{q.amount_text} → {a.kospi_final_text}</span></div>
        </div>
      </div>

      <ul className="stock-strip" aria-label="The eight stocks">
        {q.stocks.map((s) => <li key={s.name}><span className="flag">{s.country}</span>{s.name}</li>)}
      </ul>

      <div className="opening-actions">
        <a className="btn-ink" href="#how">See how we know ↓</a>
        <button type="button" className="text-btn" onClick={onTry}>Skip to the calculator</button>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------- 01 how this works
export function HowItWorks({ story }) {
  const d = story.data;
  const steps = [
    ['Real prices', `${d.trading_days.toLocaleString('en-US')} trading days for ${d.n_tickers} tickers (8 stocks, 2 market indexes, 1 safe-asset rate) from Yahoo Finance, cleaned in ${d.cleaning_steps} documented steps.`],
    ['Our analysis', 'Python replays the portfolio day by day: equal shares, rebalanced daily, no fees. Then it measures growth, risk and how each stock follows the market.'],
    ['Your turn', 'At the end you can pick your own stocks, amounts and dates. The same code recalculates everything in about a second.'],
  ];
  return (
    <Chapter id="how" n="01" kicker="How this works" message="Three steps: real data, our analysis, then you try it."
             aside={<p className="chapter-detail">Educational analysis, not investment advice. Every number on this page is calculated by code you can read on <a href={GITHUB}>GitHub</a>.</p>}>
      <ol className="steps">
        {steps.map(([title, text], i) => (
          <li key={title} style={{ '--d': `${i * 120}ms` }}><span className="step-n">{i + 1}</span><b>{title}</b><p>{text}</p></li>
        ))}
      </ol>
    </Chapter>
  );
}

// ---------------------------------------------------------------- 02 the result
export function ResultChapter({ story, growth, pal }) {
  const a = story.answer, m = story.moments;
  const times = (1 + a.portfolio_total_return) / (1 + a.kospi_total_return);
  const data = useMemo(() => [
    { x: growth.dates, y: growth.benchmark, name: 'KOSPI (the whole market)', type: 'scatter', mode: 'lines',
      line: { color: pal.grey, width: 1.8, dash: 'dot' }, hovertemplate: '%{x|%d %b %Y}<br>₩%{y:,.0f}<extra>KOSPI</extra>' },
    { x: growth.dates, y: growth.portfolio, name: 'Our mix of 8 stocks', type: 'scatter', mode: 'lines',
      line: { color: pal.brand, width: 2.6 }, hovertemplate: '%{x|%d %b %Y}<br>₩%{y:,.0f}<extra>Our mix</extra>' },
  ], [growth, pal]);
  const note = (x, y, text, ay) => ({ x, y, text, showarrow: true, arrowhead: 0, arrowcolor: pal.inkSoft, ax: 0, ay,
    font: { size: 11, color: pal.ink }, bgcolor: pal.paper, bordercolor: pal.rule, borderpad: 4 });
  const layout = useMemo(() => ({
    hovermode: 'x unified', yaxis: { tickprefix: '₩', tickformat: '~s' }, margin: { l: 56, r: 16, t: 36, b: 40 },
    annotations: [
      note(m.worst_point.date, m.worst_point.value, `Worst point · ${monthYear(m.worst_point.date)}`, 40),
      note(m.highest.date, m.highest.value, `Highest · ${wonShort(m.highest.value)}`, -30),
    ],
  }), [m, pal]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Chapter id="result" n="02" kicker="The result"
             message={`The mix ended with about ${times.toFixed(1)}× what the market gave.`}
             aside={<p className="chapter-detail">
               {story.question.amount_text} grew to <b>{a.portfolio_final_text}</b> ({signedPct(a.portfolio_total_return)}).
               KOSPI gave {a.kospi_final_text} ({signedPct(a.kospi_total_return)}), and the US market (S&amp;P 500) {a.sp500_final_text} ({signedPct(a.sp500_total_return)}).
             </p>}>
      <Plot data={data} layout={layout} height={400} label="Value of the investment over five years: our mix versus KOSPI" />
    </Chapter>
  );
}

// ---------------------------------------------------------------- 03 the price paid
export function RiskChapter({ story, risk, growth, pal }) {
  const a = story.answer, m = story.moments;
  const data = useMemo(() => [
    { x: growth.dates, y: risk.drawdown.benchmark, name: 'KOSPI', type: 'scatter', mode: 'lines',
      line: { color: pal.grey, width: 1.2, dash: 'dot' }, hovertemplate: '%{x|%d %b %Y}: %{y:.0%}<extra>KOSPI</extra>' },
    { x: growth.dates, y: risk.drawdown.portfolio, name: 'Our mix', type: 'scatter', mode: 'lines',
      line: { color: pal.down, width: 1.6 }, fill: 'tozeroy', fillcolor: `${pal.down}22`,
      hovertemplate: '%{x|%d %b %Y}: %{y:.0%} below its high<extra>Our mix</extra>' },
  ], [growth, risk, pal]);
  const layout = useMemo(() => ({
    yaxis: { tickformat: '.0%', title: { text: 'Below the previous high' } }, margin: { l: 64, r: 16, t: 36, b: 40 },
    annotations: [{ x: m.worst_point.date, y: m.worst_point.drawdown, text: `${pct(m.worst_point.drawdown)} · ${longDate(m.worst_point.date)}`,
                    showarrow: true, arrowhead: 0, ax: 40, ay: 30, arrowcolor: pal.inkSoft, font: { size: 11, color: pal.ink },
                    bgcolor: pal.paper, bordercolor: pal.rule, borderpad: 4 }],
  }), [m, pal]);
  return (
    <Chapter id="risk" n="03" kicker="The price paid"
             message={`It was not a smooth ride: at the worst moment it was ${pct(-a.portfolio_max_drawdown)} down.`}
             aside={<p className="chapter-detail">
               On {longDate(m.worst_point.date)} the {story.question.amount_text} was worth {wonShort(m.worst_point.value)}, and it took until {monthYear(m.recovered.date)} to get back.
               KOSPI fell about twice as far ({pct(a.kospi_max_drawdown)}). Anyone investing should expect drops like this along the way.
             </p>}>
      <Plot data={data} layout={layout} height={340} label="How far below its previous high the investment was, over time" />
    </Chapter>
  );
}

// ---------------------------------------------------------------- 04 why it worked
export function WhyChapter({ story, pal }) {
  const d = story.diversification;
  // Each stock's yearly swing next to the mix's (gold), so the "calming" effect is visible at a glance.
  const bars = useMemo(() => {
    const items = story.volatility.map((v) => ({ name: v.name, vol: v.volatility, mix: false }));
    items.push({ name: 'Our mix of all 8', vol: d.portfolio_volatility, mix: true });
    items.sort((x, y) => x.vol - y.vol);
    return [{
      type: 'bar', orientation: 'h', x: items.map((i) => i.vol), y: items.map((i) => i.name),
      marker: { color: items.map((i) => (i.mix ? pal.accent : pal.grey)), line: { color: items.map((i) => (i.mix ? pal.brand : 'rgba(0,0,0,0)')), width: 1.5 } },
      text: items.map((i) => `±${pct(i.vol)}`), textposition: 'outside', cliponaxis: false,
      hovertemplate: '%{y}: typical yearly swing ±%{x:.0%}<extra></extra>',
    }];
  }, [story, d, pal]);
  const layout = useMemo(() => ({ xaxis: { tickformat: '.0%', title: { text: 'Typical yearly swing (volatility)' } },
                                  yaxis: { showgrid: false }, margin: { l: 150, r: 48, t: 20, b: 50 }, bargap: 0.35 }), []);
  return (
    <Chapter id="why" n="04" kicker="Why it worked"
             message={`Mixing calmed the ride: single stocks swung about ±${pct(d.avg_single_stock_volatility)} a year, the mix only ±${pct(d.portfolio_volatility)}.`}
             aside={<p className="chapter-detail">
               Korean and US stocks hardly moved together (average correlation {d.avg_corr_kr_us.toFixed(2)}, where 0 = unrelated and 1 = always together),
               so a bad day on one side was often an ordinary day on the other. Part of this is because Seoul closes before New York opens.
             </p>}>
      <Plot data={bars} layout={layout} height={380} label="Typical yearly swing of each stock compared with the mix" />
    </Chapter>
  );
}

// ---------------------------------------------------------------- 05 was it luck?
export function LuckChapter({ story, pal }) {
  const loo = story.leave_one_out, top = story.stock_results[0];
  const kospiFinal = story.answer.kospi_final, fullFinal = story.answer.portfolio_final;
  // Bar label = the stock that was left out (the chart title says "without …"), so labels stay short on phones.
  const data = useMemo(() => [{
    type: 'bar', orientation: 'h', x: loo.map((r) => r.final), y: loo.map((r) => r.name),
    marker: { color: loo.map((r) => (r.name === top.name ? pal.brand : pal.grey)) },
    text: loo.map((r) => r.final_text), textposition: 'outside', cliponaxis: false,
    hovertemplate: '%{y}: ₩%{x:,.0f}<extra></extra>',
  }], [loo, top, pal]);
  const layout = useMemo(() => ({
    xaxis: { tickprefix: '₩', tickformat: '~s', rangemode: 'tozero' }, yaxis: { showgrid: false },
    margin: { l: 130, r: 60, t: 52, b: 40 }, bargap: 0.35,
    shapes: [
      { type: 'line', yref: 'paper', y0: 0, y1: 1, x0: kospiFinal, x1: kospiFinal, line: { color: pal.down, dash: 'dash', width: 1.5 } },
      { type: 'line', yref: 'paper', y0: 0, y1: 1, x0: fullFinal, x1: fullFinal, line: { color: pal.accent, width: 1.5 } },
    ],
    annotations: [
      // Two rows of labels above the chart, so they never overlap on narrow screens.
      { x: kospiFinal, y: 1, yref: 'paper', text: `KOSPI ${story.answer.kospi_final_text}`, showarrow: false, yanchor: 'bottom', font: { size: 11, color: pal.down } },
      { x: fullFinal, y: 1, yref: 'paper', yshift: 16, text: `All 8 stocks ${story.answer.portfolio_final_text}`, showarrow: false, yanchor: 'bottom', xanchor: 'right', font: { size: 11, color: pal.ink } },
    ],
  }), [kospiFinal, fullFinal, story, pal]);
  const always = story.all_without_one_beat_kospi;
  return (
    <Chapter id="luck" n="05" kicker="Was it just luck?"
             message={always
               ? 'Was it one lucky stock? We removed each one in turn: the mix still beat KOSPI every time.'
               : 'Was it one lucky stock? Partly: without some stocks the mix would not have beaten KOSPI.'}
             aside={<p className="chapter-detail">
               The biggest winner was {top.name} ({signedPct(top.total_return)}). Without it the mix still reached <b>{loo.find((r) => r.name === top.name)?.final_text}</b>, against {story.answer.kospi_final_text} for KOSPI.
               So the result did not depend on one stock, though {top.name} helped a lot.
             </p>}>
      <div className="visual-caption">Final value of the mix <b>without</b> each stock</div>
      <Plot data={data} layout={layout} height={380} label="Final value of the mix when each stock is removed in turn, compared with KOSPI" />
    </Chapter>
  );
}

// ---------------------------------------------------------------- 06 how sure are we?
export function ProofChapter({ story }) {
  const d = story.data, b = story.beta_check_summary;
  const changed = story.beta_check.filter((x) => Math.abs(x.beta_test - x.beta_train) > 0.25).map((x) => x.name);
  return (
    <Chapter id="proof" n="06" kicker="How sure are we?"
             message="Real data, a test on a year the model never saw, and honest limits."
             aside={<p className="chapter-detail">Want to check our work? The notebook, the cleaning log and all the code are on <a href={GITHUB}>GitHub</a>.</p>}>
      <div className="proof-grid">
        <div className="proof-card">
          <div className="proof-title">The data</div>
          <ul>
            <li>{d.source}.</li>
            <li>{d.raw_rows.toLocaleString('en-US')} raw rows → {d.trading_days.toLocaleString('en-US')} clean trading days ({longDate(d.first_date)} – {longDate(d.last_date)}).</li>
            <li>{d.cleaning_steps} cleaning steps, each logged with the reason and the rows before and after.</li>
          </ul>
        </div>
        <div className="proof-card">
          <div className="proof-title">The model check</div>
          <p>We measured how strongly each stock follows its market (beta) on the first four years, then checked it on the last year
            ({longDate(b.test_start)} onwards), which the model never saw.</p>
          <p><b>{b.n_stable} of {b.n_total}</b> stocks behaved about the same. {changed.length > 0 && <>{changed.join(', ')} changed, a reminder that the past is a guide, not a promise.</>}</p>
        </div>
        <div className="proof-card">
          <div className="proof-title">What this can't tell you</div>
          <ul>
            <li>Past results do not predict future ones.</li>
            <li>We chose well-known companies that exist today, which flatters the result (survivorship bias).</li>
            <li>No fees, taxes or currency effects (returns are in each stock&apos;s own currency).</li>
            <li>Daily rebalancing to equal shares is a simplification.</li>
          </ul>
        </div>
      </div>
    </Chapter>
  );
}
