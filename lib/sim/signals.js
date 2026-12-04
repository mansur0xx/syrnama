import { DEFAULT_TRAFFIC, SIM, TRAFFIC } from "./constants.js";
import { EDGE, GRAPH, INCIDENT_EDGES, NODE, dijkstra, haversineM, vcOf } from "./graph.js";
import { ApiError } from "./http.js";

const round1 = (x) => Math.round(x * 10) / 10;
const round2 = (x) => Math.round(x * 100) / 100;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

let cachedCorridor = null;

function getMainCorridor() {
  if (cachedCorridor) return cachedCorridor;

  let primarySignals = GRAPH.nodes.filter((n) => {
    if (!n.signal) return false;
    const inc = INCIDENT_EDGES.get(n.id) || [];
    return inc.some((e) => e.cls === "primary");
  });
  if (primarySignals.length < 2) {
    primarySignals = GRAPH.nodes.filter((n) => n.signal);
  }

  let bestPair = [primarySignals[0], primarySignals[primarySignals.length - 1]];
  let maxDist = -1;
  for (let i = 0; i < primarySignals.length; i++) {
    for (let j = i + 1; j < primarySignals.length; j++) {
      const d = haversineM(primarySignals[i].ll, primarySignals[j].ll);
      if (d > maxDist) {
        maxDist = d;
        bestPair = [primarySignals[i], primarySignals[j]];
      }
    }
  }

  const costFn = (arc) => arc.edge.lengthM * (arc.edge.cls === "primary" ? 1 : 3);
  const path = dijkstra(bestPair[0].id, bestPair[1].id, costFn);
  if (!path) {
    cachedCorridor = { corridorEdges: [], corridorNodes: [], signalItems: [] };
    return cachedCorridor;
  }

  const signalItems = [];
  for (let i = 1; i < path.nodes.length - 1; i++) {
    const nid = path.nodes[i];
    if (NODE.get(nid)?.signal) {
      signalItems.push({
        nodeId: nid,
        inEdgeId: path.edges[i - 1],
        outEdgeId: path.edges[i],
      });
      if (signalItems.length >= 10) break;
    }
  }

  cachedCorridor = {
    corridorEdges: path.edges,
    corridorNodes: signalItems.map((s) => s.nodeId),
    signalItems,
  };
  return cachedCorridor;
}

function websterApproach(q, s, C, lambda) {
  const cap = Math.max(1, lambda * s);
  const x = Math.min(1.3, q / cap);
  const d1 = (0.5 * C * Math.pow(1 - lambda, 2)) / Math.max(0.05, 1 - Math.min(x, 1) * lambda);
  const d2 = x > 1 ? 600 * (x - 1) : 0;
  const stops = (0.9 * (1 - lambda)) / Math.max(0.05, 1 - Math.min(x, 0.95) * lambda);
  return { x, d: d1 + d2, stops };
}

