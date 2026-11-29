"""Turn finance numbers into plain words for a non-expert investor.

The thresholds below are rules of thumb we chose for readability, not official definitions.
They are stated in the app's glossary so the user knows where the labels come from.
"""


def won_short(amount):
    """Short won format: 338739543 -> '₩338.7M', -23955717 -> '-₩24.0M'."""
    sign = '-' if amount < 0 else ''
    x = abs(amount)
    if x >= 1e9:
        return f'{sign}₩{x / 1e9:,.2f}B'
    if x >= 1e6:
        return f'{sign}₩{x / 1e6:,.1f}M'
    return f'{sign}₩{x:,.0f}'


def risk_level(volatility):
    """Label annual volatility as Low / Medium / High. Returns (label, colour name)."""
    if volatility < 0.15:
        return 'Low risk', 'green'
    if volatility < 0.25:
        return 'Medium risk', 'amber'
    return 'High risk', 'red'


def sharpe_level(sharpe):
    """Label a Sharpe ratio. Returns (label, colour name)."""
    if sharpe < 0:
        return 'Lost vs. safe asset', 'red'
    if sharpe < 0.5:
        return 'Weak', 'amber'
    if sharpe < 1:
        return 'Fair', 'amber'
    if sharpe < 2:
        return 'Good', 'green'
    return 'Excellent', 'green'


def corr_words(corr):
    """Describe a correlation coefficient in everyday words."""
    if corr >= 0.7:
        return 'move together strongly'
    if corr >= 0.4:
        return 'often move together'
    if corr >= 0.2:
        return 'are only loosely linked'
    return 'move mostly independently'


def verdict(p_final, b_final, p_max_drawdown, b_max_drawdown, market):
    """One-sentence answer to 'was this mix better than the market?', judged on money made and worst fall.

    Drawdowns are negative numbers, so the LARGER value is the smaller fall.
    Returns (headline, tone) where tone is 'good', 'mixed' or 'bad'.
    """
    more_money = p_final >= b_final
    smaller_fall = p_max_drawdown >= b_max_drawdown
    if more_money and smaller_fall:
        return f'This mix beat {market}: more money and smaller falls.', 'good'
    if more_money:
        return f'This mix made more than {market}, but its falls were deeper.', 'mixed'
    if smaller_fall:
        return f'This mix was calmer than {market}, but it made less money.', 'mixed'
    return f'{market} did better: more money and smaller falls.', 'bad'


def beta_sentence(name, beta, market):
    """E.g. 'When KOSPI moves 10%, Samsung has typically moved about 12%.'"""
    return f'When {market} moves 10%, {name} has typically moved about {beta * 10:.0f}%.'
