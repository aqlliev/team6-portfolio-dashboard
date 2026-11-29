// Same wording as the GLOSSARY list in app/app.py, so both apps explain terms identically.
const GLOSSARY = [
  ['Total growth', 'How much your money grew from the first to the last day. +100% means it doubled.'],
  ['Yearly return (CAGR)', 'The steady yearly growth rate that would give the same end result.'],
  ['Volatility (bumpiness)', 'How much the value typically swings in a year. We call under 15% low risk, 15–25% medium and over 25% high (our rule of thumb).'],
  ['Worst drop (max drawdown)', 'The biggest fall from a high point to the lowest point after it, before a new high. It is the "how bad could it feel" number.'],
  ['Sharpe ratio', 'Extra return above a safe US Treasury bill, divided by volatility: reward per unit of risk. Under 0.5 weak, 0.5–1 fair, 1–2 good, over 2 excellent (rule of thumb).'],
  ['Beta', 'How strongly a stock follows the market. Beta 1.2 means it typically moves 12% when the market moves 10%. Korean stocks are compared with KOSPI and US stocks with the S&P 500.'],
  ['Correlation', 'From -1 to +1: how much two stocks rise and fall on the same days. Stocks with low correlation balance each other out, which is diversification.'],
  ['Risk-free rate', 'What a very safe investment paid: the average 13-week US T-bill yield, used in the Sharpe ratio.'],
  ['Red and blue', 'Korean stock apps show rises in red and falls in blue. Use the switch at the top to change to Western colours (green up, red down).'],
  ['Assumptions', "Returns in each stock's own currency, weights rebalanced daily, no fees or taxes. Past results do not predict the future. Educational analysis, not investment advice."],
];

export default function Glossary() {
  return (
    <section className="panel">
      <div className="panel-head"><span className="panel-n">06</span><div><h3 className="panel-title">Words, explained</h3>
        <div className="panel-sub">Every term on this page in one plain sentence.</div></div></div>
      <dl className="glossary">
        {GLOSSARY.map(([term, text]) => (
          <div className="glossary-item" key={term}><dt>{term}</dt><dd>{text}</dd></div>
        ))}
      </dl>
    </section>
  );
}
