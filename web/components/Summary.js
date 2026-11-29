'use client';
// The yellow hero (answer first) and the scorecard table, filled with numbers from /api/analyze.
// No finance maths here: the API already calculated every number, label and the verdict sentence.
import { useEffect, useMemo, useRef, useState } from 'react';
import Plot from './Plot';
import useCountUp from '@/lib/useCountUp';
import { longDate, monthYear, pct, signedPct, wonShort } from '@/lib/format';

// ---------------------------------------------------------------- hero
export function Hero({ s, growth, pal }) {
  const p = s.portfolio, b = s.benchmark;
  const up = p.total_return >= 0;
  // The big number and the % counts towards each new answer instead of jumping.
  const shownFinal = useCountUp(p.final);
  const shownReturn = useCountUp(p.total_return);

  // A small line of the portfolio's value, drawn in gold on the evergreen block.
  const spark = useMemo(() => [{
    x: growth.dates, y: growth.portfolio, type: 'scatter', mode: 'lines',
    line: { color: pal.accent, width: 2 }, fill: 'tozeroy', fillcolor: 'rgba(212,168,75,0.12)',
    hovertemplate: '%{x|%d %b %Y}<br>₩%{y:,.0f}<extra></extra>',
  }], [growth, pal]);
  const sparkLayout = useMemo(() => ({
    margin: { l: 0, r: 0, t: 4, b: 0 }, showlegend: false,
    xaxis: { visible: false, showline: false }, yaxis: { visible: false, showgrid: false },
    hoverlabel: { bgcolor: pal.paper, bordercolor: pal.accent, font: { color: pal.ink } },
  }), [pal]);

  return (
    <section className="hero reveal" aria-label="Summary">
      <div className="hero-main">
        <div className="eyebrow-dark">Your {s.amount_text} became</div>
        {/* Screen readers get the final text once, not every animation frame. */}
        <div className="hero-number" aria-label={p.final_text}><span aria-hidden="true">{wonShort(shownFinal)}</span></div>
        <div className="hero-sub">
          <b>{up ? '▲' : '▼'} {signedPct(shownReturn)}</b>
          <span>≈ {pct(p.cagr, 1)} a year</span>
          <span>{longDate(s.start)} → {longDate(s.end)}</span>
        </div>
        <div className="hero-spark"><Plot data={spark} layout={sparkLayout} height={80} label="Portfolio value over time" /></div>
      </div>

      <div className="hero-verdict">
        <div className="eyebrow-dark">The verdict</div>
        {/* `?.` keeps the page alive if an older API without a verdict is still running */}
        {/* key = the sentence, so React re-creates the line (and replays the fade) whenever it changes */}
        <p className="verdict-line fade" key={s.verdict?.headline} role="status">
          {s.verdict?.headline ?? `Compared with ${s.benchmark_name}:`}
        </p>
        <ul className="verdict-facts">
          <li>Same money in {s.benchmark_name}: <b>{b.final_text}</b> ({signedPct(b.total_return)})</li>
          <li>Worst fall: <b>{pct(p.max_drawdown)}</b> ({monthYear(p.trough)}){p.recovery ? `, back by ${monthYear(p.recovery)}` : ', not yet recovered'}</li>
        </ul>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- scorecard
// Glows gold once when it first appears. The parent gives it key={value}, so React only creates a new
// one (and so plays the glow) when that value changed. The class is decided once, at creation, and
// never changes afterwards; unchanged cells therefore never glow.
function FlashOnChange({ skip, children }) {
  const [cls] = useState(skip ? '' : 'flash');
  return <span className={cls}>{children}</span>;
}

function Verdict({ label }) {
  return <span className={`verdict verdict-${label.color}`}>{label.text}</span>;
}

export function Scorecard({ s, pal }) {
  const p = s.portfolio, b = s.benchmark, bn = s.benchmark_name;
  // No glow on the very first render (the whole table is already arriving); only on later changes.
  const firstRender = useRef(true);
  useEffect(() => { firstRender.current = false; }, []);
  const skip = firstRender.current;
  const tone = (x) => ({ color: x >= 0 ? pal.up : pal.down });
  // `better` says which column wins each row; that cell is highlighted.
  const rows = [
    { measure: 'Money at the end', hint: 'More is better.',
      you: <>{p.final_text} <small style={tone(p.total_return)}>{signedPct(p.total_return)}</small></>,
      them: <>{b.final_text} <small style={tone(b.total_return)}>{signedPct(b.total_return)}</small></>,
      better: p.final >= b.final ? 'you' : 'them', youKey: p.final, themKey: b.final },
    { measure: 'How bumpy', hint: 'Typical yearly swing. Smaller is calmer.',
      you: <>±{pct(p.volatility)} <Verdict label={p.risk} /></>,
      them: <>±{pct(b.volatility)} <Verdict label={b.risk} /></>,
      better: p.volatility <= b.volatility ? 'you' : 'them', youKey: p.volatility, themKey: b.volatility },
    { measure: 'Worst fall', hint: 'Biggest drop from a high. Smaller hurts less.',
      you: <>{pct(p.max_drawdown)} <small>{p.loss_at_worst_text}</small></>,
      them: <>{pct(b.max_drawdown)}</>,
      better: p.max_drawdown >= b.max_drawdown ? 'you' : 'them', youKey: p.max_drawdown, themKey: b.max_drawdown },
    { measure: 'Reward for the risk', hint: 'Sharpe ratio. Above 1 is good.',
      you: <>{p.sharpe.toFixed(2)} <Verdict label={p.sharpe_label} /></>,
      them: <>{b.sharpe.toFixed(2)} <Verdict label={b.sharpe_label} /></>,
      better: p.sharpe >= b.sharpe ? 'you' : 'them', youKey: p.sharpe, themKey: b.sharpe },
  ];

  return (
    <section className="block reveal" style={{ '--d': '120ms' }}>
      <h2 className="section-title">Scorecard <span className="section-kicker"><i className="hl-key" /> = the better side</span></h2>
      <div className="table-wrap">
        <table className="ledger">
          <thead>
            <tr><th scope="col">Measure</th><th scope="col">Your portfolio</th><th scope="col">{bn}</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.measure}>
                <th scope="row"><div>{r.measure}</div><div className="hint">{r.hint}</div></th>
                {/* data-label is shown in front of each value on phones, where the table becomes stacked rows */}
                {/* The inner span's key changes with the number, so a changed value replays the gold flash */}
                <td data-label="Your portfolio" className={r.better === 'you' ? 'win' : ''}>
                  <FlashOnChange skip={skip} key={r.youKey}>{r.you}</FlashOnChange>{r.better === 'you' && <span className="sr-only"> (better)</span>}
                </td>
                <td data-label={bn} className={r.better === 'them' ? 'win' : ''}>
                  <FlashOnChange skip={skip} key={r.themKey}>{r.them}</FlashOnChange>{r.better === 'them' && <span className="sr-only"> (better)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
