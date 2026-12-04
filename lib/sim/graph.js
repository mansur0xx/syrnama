import raw from "./data/graph.json" with { type: "json" };
import {
  GRAPH_BBOX,
  TRAFFIC,
  STATIONS,
  HOSPITALS,
  INCIDENTS,
  SITES,
  SIM,
} from "./constants.js";
import { ApiError } from "./http.js";

export const GRAPH = raw;
export const NODE = new Map(raw.nodes.map((n) => [n.id, n]));
export const EDGE = new Map(raw.edges.map((e) => [e.id, e]));

export const ARCS = new Map();
export const INCIDENT_EDGES = new Map();

for (const n of raw.nodes) {
  ARCS.set(n.id, []);
  INCIDENT_EDGES.set(n.id, []);
}

for (const e of raw.edges) {
  ARCS.get(e.a)?.push({ to: e.b, edgeId: e.id, edge: e, reverse: false });
  if (!e.oneway) {
    ARCS.get(e.b)?.push({ to: e.a, edgeId: e.id, edge: e, reverse: true });
  }
  INCIDENT_EDGES.get(e.a)?.push(e);
  INCIDENT_EDGES.get(e.b)?.push(e);
}

const NAMED_POINTS = new Map();
for (const s of STATIONS) NAMED_POINTS.set(s.id, { ll: s.ll, label: s.name, kind: "station" });
for (const h of HOSPITALS) NAMED_POINTS.set(h.id, { ll: h.ll, label: h.name, kind: "hospital" });
for (const i of INCIDENTS) NAMED_POINTS.set(i.id, { ll: i.ll, label: i.title, kind: "incident" });
for (const s of SITES) NAMED_POINTS.set(s.id, { ll: s.ll, label: s.name, kind: "site" });

export function hash(s) {
  let h = 0;
  for (const c of String(s)) {
    h = (h * 31 + c.charCodeAt(0)) >>> 0;
  }
  return h;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function haversineM(a, b) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const q = s1 * s1 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(q)));
}

export function snap(ll) {
  const [lat, lng] = ll;
  let best = null;
  let bestD = Infinity;
  for (const n of raw.nodes) {
    const dLat = n.ll[0] - lat;
    const dLng = (n.ll[1] - lng) * 0.71;
    const d2 = dLat * dLat + dLng * dLng;
    if (d2 < bestD) {
      bestD = d2;
      best = n;
    }
  }
  return best;
}

export function resolvePoint(x, field = "point") {
  if (typeof x === "string") {
    const found = NAMED_POINTS.get(x);
    if (!found) {
      throw new ApiError(
        404,
        "NOT_FOUND",
        `Неизвестная точка: ${x}`,
        `Белгісіз нүкте: ${x}`,
        { field, value: x }
      );
    }
    const node = snap(found.ll);
    return { ll: found.ll, nodeId: node.id, label: found.label };
  }
  if (Array.isArray(x) && x.length === 2 && Number.isFinite(x[0]) && Number.isFinite(x[1])) {
    const [lat, lng] = x;
    const pad = 0.01;
    if (
      lat < GRAPH_BBOX.south - pad ||
      lat > GRAPH_BBOX.north + pad ||
      lng < GRAPH_BBOX.west - pad ||
      lng > GRAPH_BBOX.east + pad
    ) {
      throw new ApiError(
        400,
        "BAD_REQUEST",
        "Координаты вне границ карты Кызылорды",
        "Координаттар Қызылорда картасының шегінен тыс",
        { field }
      );
    }
    const node = snap(x);
    return {
      ll: [lat, lng],
      nodeId: node.id,
      label: { ru: "Точка на карте", kk: "Картадағы нүкте" },
    };
  }
  throw new ApiError(
    400,
    "BAD_REQUEST",
    `Некорректное значение поля ${field}`,
    `${field} өрісінің мәні қате`,
    { field }
  );
}

export function vcOf(edge, trafficKey = "peak", extra = 0) {
  const mult = (TRAFFIC[trafficKey] || TRAFFIC.peak).mult;
  return Math.max(0, Math.min(edge.baseVC * mult + extra, SIM.VC_CAP));
}

export function edgeTimes(edge, vc) {
  const t0 = edge.lengthM / (edge.speedKmh / 3.6);
  const tCar = t0 * (1 + SIM.BPR_ALPHA * Math.pow(vc, SIM.BPR_BETA));
  return { t0, tCar };
}

export function bearingGroup(fromPt, toPt) {
  const a = Array.isArray(fromPt) ? fromPt : fromPt.ll;
  const b = Array.isArray(toPt) ? toPt : toPt.ll;
  const dLat = Math.abs(b[0] - a[0]);
  const dLng = Math.abs((b[1] - a[1]) * 0.71);
  return dLat >= dLng ? "NS" : "EW";
}

class MinHeap {
  constructor() {
    this.a = [];
  }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    if (!a.length) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      while (true) {
        let s = i;
        const l = (i << 1) + 1;
        const r = l + 1;
        if (l < n && a[l][0] < a[s][0]) s = l;
        if (r < n && a[r][0] < a[s][0]) s = r;
        if (s === i) break;
        [a[i], a[s]] = [a[s], a[i]];
        i = s;
      }
    }
    return top;
  }
  get size() {
    return this.a.length;
  }
}

export function dijkstra(src, dst, costFn, opts = {}) {
  const blocked = opts.blocked || null;
  const removed = opts.removed || null;
  if (src === dst) return { nodes: [src], edges: [], cost: 0 };

  const dist = new Map([[src, 0]]);
  const prevNode = new Map();
  const prevEdge = new Map();
  const heap = new MinHeap();
  heap.push([0, src]);

  while (heap.size > 0) {
    const [d, u] = heap.pop();
    if (d > (dist.get(u) ?? Infinity)) continue;
    if (u === dst) break;
    const arcs = ARCS.get(u);
    if (!arcs) continue;
    for (let i = 0; i < arcs.length; i++) {
      const arc = arcs[i];
      if (blocked && blocked.has(arc.edgeId)) continue;
      if (removed && removed.has(arc.edgeId)) continue;
      const w = costFn(arc, u);
      if (!Number.isFinite(w) || w < 0) continue;
      const nd = d + w;
      if (nd < (dist.get(arc.to) ?? Infinity)) {
        dist.set(arc.to, nd);
        prevNode.set(arc.to, u);
        prevEdge.set(arc.to, arc.edgeId);
        heap.push([nd, arc.to]);
      }
    }
  }

  if (!dist.has(dst)) return null;

  const nodes = [];
  const edges = [];
  let cur = dst;
  while (cur !== src) {
    nodes.push(cur);
    edges.push(prevEdge.get(cur));
    cur = prevNode.get(cur);
  }
  nodes.push(src);
  nodes.reverse();
  edges.reverse();
  return { nodes, edges, cost: dist.get(dst) };
}
