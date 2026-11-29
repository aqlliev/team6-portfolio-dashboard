"""Portfolio Dashboard (Team 6, Python Panthers), built with Dash.

Run from the repo root:   python app/app.py      then open http://127.0.0.1:8050
Reads data/clean_prices.csv, which the notebook writes after cleaning.
Styling lives in app/assets/style.css (Dash loads that folder automatically).
"""
import sys
from pathlib import Path

import pandas as pd
import plotly.graph_objects as go
import plotly.io as pio
import dash_bootstrap_components as dbc
from dash import ALL, Dash, Input, Output, State, dcc, html

ROOT = Path(__file__).resolve().parents[1]
sys.path.append(str(ROOT))
from src import explain as ex          # noqa: E402  plain-language labels
from src import portfolio as pf        # noqa: E402  our finance functions

# ====================================================================== data
prices = pd.read_csv(ROOT / 'data' / 'clean_prices.csv', index_col='Date', parse_dates=True)
meta = pd.read_csv(ROOT / 'data' / 'metadata.csv')
stocks_meta = meta[meta['Type'] == 'Stock'].set_index('Ticker')
ALL_STOCKS = stocks_meta.index.tolist()
NAMES = meta.set_index('Ticker')['Name'].to_dict()
BENCHMARKS = {'^KS11': 'KOSPI', '^GSPC': 'S&P 500'}
MIN_DATE, MAX_DATE = prices.index.min().date(), prices.index.max().date()
DEFAULT_RF = round(float(prices['^IRX'].mean()), 2)

# ====================================================================== chart style
PORT_COLOR, BENCH_COLOR = '#4F46E5', '#94A3B8'
pio.templates['clean'] = go.layout.Template(layout=dict(
    font=dict(family='Inter, system-ui, sans-serif', size=13, color='#334155'),
    paper_bgcolor='rgba(0,0,0,0)', plot_bgcolor='rgba(0,0,0,0)',
    xaxis=dict(gridcolor='#EEF0F5', zeroline=False, showline=False),
    yaxis=dict(gridcolor='#EEF0F5', zeroline=False, showline=False),
    colorway=['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'],
    margin=dict(l=10, r=10, t=30, b=10),
    legend=dict(orientation='h', yanchor='bottom', y=1.02, x=0),
    hoverlabel=dict(font_family='Inter, sans-serif'),
))
pio.templates.default = 'plotly_white+clean'
GRAPH_CONFIG = {'displayModeBar': False}


# ====================================================================== calculations
def weights_from_inputs(stocks, values, ids):
    """Match slider values to tickers; any stock without a slider yet gets an equal share."""
    given = {i['index']: (v or 0) for i, v in zip(ids, values)}
    raw = {t: given.get(t, 100 / len(stocks)) for t in stocks}
    if sum(raw.values()) == 0:
        raw = {t: 1 for t in stocks}
    return pf.normalise_weights(raw)


def compute(stocks, weights, start, end, bench):
    """Daily returns of the chosen stocks, the portfolio and the benchmark in the chosen period."""
    window = prices.loc[start:end]
    returns = pf.daily_returns(window[stocks + list(BENCHMARKS)])
    port = pf.portfolio_returns(returns, weights).rename('Your portfolio')
    bench_ret = returns[bench].rename(BENCHMARKS[bench])
    return window, returns, port, bench_ret


# ====================================================================== small UI builders
def control(title, hint, *children):
    return html.Div([html.Div(title, className='control-title'),
                     html.Div(hint, className='control-hint'), *children], className='control')


def badge(text, color):
    return html.Span(text, className=f'pill pill-{color}')


def kpi_card(title, value, pill, explain, compare):
    return dbc.Col(html.Div([
        html.Div(title, className='kpi-title'),
        html.Div([html.Span(value, className='kpi-value'), pill], className='kpi-row'),
        html.Div(explain, className='kpi-explain'),
        html.Div(compare, className='kpi-compare'),
    ], className='card-soft kpi'), xs=12, md=6, xxl=3, className='mb-3')


