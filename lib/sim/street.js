import {
  DEFAULT_TRAFFIC,
  STREET_OPTIONS,
  STREET_TARGET,
  STREET_WEIGHTS,
  TRAFFIC,
} from "./constants.js";
import { simulateAmbulance } from "./ambulance.js";
import {
  EDGE,
  GRAPH,
  dijkstra,
  edgeTimes,
  haversineM,
  mulberry32,
  vcOf,
} from "./graph.js";
import { ApiError } from "./http.js";

const round3 = (x) => Math.round(x * 1000) / 1000;

let cachedTargetEdges = null;
let cachedOdPairs = null;

function getTargetEdges() {
  if (cachedTargetEdges) return cachedTargetEdges;

  const patterns = STREET_TARGET.nameMatch.map((p) => p.toLowerCase());
  const matched = [];
  const inRadius = [];

  for (const e of GRAPH.edges) {
    const mid = e.geom[Math.floor(e.geom.length / 2)];
    const dist = haversineM(mid, STREET_TARGET.fallbackCenter);
    if (dist <= STREET_TARGET.radiusM) {
      inRadius.push(e);
      const ru = (e.name?.ru || "").toLowerCase();
      const kk = (e.name?.kk || "").toLowerCase();
      if (patterns.some((p) => ru.includes(p) || kk.includes(p))) {
        matched.push(e.id);
      }
    }
  }

  if (matched.length > 0) {
    cachedTargetEdges = matched;
  } else {
    console.warn("[street] No edges matched STREET_TARGET.nameMatch in radius, using top 3 baseVC fallback");
    inRadius.sort((a, b) => b.baseVC - a.baseVC || a.id.localeCompare(b.id));
    cachedTargetEdges = inRadius.slice(0, 3).map((e) => e.id);
  }
  return cachedTargetEdges;
}

function getOdPairs() {
  if (cachedOdPairs) return cachedOdPairs;

  const rng = mulberry32(42);
  const nodes = GRAPH.nodes;
  const pairs = [];
  const seen = new Set();
  let attempts = 0;

  while (pairs.length < 30 && attempts < 2000) {
    attempts++;
    const i = Math.floor(rng() * nodes.length);
    const j = Math.floor(rng() * nodes.length);
    if (i === j) continue;
    const u = nodes[i];
    const v = nodes[j];
    const key = `${u.id}->${v.id}`;
    if (seen.has(key)) continue;
    if (haversineM(u.ll, v.ll) <= 1200) continue;
    seen.add(key);
    pairs.push([u.id, v.id]);
  }

  cachedOdPairs = pairs;
  return cachedOdPairs;
}

function normVal(x, worst, best) {
  if (Math.abs(worst - best) < 1e-9) return 1;
  return (worst - x) / (worst - best);
}

export function compareStreet({ traffic = DEFAULT_TRAFFIC } = {}) {
  if (!TRAFFIC[traffic]) {
    throw new ApiError(400, "BAD_REQUEST", `Неизвестный уровень трафика: ${traffic}`, `Белгісіз трафик деңгейі: ${traffic}`, { field: "traffic" });
  }

  const targetEdges = getTargetEdges();
  const pairs = getOdPairs();
  const optionKeys = Object.keys(STREET_OPTIONS);

  const rawResults = {};
  for (const key of optionKeys) {
    const opt = STREET_OPTIONS[key];
    let removed = null;
    let extraVC = null;

    if (opt.closed) {
      removed = new Set(targetEdges);
    } else if (opt.capacityMult !== 1.0) {
      extraVC = new Map();
      for (const eid of targetEdges) {
        const edge = EDGE.get(eid);
        if (!edge) continue;
        const base = vcOf(edge, traffic);
        extraVC.set(eid, base * (1 / opt.capacityMult - 1));
      }
    }

    const costCar = (arc) => {
      const vc = vcOf(arc.edge, traffic, extraVC?.get(arc.edgeId) || 0);
      return edgeTimes(arc.edge, vc).tCar;
    };

    let totalTime = 0;
    for (const [u, v] of pairs) {
      const path = dijkstra(u, v, costCar, { removed });
      totalTime += path ? path.cost : 1800;
    }

    let ambulanceSec = 1800;
    try {
      const amb = simulateAmbulance({
        from: "st1",
        to: "i2",
        mode: "normal",
        traffic,
        extraVC,
        removed,
      });
      ambulanceSec = amb.timeSec;
    } catch {
      ambulanceSec = 1800;
    }

    rawResults[key] = {
      id: key,
      label: opt.label,
      totalTime,
      ambulanceSec,
      safety: opt.safety,
      costMln: opt.costMln,
    };
  }

  const totalKeep = rawResults.keep.totalTime || 1;
  const list = optionKeys.map((key) => {
    const r = rawResults[key];
    return {
      id: r.id,
      label: r.label,
      networkDelayPct: Math.round(((r.totalTime - totalKeep) / totalKeep) * 100) || 0,
      ambulanceSec: r.ambulanceSec,
      safety: r.safety,
      costMln: r.costMln,
      score: 0,
    };
  });

  const delays = list.map((o) => o.networkDelayPct);
  const ambs = list.map((o) => o.ambulanceSec);
  const safeties = list.map((o) => o.safety);
  const costs = list.map((o) => o.costMln);

  const maxDelay = Math.max(...delays);
  const minDelay = Math.min(...delays);
  const maxAmb = Math.max(...ambs);
  const minAmb = Math.min(...ambs);
  const minSafety = Math.min(...safeties);
  const maxSafety = Math.max(...safeties);
  const maxCost = Math.max(...costs);
  const minCost = Math.min(...costs);

  for (const o of list) {
    const nDelay = normVal(o.networkDelayPct, maxDelay, minDelay);
    const nAmb = normVal(o.ambulanceSec, maxAmb, minAmb);
    const nSafety = normVal(o.safety, minSafety, maxSafety);
    const nCost = normVal(o.costMln, maxCost, minCost);
    o.score = round3(
      STREET_WEIGHTS.delay * nDelay +
        STREET_WEIGHTS.ambulance * nAmb +
        STREET_WEIGHTS.safety * nSafety +
        STREET_WEIGHTS.cost * nCost
    );
  }

  let best = list[0].id;
  let bestScore = -Infinity;
  for (const o of list) {
    if (o.score > bestScore) {
      bestScore = o.score;
      best = o.id;
    }
  }

  return {
    traffic,
    targetEdges,
    options: list,
    best,
  };
}