export function optimizeSignals({ corridor = "main", traffic = DEFAULT_TRAFFIC } = {}) {
  if (corridor !== "main") {
    throw new ApiError(404, "NOT_FOUND", `Неизвестный коридор: ${corridor}`, `Белгісіз дәліз: ${corridor}`, { field: "corridor" });
  }
  if (!TRAFFIC[traffic]) {
    throw new ApiError(400, "BAD_REQUEST", `Неизвестный уровень трафика: ${traffic}`, `Белгісіз трафик деңгейі: ${traffic}`, { field: "traffic" });
  }

  const { corridorEdges, corridorNodes, signalItems } = getMainCorridor();
  const L = SIM.LOST_TIME_SEC;

  const intersections = signalItems.map((item) => {
    const inEdge = EDGE.get(item.inEdgeId);
    const qMain = vcOf(inEdge, traffic) * inEdge.lanes * SIM.LANE_CAPACITY_VPH;
    const sMain = SIM.SAT_FLOW_VPH * inEdge.lanes;

    let qCross = 0;
    let crossLanes = 1;
    for (const e of INCIDENT_EDGES.get(item.nodeId) || []) {
      if (e.id === item.inEdgeId || e.id === item.outEdgeId) continue;
      const q = vcOf(e, traffic) * e.lanes * SIM.LANE_CAPACITY_VPH;
      if (q > qCross) {
        qCross = q;
        crossLanes = e.lanes;
      }
    }
    if (qCross <= 0) {
      qCross = qMain * 0.35;
      crossLanes = 1;
    }
    const sCross = SIM.SAT_FLOW_VPH * crossLanes;
    return { qMain, sMain, qCross, sCross, yMain: qMain / sMain, yCross: qCross / sCross };
  });

  function evalPlan(id, label, mode) {
    let sumQMain = 0;
    let sumQCross = 0;
    let sumDMain = 0;
    let sumDCross = 0;
    let sumStops = 0;
    let maxSat = 0;
    let sumC = 0;

    for (const it of intersections) {
      let C = SIM.SIGNAL_CYCLE_SEC;
      let lMain = ((C - L) * 0.5) / C;
      let lCross = ((C - L) * 0.5) / C;

      if (mode === "webster" || mode === "wave") {
        const Y = Math.min(0.95, it.yMain + it.yCross);
        C = clamp(Math.round((1.5 * L + 5) / Math.max(0.05, 1 - Y)), 40, 120);
        const effG = C - L;
        const ySum = Math.max(0.01, it.yMain + it.yCross);
        const fracMain = clamp(it.yMain / ySum, 0.25, 0.78);
        lMain = (effG * fracMain) / C;
        lCross = (effG * (1 - fracMain)) / C;
      }

      const m = websterApproach(it.qMain, it.sMain, C, lMain);
      const c = websterApproach(it.qCross, it.sCross, C, lCross);
      const dMain = mode === "wave" ? m.d * 0.65 : m.d;
      const sMainStops = mode === "wave" ? m.stops * 0.65 : m.stops;

      sumQMain += it.qMain;
      sumQCross += it.qCross;
      sumDMain += dMain * it.qMain;
      sumDCross += c.d * it.qCross;
      sumStops += (sMainStops * it.qMain + c.stops * it.qCross) / Math.max(1, it.qMain + it.qCross);
      maxSat = Math.max(maxSat, m.x, c.x);
      sumC += C;
    }

    const n = Math.max(1, intersections.length);
    const totalQ = Math.max(1, sumQMain + sumQCross);
    const mainDelaySec = round1(sumDMain / Math.max(1, sumQMain));
    const crossDelaySec = round1(sumDCross / Math.max(1, sumQCross));
    const avgDelaySec = round1((sumDMain + sumDCross) / totalQ);
    const stopsPerVeh = round2(sumStops / n);
    const maxSaturation = round2(maxSat);
    const violations = maxSaturation > 1 ? ["oversaturated"] : [];

    return {
      id,
      label,
      cycleSec: Math.round(sumC / n),
      avgDelaySec,
      mainDelaySec,
      crossDelaySec,
      stopsPerVeh,
      maxSaturation,
      violations,
    };
  }

  const plans = [
    evalPlan("A", { ru: "Как сейчас: 60 с, 50/50", kk: "Қазіргідей: 60 с, 50/50" }, "fixed"),
    evalPlan("B", { ru: "Адаптивный цикл (Вебстер)", kk: "Бейімделген цикл (Вебстер)" }, "webster"),
    evalPlan("C", { ru: "Адаптивный + зелёная волна", kk: "Бейімделген + жасыл толқын" }, "wave"),
  ];

  const valid = plans.filter((p) => p.violations.length === 0);
  const pool = valid.length > 0 ? valid : plans;
  const best = [...pool].sort((a, b) => a.avgDelaySec - b.avgDelaySec)[0].id;

  return {
    traffic,
    corridorEdges,
    corridorNodes,
    plans,
    best,
  };
}