def chart_card(title, subtitle, graph_id, note_id=None, height=380):
    return html.Div([
        html.Div(title, className='chart-title'),
        html.Div(subtitle, className='chart-subtitle'),
        dcc.Graph(id=graph_id, config=GRAPH_CONFIG, style={'height': f'{height}px'}),
        html.Div(id=note_id, className='chart-note') if note_id else None,
    ], className='card-soft mb-3')


GLOSSARY = [
    ('Total growth', 'How much your money grew from the first to the last day. +100% means it doubled.'),
    ('Yearly return (CAGR)', 'The steady yearly growth rate that would give the same end result.'),
    ('Volatility (bumpiness)', 'How much the value typically swings in a year. We call under 15% low risk, '
     '15–25% medium and over 25% high (our rule of thumb).'),
    ('Worst drop (max drawdown)', 'The biggest fall from a high point to the lowest point after it, before a new high. '
     'It is the "how bad could it feel" number.'),
    ('Sharpe ratio', 'Extra return above a safe US Treasury bill, divided by volatility: reward per unit of risk. '
     'Under 0.5 weak, 0.5–1 fair, 1–2 good, over 2 excellent (rule of thumb).'),
    ('Beta', 'How strongly a stock follows the market. Beta 1.2 means it typically moves 12% when the market moves 10%. '
     'Korean stocks are compared with KOSPI and US stocks with the S&P 500.'),
    ('Correlation', 'From -1 to +1: how much two stocks rise and fall on the same days. '
     'Stocks with low correlation balance each other out, which is diversification.'),
    ('Risk-free rate', 'What a very safe investment paid: the average 13-week US T-bill yield, used in the Sharpe ratio.'),
    ('Assumptions', 'Returns in each stock\'s own currency, weights rebalanced daily, no fees or taxes. '
     'Past results do not predict the future. Educational analysis, not investment advice.'),
]

# ====================================================================== layout
sidebar = html.Div([
    control('1. Pick your stocks', 'Choose two or more.',
            dcc.Dropdown(id='stocks', value=ALL_STOCKS, multi=True, clearable=False,
                         options=[{'label': f'{NAMES[t]}  ·  {t}', 'value': t} for t in ALL_STOCKS])),
    control('2. How much in each?', 'Drag the sliders. They are rescaled to add up to 100%.',
            html.Div(id='weight-sliders'),
            dbc.Button('Reset to equal weights', id='reset-weights', color='link', size='sm', className='p-0 mt-1')),
    control('3. Time period', f'Data available from {MIN_DATE} to {MAX_DATE}.',
            dcc.DatePickerRange(id='dates', min_date_allowed=MIN_DATE, max_date_allowed=MAX_DATE,
                                start_date=MIN_DATE, end_date=MAX_DATE, display_format='YYYY-MM-DD')),
    control('4. Compare with', 'The market index your portfolio is measured against.',
            dbc.RadioItems(id='bench', value='^KS11', inline=True,
                           options=[{'label': v, 'value': k} for k, v in BENCHMARKS.items()],
                           className='btn-group w-100', inputClassName='btn-check',
                           labelClassName='btn btn-outline-primary', labelCheckedClassName='active')),
    control('5. Amount invested', 'In Korean won.',
            dbc.InputGroup([dbc.InputGroupText('₩'),
                            dbc.Input(id='amount', type='number', value=100_000_000, min=1_000_000, step=1_000_000)])),
    control('6. Safe-asset rate', 'Average US T-bill yield in our data. Used for the Sharpe ratio.',
            dbc.InputGroup([dbc.Input(id='rf', type='number', value=DEFAULT_RF, min=0, max=15, step=0.25),
                            dbc.InputGroupText('% / year')])),
    dbc.Button('⬇  Download data (CSV)', id='download-btn', color='primary', className='w-100 mt-2'),
    dcc.Download(id='download'),
], className='card-soft sidebar')

