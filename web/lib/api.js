// All calls from the React front end to the FastAPI backend live in this one file.
// The front end never calculates finance numbers itself: it sends the user's choices and draws what comes back.

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';

async function check(res) {
  if (!res.ok) {
    // FastAPI sends errors as {"detail": "..."}; show that message to the user.
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `API error ${res.status}`);
  }
  return res;
}

export async function getMeta() {
  const res = await check(await fetch(`${API}/api/meta`));
  return res.json();
}

export async function analyze(choices) {
  const res = await check(await fetch(`${API}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(choices),
  }));
  return res.json();
}

export async function getPrices(ticker, start, end) {
  const q = new URLSearchParams({ start, end });
  const res = await check(await fetch(`${API}/api/prices/${encodeURIComponent(ticker)}?${q}`));
  return res.json();
}

export async function downloadCsv(choices) {
  const res = await check(await fetch(`${API}/api/download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(choices),
  }));
  // Turn the CSV text into a file the browser saves.
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `portfolio_returns_${choices.start}_${choices.end}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
