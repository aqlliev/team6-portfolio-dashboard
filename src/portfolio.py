"""Our own portfolio-analytics functions, used by the notebook, the Dash app and the FastAPI backend (api/main.py).

Conventions
-----------
* `prices`  : DataFrame, index = dates, one column per ticker (adjusted close).
* `returns` : DataFrame or Series of simple daily returns, e.g. 0.01 = +1 %.
* 252 trading days per year. Volatility scales with the square root of time (sqrt(252)),
  while average returns scale linearly (x 252).
"""
import numpy as np
import pandas as pd
from scipy import stats

TRADING_DAYS = 252


# ---------------------------------------------------------------- returns
def daily_returns(prices):
    """Simple daily returns: today's price / yesterday's price - 1. First row is dropped (NaN)."""
    return prices.pct_change().iloc[1:]


def cumulative_returns(returns):
    """Growth of 1 unit invested: (1 + r1) * (1 + r2) * ... - 1."""
    return (1 + returns).cumprod() - 1


def total_return(returns):
    """Total return over the whole period, e.g. 0.50 = +50 %."""
    return (1 + returns).prod() - 1


def annual_return(returns):
    """Compound annual growth rate (CAGR) implied by the daily returns."""
    n_days = returns.shape[0]
    return (1 + returns).prod() ** (TRADING_DAYS / n_days) - 1


def annual_volatility(returns):
    """Annualised standard deviation of daily returns (daily std x sqrt(252))."""
    return returns.std() * np.sqrt(TRADING_DAYS)


# ---------------------------------------------------------------- risk
def drawdown_series(returns):
    """Percentage below the previous peak on every day (0 at a new high, negative otherwise)."""
    wealth = (1 + returns).cumprod()
    running_peak = wealth.cummax()
    return wealth / running_peak - 1


def max_drawdown(returns):
    """Largest peak-to-trough fall, e.g. -0.35 = the investment fell 35 % from its high.

    Works on a Series (one number) or a DataFrame (one number per column).
    """
    return drawdown_series(returns).min()


def drawdown_details(returns):
    """When the worst fall started (peak), bottomed out (trough) and was fully recovered.

    `returns` is one Series. `recovery` is None if the value never got back to the old peak.
    """
    wealth = (1 + returns).cumprod()
    dd = wealth / wealth.cummax() - 1
    trough = dd.idxmin()
    peak = wealth.loc[:trough].idxmax()
    after = wealth.loc[trough:]
    recovered = after[after >= wealth.loc[peak]]
    return {
        'max_drawdown': dd.min(),
        'peak': peak,
        'trough': trough,
        'recovery': recovered.index[0] if len(recovered) else None,
    }


def sharpe_ratio(returns, rf_annual):
    """Annualised Sharpe ratio = (average annual return - risk-free rate) / annual volatility.

    rf_annual is a decimal, e.g. 0.035 for 3.5 % a year.
    Uses the arithmetic mean of daily returns, the textbook definition.
    """
    excess_daily = returns - rf_annual / TRADING_DAYS
    return excess_daily.mean() * TRADING_DAYS / (returns.std() * np.sqrt(TRADING_DAYS))


def rolling_volatility(returns, window=60):
    """Annualised volatility over a moving window of `window` trading days."""
    return returns.rolling(window).std() * np.sqrt(TRADING_DAYS)


# ---------------------------------------------------------------- portfolio
def normalise_weights(weights):
    """Scale a dict / Series of weights so they add up to 1."""
    w = pd.Series(weights, dtype=float)
    if w.sum() <= 0:
        raise ValueError('Weights must add up to more than 0.')
    return w / w.sum()


def portfolio_returns(returns, weights):
    """Daily portfolio return = weighted sum of the stocks' daily returns.

    Assumes the portfolio is rebalanced back to the target weights every day
    (a simplification, stated in the report).
    """
    w = normalise_weights(weights)
    return returns[w.index].mul(w, axis=1).sum(axis=1)


def summary_table(returns, rf_annual):
    """One row per column of `returns` with the main KPIs."""
    return pd.DataFrame({
        'Total return': total_return(returns),
        'Annual return (CAGR)': annual_return(returns),
        'Annual volatility': annual_volatility(returns),
        'Max drawdown': max_drawdown(returns),
        'Sharpe ratio': sharpe_ratio(returns, rf_annual),
    })


# ---------------------------------------------------------------- beta
def estimate_beta(stock_returns, market_returns):
    """Linear regression  stock = alpha + beta * market  on daily returns (SciPy linregress).

    beta > 1 : the stock tends to move MORE than the market
    beta < 1 : the stock tends to move LESS than the market
    Returns a dict with beta, alpha (annualised), r_squared and the p-value of beta.
    """
    both = pd.concat([stock_returns, market_returns], axis=1).dropna()
    result = stats.linregress(both.iloc[:, 1], both.iloc[:, 0])
    return {
        'beta': result.slope,
        'alpha_annual': result.intercept * TRADING_DAYS,
        'r_squared': result.rvalue ** 2,
        'p_value': result.pvalue,
        'n_days': len(both),
    }


# ---------------------------------------------------------------- formatting helpers
def to_won(amount):
    """Format a number as Korean won, e.g. 12345678 -> '₩12,345,678', -500 -> '-₩500'."""
    sign = '-' if amount < 0 else ''
    return f'{sign}₩{abs(amount):,.0f}'
