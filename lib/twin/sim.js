// Ambulance race: the same street network, two regimes. All numbers come from this code.
import { SPEED, VC, dijkstra, pathTo, dist } from "./graph";

export const TRAFFIC = { night: 0.45, day: 1, peak: 1.45, jam: 1.8 };
const hsh = (n) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 13; return x >>> 0; };

function edgeTime(e, mult, ai) {
  const v = SPEED[e.cls] * (ai ? 1.1 : 1) / 3.6; // m/s, siren lets the AI ambulance keep its speed
  const vc = Math.min(1.6, VC[e.cls] * mult) * (ai ? 0.5 : 1);
  return (e.len / v) * (1 + 0.15 * Math.pow(vc, 4));
}

// hospitals: [{node, name}] already snapped to graph nodes
export function planRace(g, src, hospitals, mult) {
  if (!hospitals.length) return null;
  const targets = hospitals.map((h) => h.node);
  const A = dijkstra(g, src, (e) => edgeTime(e, mult, true), targets);
  let best = null;
  for (const h of hospitals) if (isFinite(A.d[h.node]) && (!best || A.d[h.node] < A.d[best.node])) best = h;
  if (!best) return null;
  const path = pathTo(A.prev, best.node);
  const schedule = (ai) => {
    const seg = []; let t = 0, stops = 0, wait = 0, len = 0;
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k];
      const e = g.adj[a].find((x) => x.to === b); const dt = edgeTime(e, mult, ai);
      seg.push({ t0: t, t1: t + dt, a: g.nodes[a].p, b: g.nodes[b].p }); t += dt; len += e.len;
      if (k < path.length - 1 && g.nodes[b].signal && !ai) {
        const h = hsh(b);
        if (h % 10 < 6) { const w = 8 + (h % 27); seg.push({ t0: t, t1: t + w, a: g.nodes[b].p, b: g.nodes[b].p, wait: true }); t += w; stops++; wait += w; }
      }
    }
    return { seg, T: t, stops, wait, len };
  };
  const N = schedule(false), AI = schedule(true);
  const signals = path.slice(1, -1).filter((i) => g.nodes[i].signal);
  return {
    hospital: best, path, coords: path.map((i) => g.nodes[i].p), N, AI,
    signals: signals.map((i) => ({ i, p: g.nodes[i].p, tAI: AI.seg.find((s) => s.b === g.nodes[i].p)?.t1 ?? 0 })),
    crossCars: Math.round(signals.length * 3.4 * mult),
  };
}

export function posAt(S, t) {
  for (const s of S.seg) if (t <= s.t1) {
    const k = s.wait ? 0 : (t - s.t0) / ((s.t1 - s.t0) || 1);
    return { p: [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k], wait: !!s.wait, end: false };
  }
  const l = S.seg[S.seg.length - 1]; return { p: l ? l.b : [0, 0], wait: false, end: true };
}

export function doneLine(S, t) {
  const pts = [];
  for (const s of S.seg) {
    if (s.wait) continue;
    if (!pts.length) pts.push(s.a);
    if (t >= s.t1) pts.push(s.b);
    else { const k = Math.max(0, (t - s.t0) / ((s.t1 - s.t0) || 1)); pts.push([s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k]); break; }
  }
  return pts;
}

export const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
export { dist };