tabs = dbc.Tabs([
    dbc.Tab(label='Growth', tab_id='growth', children=[
        chart_card('What your money would be worth', 'Click a stock name in the legend to add it to the chart.',
                   'growth-chart', height=420),
    ]),
    dbc.Tab(label='Ups & downs', tab_id='risk', children=[
        chart_card('How far below its last high', '0% means at a new high. Deeper valleys = more painful periods.',
                   'drawdown-chart'),
        chart_card('When was it bumpy?', 'Volatility over the previous 60 trading days. Spikes = nervous markets.',
                   'rolling-chart'),
    ]),
    dbc.Tab(label='Diversification', tab_id='corr', children=[
        chart_card('Do the stocks move together?', 'Dark red = rise and fall on the same days. Pale = independent.',
                   'corr-chart', 'corr-note', height=480),
    ]),
    dbc.Tab(label='Market sensitivity', tab_id='beta', children=[
        chart_card('How much each stock reacts to the market (beta)',
                   'Bar label = how much the stock typically moved when its market moved 10%.',
                   'beta-chart', 'beta-note'),
    ]),
    dbc.Tab(label='Stock by stock', tab_id='stocks', children=[
        chart_card('Risk vs reward', 'Top-left is best: more growth for less bumpiness.', 'scatter-chart', height=420),
        html.Div([
            html.Div('Price trend with moving averages', className='chart-title'),
            html.Div('50-day and 200-day averages smooth out daily noise to show the trend.', className='chart-subtitle'),
            dcc.Dropdown(id='ma-stock', value=ALL_STOCKS[0], clearable=False, className='mb-2',
                         options=[{'label': NAMES[t], 'value': t} for t in ALL_STOCKS], style={'maxWidth': '320px'}),
            dcc.Graph(id='ma-chart', config=GRAPH_CONFIG, style={'height': '380px'}),
        ], className='card-soft mb-3'),
    ]),
    dbc.Tab(label='What do these words mean?', tab_id='glossary', children=[
        html.Div([html.Div([html.Div(term, className='term'), html.Div(text, className='term-text')],
                           className='glossary-item') for term, text in GLOSSARY], className='card-soft'),
    ]),
], id='tabs', active_tab='growth', className='mb-3')

