// Road graph built from the OpenStreetMap roads that the map has loaded (vector tiles).
// Pure functions: testable in node. Distances in metres, times in seconds.

export const SPEED = { motorway: 70, trunk: 60, primary: 50, secondary: 45, tertiary: 40, minor: 30, service: 15 }; // km/h
export const VC = { motorway: .8, trunk: .85, primary: .85, secondary: .72, tertiary: .58, minor: .35, service: .2 };
const MAJOR = new Set(["motorway", "trunk", "primary", "secondary", "tertiary"]);
export const isMajor = (c) => MAJOR.has(c);

const R = 6371000, rad = Math.PI / 180;
export function dist(a, b) {
  const x = (b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad), y = (b[1] - a[1]) * rad;
  return Math.sqrt(x * x + y * y) * R;
}

// lines: [{cls, coords:[[lng,lat],...]}], tileZoom: zoom of the tiles (for joining roads cut at tile edges)
export function buildGraph(lines, tileZoom = 14) {
  const nodes = [], adj = [], cell = new Map();
  const CS = 1e-4; // ~10 m grid cells for the merge index
  const ck = (x, y) => Math.floor(x / CS) + ":" + Math.floor(y / CS);
  function nodeAt(p) {
    const cx = Math.floor(p[0] / CS), cy = Math.floor(p[1] / CS);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const arr = cell.get((cx + dx) + ":" + (cy + dy));
      if (arr) for (const i of arr) if (dist(nodes[i].p, p) < 1.5) return i;
    }
    const i = nodes.length; nodes.push({ p: [p[0], p[1]], major: false, deg: 0 }); adj.push([]);
    const k = ck(p[0], p[1]); (cell.get(k) || cell.set(k, []).get(k)).push(i);
    return i;
  }
  const seen = new Set();
  function link(a, b, cls, len) {
    if (a === b) return;
    const key = a < b ? a + "-" + b : b + "-" + a;
    if (seen.has(key)) return; seen.add(key);
    adj[a].push({ to: b, cls, len }); adj[b].push({ to: a, cls, len });
    if (isMajor(cls)) { nodes[a].major = true; nodes[b].major = true; }
  }
  for (const ln of lines) {
    const cls = ln.cls in SPEED ? ln.cls : "minor";
    let prev = null;
    for (const p of ln.coords) {
      const i = nodeAt(p);
      if (prev !== null) link(prev, i, cls, dist(nodes[prev].p, nodes[i].p));
      prev = i;
    }
  }
  // Roads are cut at tile edges and the pieces may not share a vertex: join dead ends near a tile edge
  // to the nearest node of the same road class within 70 m.
  const n2 = 2 ** tileZoom;
  const nearEdge = (p) => {
    const tx = ((p[0] + 180) / 360) * n2;
    const s = Math.sin(p[1] * rad), ty = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n2;
    const fx = tx - Math.floor(tx), fy = ty - Math.floor(ty);
    return Math.min(fx, 1 - fx, fy, 1 - fy) < 0.04;
  };
  nodes.forEach((n, i) => (n.deg = adj[i].length));
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].deg !== 1 || !nearEdge(nodes[i].p)) continue;
    const cls = adj[i][0].cls; let best = -1, bd = 70;
    const cx = Math.floor(nodes[i].p[0] / CS), cy = Math.floor(nodes[i].p[1] / CS);
    for (let dx = -9; dx <= 9; dx++) for (let dy = -7; dy <= 7; dy++) {
      const arr = cell.get((cx + dx) + ":" + (cy + dy)); if (!arr) continue;
      for (const j of arr) {
        if (j === i || adj[i].some((e) => e.to === j) || !adj[j].some((e) => e.cls === cls)) continue;
        const d = dist(nodes[i].p, nodes[j].p); if (d < bd) { bd = d; best = j; }
      }
    }
    if (best >= 0) link(i, best, cls, bd);
  }
  nodes.forEach((n, i) => (n.deg = adj[i].length));
  // signals: junctions of 3+ roads where a major road takes part (no city signal registry is open)
  nodes.forEach((n, i) => (n.signal = n.deg >= 3 && adj[i].some((e) => isMajor(e.cls))));
  return { nodes, adj, cell, CS };
}

export function nearestNode(g, p, maxM = 400) {
  let best = -1, bd = maxM;
  const cx = Math.floor(p[0] / g.CS), cy = Math.floor(p[1] / g.CS);
  for (let r = 0; r <= 40; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const arr = g.cell.get((cx + dx) + ":" + (cy + dy)); if (!arr) continue;
      for (const j of arr) { if (g.adj[j].length === 0) continue; const d = dist(g.nodes[j].p, p); if (d < bd) { bd = d; best = j; } }
    }
    if (best >= 0 && r * g.CS * 78000 > bd) break;
  }
  return best;
}

// Dijkstra with a binary heap. cost(edge) -> seconds. Returns dist + prev arrays.
export function dijkstra(g, src, cost, stopAt) {
  const N = g.nodes.length, d = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const h = [];
  const push = (k, v) => { h.push([k, v]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  d[src] = 0; push(0, src); let left = stopAt ? new Set(stopAt) : null;
  while (h.length) {
    const [du, u] = pop(); if (done[u]) continue; done[u] = 1;
    if (left) { left.delete(u); if (!left.size) break; }
    for (const e of g.adj[u]) { const c = du + cost(e, u); if (c < d[e.to]) { d[e.to] = c; prev[e.to] = u; push(c, e.to); } }
  }
  return { d, prev };
}

export function pathTo(prev, dst) { const out = []; for (let c = dst; c !== -1; c = prev[c]) out.push(c); return out.reverse(); }
