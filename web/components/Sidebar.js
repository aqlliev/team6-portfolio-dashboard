'use client';
// The six inputs (stocks, weights, period, benchmark, amount, safe rate). This component only holds UI;
// it reports changes upward through `onChange`, and the page decides when to ask the API for new numbers.

// Shades of evergreen for the allocation bar: one per stock, darkest first.
const SHADES = ['#16302B', '#24453F', '#355B54', '#4A716A', '#628780', '#7E9E98', '#9DB5B0', '#BFCDCA'];

export default function Sidebar({ meta, choices, onChange, onDownload, downloading }) {
  const set = (patch) => onChange({ ...choices, ...patch });
  const total = choices.stocks.reduce((s, t) => s + (choices.weights[t] ?? 0), 0);
  const share = (t) => (total ? (choices.weights[t] ?? 0) / total : 0);
  const nameOf = (t) => meta.stocks.find((s) => s.ticker === t)?.name ?? t;

  const toggleStock = (ticker) => {
    const stocks = choices.stocks.includes(ticker)
      ? choices.stocks.filter((t) => t !== ticker)
      : [...choices.stocks, ticker];
    set({ stocks, weights: equalWeights(stocks) });
  };

  // Quick period buttons: the last N years, counted back from the newest date we have.
  const lastYears = (n) => {
    const end = new Date(meta.max_date);
    const start = new Date(end);
    start.setFullYear(end.getFullYear() - n);
    const iso = (d) => d.toISOString().slice(0, 10);
    set({ start: iso(start) < meta.min_date ? meta.min_date : iso(start), end: meta.max_date });
  };
  const activeYears = [1, 3, 5].find((n) => {
    const d = new Date(meta.max_date); d.setFullYear(d.getFullYear() - n);
    const s = d.toISOString().slice(0, 10);
    return choices.end === meta.max_date && (choices.start === s || (n === 5 && choices.start === meta.min_date));
  });

  return (
    <div className="rail">
      <div className="rail-head">
        <div className="rail-title">Build your mix</div>
        <div className="field-hint">Change anything; the results update by themselves.</div>
      </div>

      <Field n="01" title="Stocks" hint="Pick two or more.">
        <div className="chips">
          {meta.stocks.map((s) => {
            const on = choices.stocks.includes(s.ticker);
            return (
              <button key={s.ticker} type="button" aria-pressed={on} className={`chip ${on ? 'chip-on' : ''}`}
                      onClick={() => toggleStock(s.ticker)} title={`${s.ticker} · ${s.sector}`}>
                <span className="chip-flag">{s.country}</span>{s.name}
              </button>
            );
          })}
        </div>
      </Field>

      <Field n="02" title="How much in each" hint="Drag to change. Shares always add up to 100%.">
        {/* Allocation bar: each stock's share of the portfolio as a strip of ink */}
        <div className="alloc" aria-hidden="true">
          {choices.stocks.map((t, i) => (
            <span key={t} style={{ width: `${share(t) * 100}%`, background: SHADES[i % SHADES.length] }} title={nameOf(t)} />
          ))}
        </div>
        {choices.stocks.map((t, i) => (
          <div className="w-row" key={t}>
            <label className="w-label" htmlFor={`w-${t}`}>
              <span><i className="swatch" style={{ background: SHADES[i % SHADES.length] }} />{nameOf(t)}</span>
              <span className="w-pct">{(Math.round(share(t) * 1000) / 10).toFixed(1)}%</span>
            </label>
            <input id={`w-${t}`} type="range" min={0} max={100} step={1} value={choices.weights[t] ?? 0}
                   onChange={(e) => set({ weights: { ...choices.weights, [t]: Number(e.target.value) } })} />
          </div>
        ))}
        <button type="button" className="text-btn" onClick={() => set({ weights: equalWeights(choices.stocks) })}>
          Reset to equal shares
        </button>
      </Field>

      <Field n="03" title="Period" hint={`Data from ${meta.min_date} to ${meta.max_date}.`}>
        <div className="segmented">
          {[1, 3, 5].map((n) => (
            <button key={n} type="button" aria-pressed={activeYears === n} className={activeYears === n ? 'active' : ''}
                    onClick={() => lastYears(n)}>{n}Y</button>
          ))}
        </div>
        <div className="date-row">
          <input type="date" aria-label="Start date" className="input" min={meta.min_date} max={choices.end}
                 value={choices.start} onChange={(e) => e.target.value && set({ start: e.target.value })} />
          <span className="muted">→</span>
          <input type="date" aria-label="End date" className="input" min={choices.start} max={meta.max_date}
                 value={choices.end} onChange={(e) => e.target.value && set({ end: e.target.value })} />
        </div>
      </Field>

      <Field n="04" title="Compare with" hint="The market index your mix is measured against.">
        <div className="segmented">
          {meta.benchmarks.map((b) => (
            <button key={b.ticker} type="button" aria-pressed={choices.benchmark === b.ticker}
                    className={choices.benchmark === b.ticker ? 'active' : ''}
                    onClick={() => set({ benchmark: b.ticker })}>{b.name}</button>
          ))}
        </div>
      </Field>

      <Field n="05" title="Amount invested" hint="In Korean won.">
        <div className="input-group">
          <span className="addon">₩</span>
          <input type="number" aria-label="Amount invested in won" className="input" min={1_000_000} step={1_000_000}
                 value={choices.amount} onChange={(e) => set({ amount: Number(e.target.value) })} />
        </div>
      </Field>

      {/* Technical setting: most users never need it, so it starts folded away. */}
      <details className="advanced">
        <summary><span className="field-n">06</span> Advanced: safe-asset rate</summary>
        <div className="field-hint">Average US T-bill yield in our data ({meta.default_rf}%). Only used for the Sharpe ratio.</div>
        <div className="input-group">
          <input type="number" aria-label="Risk-free rate, percent per year" className="input" min={0} max={15} step={0.25}
                 value={choices.rf} onChange={(e) => set({ rf: Number(e.target.value) })} />
          <span className="addon">% / yr</span>
        </div>
      </details>

      <button type="button" className="btn-ink" onClick={onDownload} disabled={downloading || choices.stocks.length < 2}>
        {downloading ? 'Preparing…' : 'Download the data (CSV)'}
      </button>
    </div>
  );
}

// Every chosen stock starts with the same slider value; the API rescales to 100%.
export function equalWeights(stocks) {
  const v = stocks.length ? Math.round(100 / stocks.length) : 0;
  return Object.fromEntries(stocks.map((t) => [t, v]));
}

function Field({ n, title, hint, children }) {
  return (
    <div className="field">
      <div className="field-head"><span className="field-n">{n}</span><span className="field-title">{title}</span></div>
      <div className="field-hint">{hint}</div>
      {children}
    </div>
  );
}