app = Dash(__name__, title='Portfolio Dashboard',
           external_stylesheets=[dbc.themes.BOOTSTRAP,
                                 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'])
server = app.server   # used by gunicorn when deploying online

app.layout = dbc.Container([
    html.Div([
        html.Div([html.Div('Python Panthers · Team 6', className='eyebrow'),
                  html.H1('Portfolio Dashboard', className='page-title'),
                  html.Div('How would a mix of Korean and US stocks have done over the last 5 years?',
                           className='page-subtitle')]),
        badge('Educational analysis · not investment advice', 'grey'),
    ], className='header'),
    dbc.Row([
        dbc.Col(sidebar, lg=4, xl=3, className='mb-3'),
        dbc.Col([
            html.Div(id='story', className='story mb-3'),
            dbc.Row(id='kpis'),
            tabs,
        ], lg=8, xl=9),
    ]),
], fluid=True, className='page')


# ====================================================================== callbacks
@app.callback(Output('weight-sliders', 'children'),
              Input('stocks', 'value'), Input('reset-weights', 'n_clicks'))
def build_sliders(stocks, _):
    """One slider per chosen stock, all starting at an equal share."""
    stocks = stocks or []
    start = round(100 / len(stocks)) if stocks else 0
    return [html.Div([
        html.Div([html.Span(NAMES[t], className='w-name'),
                  html.Span(id={'type': 'weight-pct', 'index': t}, className='w-pct')], className='w-label'),
        dcc.Slider(id={'type': 'weight', 'index': t}, min=0, max=100, step=1, value=start, marks=None,
                   updatemode='mouseup'),
    ], className='w-row') for t in stocks]


@app.callback(Output({'type': 'weight-pct', 'index': ALL}, 'children'),
              Input({'type': 'weight', 'index': ALL}, 'value'))
def show_weight_pct(values):
    """Show each slider's share of the total, so the user sees the real weight."""
    total = sum(v or 0 for v in values)
    return [f'{(v or 0) / total:.0%}' if total else '0%' for v in values]


@app.callback(
    Output('story', 'children'), Output('kpis', 'children'),
    Output('growth-chart', 'figure'), Output('drawdown-chart', 'figure'), Output('rolling-chart', 'figure'),
    Output('corr-chart', 'figure'), Output('corr-note', 'children'),
    Output('beta-chart', 'figure'), Output('beta-note', 'children'),
    Output('scatter-chart', 'figure'),
    Input('stocks', 'value'), Input({'type': 'weight', 'index': ALL}, 'value'),
    Input('dates', 'start_date'), Input('dates', 'end_date'), Input('bench', 'value'),
    Input('amount', 'value'), Input('rf', 'value'),
    State({'type': 'weight', 'index': ALL}, 'id'),
)
def update_dashboard(stocks, w_values, start, end, bench, amount, rf, w_ids):
    stocks = stocks or []
    if len(stocks) < 2:
        warning = dbc.Alert('Pick at least two stocks in the left panel.', color='warning')
        empty = go.Figure()
        return warning, [], empty, empty, empty, empty, '', empty, '', empty

    amount = amount or 100_000_000
    rf_annual = (rf or 0) / 100
    weights = weights_from_inputs(stocks, w_values, w_ids)
    window, returns, port, bench_ret = compute(stocks, weights, start, end, bench)
    b_name = BENCHMARKS[bench]

    # ---------------- headline numbers
    p_total, b_total = pf.total_return(port), pf.total_return(bench_ret)
    p_final, b_final = amount * (1 + p_total), amount * (1 + b_total)
    p_vol, b_vol = pf.annual_volatility(port), pf.annual_volatility(bench_ret)
    p_dd, b_dd = pf.drawdown_details(port), pf.drawdown_details(bench_ret)
    p_sharpe, b_sharpe = pf.sharpe_ratio(port, rf_annual), pf.sharpe_ratio(bench_ret, rf_annual)
    p_cagr = pf.annual_return(port)

    diff = p_final - b_final
    story = [
        html.Span('The short version: '),
        f'₩{amount:,.0f} put into your portfolio on {window.index[0]:%d %b %Y} would be worth ',
        html.B(ex.won_short(p_final)), f' on {returns.index[-1]:%d %b %Y}. That is ',
        html.B(ex.won_short(abs(diff)), className='up' if diff >= 0 else 'down'),
        f' {"more" if diff >= 0 else "less"} than the same money in {b_name}. At its worst moment it was ',
        html.B(f'{-p_dd["max_drawdown"]:.0%} below its high'), f' ({b_name}: {-b_dd["max_drawdown"]:.0%}).',
    ]

    risk_label, risk_color = ex.risk_level(p_vol)
    sharpe_label, sharpe_color = ex.sharpe_level(p_sharpe)
    recovered = (f'Back to that high by {p_dd["recovery"]:%b %Y}.' if p_dd['recovery'] is not None
                 else 'It has not yet climbed back to that high.')
    kpis = [
        kpi_card('What your money became', ex.won_short(p_final),
                 badge(f'{p_total:+.0%}', 'green' if p_total >= 0 else 'red'),
                 f'{ex.won_short(amount)} grew about {p_cagr:.1%} a year on average.',
                 f'{b_name} would give {ex.won_short(b_final)} ({b_total:+.0%}).'),
        kpi_card('How bumpy the ride was', f'±{p_vol:.0%}', badge(risk_label, risk_color),
                 f'In a typical year the value swung about {p_vol:.0%} up or down.',
                 f'{b_name}: ±{b_vol:.0%} ({ex.risk_level(b_vol)[0].lower()}).'),
        kpi_card('Worst drop along the way', f'{p_dd["max_drawdown"]:.0%}',
                 badge(ex.won_short(amount * p_dd['max_drawdown']), 'red'),
                 f'From {p_dd["peak"]:%b %Y} to {p_dd["trough"]:%b %Y}. {recovered}',
                 f'{b_name} fell up to {b_dd["max_drawdown"]:.0%}.'),
        kpi_card('Reward for the risk taken', f'{p_sharpe:.2f}', badge(sharpe_label, sharpe_color),
                 'Sharpe ratio: extra return over a safe T-bill per unit of risk. Above 1 is good.',
                 f'{b_name}: {b_sharpe:.2f} ({ex.sharpe_level(b_sharpe)[0].lower()}).'),
    ]

    # ---------------- growth in won
    growth = go.Figure()
    for t in stocks:
        growth.add_trace(go.Scatter(x=returns.index, y=amount * (1 + pf.cumulative_returns(returns[t])),
                                    name=NAMES[t], line=dict(width=1.5), visible='legendonly',
                                    hovertemplate='%{x|%d %b %Y}<br>₩%{y:,.0f}<extra>' + NAMES[t] + '</extra>'))
    for series, color, width in [(bench_ret, BENCH_COLOR, 2), (port, PORT_COLOR, 3)]:
        growth.add_trace(go.Scatter(x=series.index, y=amount * (1 + pf.cumulative_returns(series)),
                                    name=series.name, line=dict(color=color, width=width),
                                    hovertemplate='%{x|%d %b %Y}<br>₩%{y:,.0f}<extra>' + series.name + '</extra>'))
    growth.add_hline(y=amount, line_dash='dot', line_color='#CBD5E1',
                     annotation_text='Amount invested', annotation_position='top left')
    growth.update_yaxes(tickprefix='₩', tickformat='~s')
    growth.update_layout(hovermode='x unified')

    # ---------------- drawdown + rolling volatility
    both = pd.concat([port, bench_ret], axis=1)
    dd = pf.drawdown_series(both)
    drawdown = go.Figure()
    for col, color in [(b_name, BENCH_COLOR), ('Your portfolio', PORT_COLOR)]:
        drawdown.add_trace(go.Scatter(x=dd.index, y=dd[col], name=col, fill='tozeroy',
                                      line=dict(color=color, width=1.5),
                                      hovertemplate='%{x|%d %b %Y}: %{y:.1%} below high<extra>' + col + '</extra>'))
    drawdown.update_yaxes(tickformat='.0%')

    roll = pf.rolling_volatility(both, 60)
    rolling = go.Figure()
    for col, color in [(b_name, BENCH_COLOR), ('Your portfolio', PORT_COLOR)]:
        rolling.add_trace(go.Scatter(x=roll.index, y=roll[col], name=col, line=dict(color=color, width=2),
                                     hovertemplate='%{x|%d %b %Y}: ±%{y:.0%} a year<extra>' + col + '</extra>'))
    rolling.update_yaxes(tickformat='.0%')

    # ---------------- correlation
    corr = returns[stocks].corr()
    labels = [NAMES[t] for t in stocks]
    corr_fig = go.Figure(go.Heatmap(z=corr.values, x=labels, y=labels, zmin=-1, zmax=1, colorscale='RdBu_r',
                                    text=corr.round(2).values, texttemplate='%{text}',
                                    hovertemplate='%{y} & %{x}: %{z:.2f}<extra></extra>'))
    corr_fig.update_layout(yaxis=dict(autorange='reversed'), xaxis=dict(tickangle=-30))
    pairs = corr.where(~pd.DataFrame(
        [[i <= j for j in range(len(stocks))] for i in range(len(stocks))], index=stocks, columns=stocks)).stack()
    hi_pair, lo_pair = pairs.idxmax(), pairs.idxmin()
    corr_note = [
        html.Div(['Most alike: ', html.B(f'{NAMES[hi_pair[0]]} & {NAMES[hi_pair[1]]}'),
                  f' ({pairs.max():.2f}) {ex.corr_words(pairs.max())}. Holding both adds less safety.']),
        html.Div(['Best balance: ', html.B(f'{NAMES[lo_pair[0]]} & {NAMES[lo_pair[1]]}'),
                  f' ({pairs.min():.2f}) {ex.corr_words(pairs.min())}, so one can hold up when the other falls.']),
        html.Div('Note: Korean and US stocks look less linked partly because Seoul closes before New York opens, '
                 'so the same news reaches them on different days.', className='muted'),
    ]

    # ---------------- beta vs each stock's own market
    beta = pd.Series({t: pf.estimate_beta(returns[t], returns[stocks_meta.loc[t, 'LocalBenchmark']])['beta']
                      for t in stocks}).sort_values()
    market_of = {t: BENCHMARKS[stocks_meta.loc[t, 'LocalBenchmark']] for t in stocks}
    beta_fig = go.Figure(go.Bar(
        x=beta.values, y=[NAMES[t] for t in beta.index], orientation='h',
        marker_color=['#EF4444' if b > 1 else '#10B981' for b in beta.values],
        text=[f'{b * 10:.0f}%' for b in beta.values], textposition='outside',
        customdata=[ex.beta_sentence(NAMES[t], beta[t], market_of[t]) for t in beta.index],
        hovertemplate='%{customdata}<extra></extra>'))
    beta_fig.add_vline(x=1, line_dash='dash', line_color='#64748B', annotation_text='moves like the market')
    beta_fig.update_xaxes(title='Beta (1 = moves like its market)')
    most, least = beta.index[-1], beta.index[0]
    beta_note = [
        html.Div([html.B('Most sensitive: '), ex.beta_sentence(NAMES[most], beta[most], market_of[most])]),
        html.Div([html.B('Calmest: '), ex.beta_sentence(NAMES[least], beta[least], market_of[least])]),
        html.Div('Red bars amplify market moves; green bars soften them.', className='muted'),
    ]

    # ---------------- risk vs reward scatter
    table = pf.summary_table(pd.concat([returns[stocks], port, bench_ret], axis=1), rf_annual)
    scatter = go.Figure()
    for name, row in table.iterrows():
        is_port, is_bench = name == 'Your portfolio', name == b_name
        scatter.add_trace(go.Scatter(
            x=[row['Annual volatility']], y=[row['Annual return (CAGR)']], mode='markers+text',
            text=[NAMES.get(name, name)], textposition='top center', showlegend=False,
            marker=dict(size=18 if is_port else 12, symbol='star' if is_port else 'circle',
                        color=PORT_COLOR if is_port else BENCH_COLOR if is_bench else '#0EA5E9'),
            hovertemplate=f'<b>{NAMES.get(name, name)}</b><br>Bumpiness ±%{{x:.0%}}<br>'
                          f'Growth %{{y:.1%}} a year<extra></extra>'))
    scatter.update_xaxes(title='Bumpiness (annual volatility)', tickformat='.0%')
    scatter.update_yaxes(title='Average growth per year', tickformat='.0%')

    return story, kpis, growth, drawdown, rolling, corr_fig, corr_note, beta_fig, beta_note, scatter


@app.callback(Output('ma-chart', 'figure'),
              Input('ma-stock', 'value'), Input('dates', 'start_date'), Input('dates', 'end_date'))
def update_ma_chart(ticker, start, end):
    """Price with 50- and 200-day moving averages (stretch goal)."""
    window = prices.loc[start:end, ticker]
    fig = go.Figure()
    fig.add_trace(go.Scatter(x=window.index, y=window, name='Price', line=dict(color='#CBD5E1', width=1.5)))
    fig.add_trace(go.Scatter(x=window.index, y=window.rolling(50).mean(), name='50-day average',
                             line=dict(color='#0EA5E9', width=2)))
    fig.add_trace(go.Scatter(x=window.index, y=window.rolling(200).mean(), name='200-day average',
                             line=dict(color=PORT_COLOR, width=2.5)))
    fig.update_yaxes(title='Price (local currency)', tickformat='~s')
    fig.update_layout(hovermode='x unified')
    return fig


@app.callback(Output('download', 'data'), Input('download-btn', 'n_clicks'),
              State('stocks', 'value'), State({'type': 'weight', 'index': ALL}, 'value'),
              State({'type': 'weight', 'index': ALL}, 'id'),
              State('dates', 'start_date'), State('dates', 'end_date'), State('bench', 'value'),
              prevent_initial_call=True)
def download_csv(_, stocks, w_values, w_ids, start, end, bench):
    """Filtered daily returns of the portfolio, benchmark and each chosen stock."""
    if not stocks or len(stocks) < 2:
        return None
    weights = weights_from_inputs(stocks, w_values, w_ids)
    _, returns, port, bench_ret = compute(stocks, weights, start, end, bench)
    out = pd.concat([port, bench_ret, returns[stocks]], axis=1)
    return dcc.send_data_frame(out.to_csv, f'portfolio_returns_{start[:10]}_{end[:10]}.csv')


if __name__ == '__main__':
    app.run(debug=False, port=8050)
