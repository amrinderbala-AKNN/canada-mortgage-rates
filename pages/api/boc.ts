import type { NextApiRequest, NextApiResponse } from "next";
import { BOC, BOC_DATES } from "../../lib/bocRates";

function getLastAndNext() {
  const now = Date.now();
  const dates = BOC_DATES.map(d => new Date(d + "T14:45:00Z"));
  let last = dates[0], next = dates[dates.length - 1];
  for (const d of dates) {
    if (d.getTime() <= now) last = d;
    else { next = d; break; }
  }
  const fmt = (d: Date) => d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return { last: fmt(last), next: fmt(next) };
}

async function getJson(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

let cache: { data: any; ts: number } | null = null;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=7200");
  if (cache && Date.now() - cache.ts < 3600000) return res.status(200).json(cache.data);

  const { last, next } = getLastAndNext();
  const V = "https://www.bankofcanada.ca/valet/observations/";
  let overnight = BOC.overnight, cadusd = "0.72", inflation = "n/a", live = false;

  const [ovRes, fxRes, cpiRes] = await Promise.allSettled([
    getJson(V + "V39079/json?recent=1"),
    getJson(V + "FXUSDCAD/json?recent=1"),
    getJson(V + "V41690973/json?recent=13"),
  ]);

  if (ovRes.status === "fulfilled") {
    const v = parseFloat(ovRes.value?.observations?.[0]?.V39079?.v);
    if (isFinite(v) && v > 0 && v < 20) { overnight = v.toFixed(2); live = true; }
  }
  if (fxRes.status === "fulfilled") {
    const r = parseFloat(fxRes.value?.observations?.[0]?.FXUSDCAD?.v);
    if (isFinite(r) && r > 0) cadusd = (1 / r).toFixed(2);
  }
  if (cpiRes.status === "fulfilled") {
    const obs = (cpiRes.value?.observations || []).slice().sort((a: any, b: any) => (a.d < b.d ? -1 : 1));
    if (obs.length >= 13) {
      const latest = parseFloat(obs[obs.length - 1]?.V41690973?.v);
      const base = parseFloat(obs[obs.length - 13]?.V41690973?.v);
      if (isFinite(latest) && isFinite(base) && base > 0) inflation = ((latest / base - 1) * 100).toFixed(1);
    }
  }

  // Derived: prime = overnight + 2.20; Bank Rate = overnight + 0.25
  const prime = (parseFloat(overnight) + 2.2).toFixed(2);
  const bankRate = (parseFloat(overnight) + 0.25).toFixed(2);
  // Rough estimates only (not lender quotes)
  const primeNum = parseFloat(prime);
  const variable = (primeNum - 1.10).toFixed(2);
  const fixed5yr = (primeNum + 0.44).toFixed(2);
  const fixed3yr = (primeNum + 0.24).toFixed(2);
  const fixed1yr = (primeNum + 0.04).toFixed(2);

  const data = {
    overnight, prime, bankRate, cadusd, inflation, live,
    asOf: new Date().toISOString().slice(0, 10),
    lastDecision: last, nextAnnouncement: next,
    variable, fixed5yr, fixed3yr, fixed1yr,
    items: [
      { label: "Overnight Rate", value: overnight + "%", change: "up" },
      { label: "Prime Rate", value: prime + "%", change: "up" },
      { label: "Bank Rate", value: bankRate + "%", change: "up" },
      { label: "Inflation", value: inflation + (inflation === "n/a" ? "" : "%"), change: "up" },
      { label: "Last Decision", value: last, change: "up" },
      { label: "Next Announcement", value: next, change: "hold" },
      { label: "CAD/USD", value: "~" + cadusd, change: "hold" },
    ],
  };
  cache = { data, ts: Date.now() };
  return res.status(200).json(data);
}
