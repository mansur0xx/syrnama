import {
  DEFAULT_TRAFFIC,
  SIM,
  TRAFFIC,
} from "./constants.js";
import {
  EDGE,
  INCIDENT_EDGES,
  NODE,
  bearingGroup,
  dijkstra,
  edgeTimes,
  hash,
  haversineM,
  resolvePoint,
  vcOf,
} from "./graph.js";
import { ApiError } from "./http.js";

const round1 = (x) => Math.round(x * 10) / 10;

export function formatMmSs(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function buildSignalPhases(offset, group, endT, corridorWindow = null) {
  const C = SIM.SIGNAL_CYCLE_SEC;
  const g = C * SIM.SIGNAL_SPLIT;
  const base = [];
  let cur = 0;

  while (cur < endT - 1e-6) {
    const local = (cur + offset) % C;
    const isGreen = group === "NS" ? local < g : local >= g;
    const rem = group === "NS"
      ? (isGreen ? g - local : C - local)
      : (isGreen ? C - local : g - local);
    const next = Math.min(endT, cur + Math.max(rem, 0.1));
    base.push({ from: round1(cur), to: round1(next), state: isGreen ? "green" : "red" });
    cur = next;
  }

  if (!corridorWindow) {
    return base.filter((p) => p.to > p.from);
  }

  const cFrom = round1(Math.max(0, corridorWindow.from));
  const cTo = round1(Math.min(endT, corridorWindow.to));
  if (cTo <= cFrom) return base.filter((p) => p.to > p.from);

  const merged = [];
  let inserted = false;
  for (const p of base) {
    if (p.to <= cFrom) {
      merged.push(p);
    } else if (p.from >= cTo) {
      if (!inserted) {
        merged.push({ from: cFrom, to: cTo, state: "corridor" });
        inserted = true;
      }
      merged.push(p);
    } else {
      if (p.from < cFrom) {
        merged.push({ from: p.from, to: cFrom, state: p.state });
      }
      if (!inserted) {
        merged.push({ from: cFrom, to: cTo, state: "corridor" });
        inserted = true;
      }
      if (p.to > cTo) {
        merged.push({ from: cTo, to: p.to, state: p.state });
      }
    }
  }
  if (!inserted) {
    merged.push({ from: cFrom, to: cTo, state: "corridor" });
  }
  return merged.filter((p) => p.to > p.from);
}

function walkPath(path, { mode, traffic, S, vcFn, blockedSet, removedSet }) {
  const route = path.nodes;
  const routeEdges = path.edges;
  const routeGeom = [];
  const track = [];
  const events = [];
  const congestedEdges = [];
  const signalMeta = [];

  let t = 0;
  let driveSec = 0;
  let waitSec = 0;
  let stops = 0;
  let intersections = 0;
  let greenIntersections = 0;
  let distanceM = 0;
  let vehiclesStopped = 0;
  let extraDelayVehMin = 0;

  events.push({
    t: 0,
    nodeId: route[0],
    type: "depart",
    text: {
      ru: `Скорая выехала: ${S.label.ru}`,
      kk: `Жедел жәрдем шықты: ${S.label.kk}`,
    },
  });

  if (routeEdges.length === 0) {
    const ll = NODE.get(route[0]).ll;
    routeGeom.push(ll);
    track.push({ t: 0, ll, nodeId: route[0], kind: "arrive" });
    events.push({
      t: 0,
      nodeId: route[0],
      type: "arrive",
      text: {
        ru: "Скорая на месте за 0:00",
        kk: "Жедел жәрдем 0:00 ішінде жетті",
      },
    });
    return {
      mode,
      traffic,
      fromNode: route[0],
      toNode: route[0],
      route,
      routeEdges,
      routeGeom,
      distanceM: 0,
      timeSec: 0,
      driveSec: 0,
      waitSec: 0,
      stops: 0,
      intersections: 0,
      greenIntersections: 0,
      avgSpeedKmh: 0,
      crossImpact: { vehiclesStopped: 0, extraDelayVehMin: 0 },
      track,
      signals: [],
      congestedEdges: [],
      events,
    };
  }

  for (let i = 0; i < routeEdges.length; i++) {
    const u = route[i];
    const v = route[i + 1];
    const edge = EDGE.get(routeEdges[i]);
    const geom = edge.a === u ? edge.geom : [...edge.geom].reverse();
    const vc = vcFn(edge);
    const { t0 } = edgeTimes(edge, vc);

    const effVc = mode === "ai" ? SIM.CORRIDOR_CLEAR * vc : vc;
    const tEdge = (t0 / SIM.AMB_SPEED_FACTOR) * (1 + SIM.BPR_ALPHA * Math.pow(effVc, SIM.BPR_BETA));

    if (effVc > 0.85) {
      congestedEdges.push(edge.id);
    }

    if (i === 0) {
      for (const pt of geom) routeGeom.push(pt);
      track.push({ t: 0, ll: geom[0], nodeId: u, kind: "move" });
    } else {
      for (let k = 1; k < geom.length; k++) routeGeom.push(geom[k]);
    }

    // Interpolate track points along geom
    const segLens = [];
    let totalGeomLen = 0;
    for (let k = 1; k < geom.length; k++) {
      const d = haversineM(geom[k - 1], geom[k]);
      segLens.push(d);
      totalGeomLen += d;
    }

    const tStartEdge = t;
    let cumLen = 0;
    for (let k = 1; k < geom.length; k++) {
      cumLen += segLens[k - 1];
      const frac = totalGeomLen > 0 ? cumLen / totalGeomLen : k / (geom.length - 1);
      const tPt = tStartEdge + tEdge * frac;
      const isLastVert = k === geom.length - 1;
      const isFinalArrival = i === routeEdges.length - 1 && isLastVert;
      track.push({
        t: round1(tPt),
        ll: geom[k],
        nodeId: isLastVert ? v : null,
        kind: isFinalArrival ? "arrive" : "move",
      });
    }

    t += tEdge;
    driveSec += tEdge;
    distanceM += edge.lengthM;

    const nextNode = NODE.get(v);
    if (i < routeEdges.length - 1 && nextNode.signal) {
      intersections++;
      const prevPt = geom.length >= 2 ? geom[geom.length - 2] : NODE.get(u).ll;
      const group = bearingGroup(prevPt, nextNode.ll);
      const offset = hash(nextNode.id) % SIM.SIGNAL_CYCLE_SEC;
      const tArrive = t;

      if (mode === "normal") {
        const C = SIM.SIGNAL_CYCLE_SEC;
        const g = C * SIM.SIGNAL_SPLIT;
        const local = (t + offset) % C;
        const isGreen = group === "NS" ? local < g : local >= g;

        if (isGreen) {
          t += SIM.INTERSECTION_SLOW_SEC;
          driveSec += SIM.INTERSECTION_SLOW_SEC;
          track[track.length - 1].t = round1(t);
        } else {
          const toGreen = group === "NS" ? C - local : g - local;
          const w = toGreen + SIM.QUEUE_SEC_PER_VC * vc;
          track[track.length - 1].kind = "wait";
          events.push({
            t: round1(t),
            nodeId: nextNode.id,
            type: "red_wait",
            text: {
              ru: `Красный свет на ${edge.name.ru}: ожидание ${Math.round(w)} с`,
              kk: `${edge.name.kk} көшесінде қызыл шам: ${Math.round(w)} с күту`,
            },
          });
          t += w;
          waitSec += w;
          stops++;
          track.push({
            t: round1(t),
            ll: nextNode.ll,
            nodeId: nextNode.id,
            kind: "move",
          });
          if (vc > 1) {
            events.push({
              t: round1(t),
              nodeId: nextNode.id,
              type: "queue",
              text: {
                ru: `Очередь машин на ${edge.name.ru}`,
                kk: `${edge.name.kk} көшесінде көлік кезегі`,
              },
            });
          }
        }
        signalMeta.push({ nodeId: nextNode.id, ll: nextNode.ll, group, offset, corridorWindow: null });
      } else {
        // AI mode: green corridor
        greenIntersections++;
        const corridorStart = Math.max(0, tArrive - 8);
        events.push({
          t: round1(corridorStart),
          nodeId: nextNode.id,
          type: "corridor_on",
          text: {
            ru: `Зелёный коридор: светофор на ${edge.name.ru} переключён`,
            kk: `Жасыл дәліз: ${edge.name.kk} көшесіндегі бағдаршам ауыстырылды`,
          },
        });
        t += SIM.INTERSECTION_SLOW_SEC;
        driveSec += SIM.INTERSECTION_SLOW_SEC;
        track[track.length - 1].t = round1(t);

        const inEdgeId = routeEdges[i];
        const outEdgeId = routeEdges[i + 1];
        let qCross = 0;
        for (const incEdge of INCIDENT_EDGES.get(nextNode.id) || []) {
          if (incEdge.id === inEdgeId || incEdge.id === outEdgeId) continue;
          if (blockedSet?.has(incEdge.id) || removedSet?.has(incEdge.id)) continue;
          qCross += vcFn(incEdge) * incEdge.lanes * SIM.LANE_CAPACITY_VPH;
        }
        const stopped = (qCross / 3600) * SIM.CORRIDOR_HOLD_SEC;
        vehiclesStopped += stopped;
        extraDelayVehMin += (stopped * SIM.CORRIDOR_HOLD_SEC * 0.75) / 60;

        signalMeta.push({
          nodeId: nextNode.id,
          ll: nextNode.ll,
          group,
          offset,
          corridorWindow: { from: tArrive - 8, to: tArrive + 4 },
        });
      }
    }
  }

  const timeSec = round1(t);
  if (track.length > 0) {
    track[track.length - 1].t = timeSec;
    track[track.length - 1].kind = "arrive";
  }

  events.push({
    t: timeSec,
    nodeId: route[route.length - 1],
    type: "arrive",
    text: {
      ru: `Скорая на месте за ${formatMmSs(timeSec)}`,
      kk: `Жедел жәрдем ${formatMmSs(timeSec)} ішінде жетті`,
    },
  });

  // Sort events by time (stable)
  events.sort((a, b) => a.t - b.t);

  const endT = round1(timeSec + 10);
  const signals = signalMeta.map((sm) => ({
    nodeId: sm.nodeId,
    ll: sm.ll,
    phases: buildSignalPhases(sm.offset, sm.group, endT, sm.corridorWindow),
  }));

  const avgSpeedKmh = timeSec > 0 ? round1((distanceM / timeSec) * 3.6) : 0;

  return {
    mode,
    traffic,
    fromNode: route[0],
    toNode: route[route.length - 1],
    route,
    routeEdges,
    routeGeom,
    distanceM: Math.round(distanceM),
    timeSec,
    driveSec: round1(driveSec),
    waitSec: round1(waitSec),
    stops,
    intersections,
    greenIntersections,
    avgSpeedKmh,
    crossImpact: {
      vehiclesStopped: Math.round(vehiclesStopped),
      extraDelayVehMin: round1(extraDelayVehMin),
    },
    track,
    signals,
    congestedEdges,
    events,
  };
}

export function validateAmbulanceInput(body, requireMode = false) {
  if (!body || typeof body !== "object") {
    throw new ApiError(400, "BAD_REQUEST", "Некорректный JSON-запрос", "JSON сұрауы қате");
  }
  if (body.from === undefined || body.from === null) {
    throw new ApiError(400, "BAD_REQUEST", "Не указана точка отправления", "Жіберу нүктесі көрсетілмеген", { field: "from" });
  }
  if (body.to === undefined || body.to === null) {
    throw new ApiError(400, "BAD_REQUEST", "Не указана точка вызова", "Шақыру нүктесі көрсетілмеген", { field: "to" });
  }
  if (requireMode) {
    if (body.mode !== "normal" && body.mode !== "ai") {
      throw new ApiError(400, "BAD_REQUEST", "Режим должен быть normal или ai", "Режим normal немесе ai болуы тиіс", { field: "mode" });
    }
  }
  const traffic = body.traffic ?? DEFAULT_TRAFFIC;
  if (!TRAFFIC[traffic]) {
    throw new ApiError(400, "BAD_REQUEST", `Неизвестный уровень трафика: ${traffic}`, `Белгісіз трафик деңгейі: ${traffic}`, { field: "traffic" });
  }
  const blocked = body.blocked ?? [];
  if (!Array.isArray(blocked) || blocked.length > 50) {
    throw new ApiError(400, "BAD_REQUEST", "Поле blocked должно быть массивом до 50 рёбер", "blocked өрісі 50-ге дейінгі жиектер массиві болуы тиіс", { field: "blocked" });
  }
  for (const eid of blocked) {
    if (typeof eid !== "string" || !EDGE.has(eid)) {
      throw new ApiError(400, "BAD_REQUEST", `Неизвестное ребро в blocked: ${eid}`, `blocked ішіндегі белгісіз жиек: ${eid}`, { field: "blocked", value: eid });
    }
  }
  return {
    from: body.from,
    to: body.to,
    mode: body.mode,
    traffic,
    blocked,
  };
}

export function simulateAmbulance({
  from,
  to,
  mode = "normal",
  traffic = DEFAULT_TRAFFIC,
  blocked = [],
  extraVC = null,
  removed = null,
}) {
  const S = resolvePoint(from, "from");
  const D = resolvePoint(to, "to");
  const blockedSet = new Set(blocked);
  const removedSet = removed instanceof Set ? removed : null;

  const vcFn = (edge) => vcOf(edge, traffic, extraVC?.get(edge.id) || 0);

  const costNormal = (arc) => arc.edge.lengthM;
  const costAI = (arc) => {
    const v = vcFn(arc.edge);
    const { t0 } = edgeTimes(arc.edge, v);
    const tEdge = (t0 / SIM.AMB_SPEED_FACTOR) * (1 + SIM.BPR_ALPHA * Math.pow(SIM.CORRIDOR_CLEAR * v, SIM.BPR_BETA));
    const sigSlow = NODE.get(arc.to)?.signal ? SIM.INTERSECTION_SLOW_SEC : 0;
    return tEdge + sigSlow;
  };

  const pathN = dijkstra(S.nodeId, D.nodeId, costNormal, { blocked: blockedSet, removed: removedSet });
  if (!pathN) {
    throw new ApiError(
      422,
      "NO_ROUTE",
      "Между точками нет маршрута (все дороги перекрыты)",
      "Нүктелер арасында бағыт жоқ (барлық жолдар жабылған)"
    );
  }

  if (mode === "normal") {
    return walkPath(pathN, { mode: "normal", traffic, S, vcFn, blockedSet, removedSet });
  }

  const pathA = dijkstra(S.nodeId, D.nodeId, costAI, { blocked: blockedSet, removed: removedSet });
  const runN = walkPath(pathN, { mode: "ai", traffic, S, vcFn, blockedSet, removedSet });
  if (!pathA) return runN;
  const runA = walkPath(pathA, { mode: "ai", traffic, S, vcFn, blockedSet, removedSet });
  return runA.timeSec <= runN.timeSec ? runA : runN;
}

const compareCache = new Map();

export function compareAmbulance({ from, to, traffic = DEFAULT_TRAFFIC, blocked = [], extraVC = null, removed = null }) {
  const useCache = !extraVC && !removed;
  const cacheKey = useCache ? JSON.stringify({ from, to, traffic, blocked }) : null;
  if (useCache && compareCache.has(cacheKey)) {
    return compareCache.get(cacheKey);
  }

  const normal = simulateAmbulance({ from, to, mode: "normal", traffic, blocked, extraVC, removed });
  const ai = simulateAmbulance({ from, to, mode: "ai", traffic, blocked, extraVC, removed });

  const timeSavedSec = round1(Math.max(0, normal.timeSec - ai.timeSec));
  const timeSavedPct = normal.timeSec > 0 ? Math.round((timeSavedSec / normal.timeSec) * 100) : 0;
  const stopsAvoided = Math.max(0, normal.stops - ai.stops);
  const waitSavedSec = round1(Math.max(0, normal.waitSec - ai.waitSec));
  const sameRoute = normal.routeEdges.join(",") === ai.routeEdges.join(",");

  const res = {
    input: { from, to, traffic, blocked },
    normal,
    ai,
    diff: {
      timeSavedSec,
      timeSavedPct,
      stopsAvoided,
      waitSavedSec,
      sameRoute,
      withinTarget: {
        normal: normal.timeSec <= SIM.TARGET_AMBULANCE_SEC,
        ai: ai.timeSec <= SIM.TARGET_AMBULANCE_SEC,
      },
    },
  };

  if (useCache) {
    if (compareCache.size >= 200) {
      const firstKey = compareCache.keys().next().value;
      compareCache.delete(firstKey);
    }
    compareCache.set(cacheKey, res);
  }
  return res;
}
