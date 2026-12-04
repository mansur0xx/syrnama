import {
  BUILD_TYPES,
  DEFAULT_TRAFFIC,
  SIM,
  SITES,
  STATIONS,
  TRAFFIC,
  UNITS_MAX,
  UNITS_MIN,
} from "./constants.js";
import { simulateAmbulance } from "./ambulance.js";
import { INCIDENT_EDGES, snap, vcOf } from "./graph.js";
import { ApiError } from "./http.js";

const round1 = (x) => Math.round(x * 10) / 10;
const round2 = (x) => Math.round(x * 100) / 100;

function statusOf(pct) {
  if (pct > SIM.STATUS_OVER) return "over";
  if (pct >= SIM.STATUS_WARN) return "warn";
  return "ok";
}

function resolveUnits(type, units) {
  const bt = BUILD_TYPES[type];
  if (units === undefined || units === null || units === "") {
    return bt.defaultUnits;
  }
  const n = Number(units);
  if (!Number.isFinite(n)) {
    throw new ApiError(
      400,
      "BAD_REQUEST",
      "Поле units должно быть числом",
      "units өрісі сан болуы тиіс",
      { field: "units" }
    );
  }
  return Math.max(UNITS_MIN, Math.min(UNITS_MAX, Math.round(n)));
}

export function simulateBuild({ site, type = "apartment", units, traffic = DEFAULT_TRAFFIC }) {
  const s = SITES.find((x) => x.id === site);
  if (!s) {
    throw new ApiError(404, "NOT_FOUND", `Неизвестный участок: ${site}`, `Белгісіз учаске: ${site}`, { field: "site" });
  }
  const bt = BUILD_TYPES[type];
  if (!bt) {
    throw new ApiError(400, "BAD_REQUEST", `Неизвестный тип застройки: ${type}`, `Белгісіз құрылыс түрі: ${type}`, { field: "type" });
  }
  if (!TRAFFIC[traffic]) {
    throw new ApiError(400, "BAD_REQUEST", `Неизвестный уровень трафика: ${traffic}`, `Белгісіз трафик деңгейі: ${traffic}`, { field: "traffic" });
  }

  const u = resolveUnits(type, units);
  const residents = Math.round(u * bt.residentsPerUnit);
  const children = Math.round(residents * SIM.SCHOOL_AGE_SHARE);
  const addM3 = Math.round(residents * SIM.WATER_M3_PER_PERSON_DAY);
  const trips = Math.round(u * bt.peakTripsPerUnit);

  const node = snap(s.ll);
  const access = INCIDENT_EDGES.get(node.id) || [];
  const k = Math.max(1, access.length);
  const accessSet = new Set(access.map((e) => e.id));

  const extra = new Map();
  const hop1Nodes = new Set();

  for (const e of access) {
    const cap = e.lanes * SIM.LANE_CAPACITY_VPH;
    const added = trips / k / cap;
    extra.set(e.id, (extra.get(e.id) || 0) + added);
    hop1Nodes.add(e.a === node.id ? e.b : e.a);
  }

  const hop1Edges = new Map();
  const hop2Nodes = new Set();
  for (const nid of hop1Nodes) {
    for (const e of INCIDENT_EDGES.get(nid) || []) {
      if (accessSet.has(e.id)) continue;
      hop1Edges.set(e.id, e);
      const other = e.a === nid ? e.b : e.a;
      if (other !== node.id && !hop1Nodes.has(other)) {
        hop2Nodes.add(other);
      }
    }
  }

  for (const e of hop1Edges.values()) {
    const cap = e.lanes * SIM.LANE_CAPACITY_VPH;
    const added = (trips / k / cap) * SIM.BUILD_DECAY_PER_HOP;
    extra.set(e.id, (extra.get(e.id) || 0) + added);
  }

  const hop2Edges = new Map();
  for (const nid of hop2Nodes) {
    for (const e of INCIDENT_EDGES.get(nid) || []) {
      if (accessSet.has(e.id) || hop1Edges.has(e.id)) continue;
      hop2Edges.set(e.id, e);
    }
  }

  for (const e of hop2Edges.values()) {
    const cap = e.lanes * SIM.LANE_CAPACITY_VPH;
    const added = (trips / k / cap) * SIM.BUILD_DECAY_PER_HOP * SIM.BUILD_DECAY_PER_HOP;
    extra.set(e.id, (extra.get(e.id) || 0) + added);
  }

  const roadBeforePct = access.length
    ? Math.round(Math.max(...access.map((e) => vcOf(e, traffic))) * 100)
    : 0;
  const roadAfterPct = access.length
    ? Math.round(Math.max(...access.map((e) => vcOf(e, traffic, extra.get(e.id) || 0))) * 100)
    : 0;
  const roadStatus = statusOf(roadAfterPct);

  const waterBeforePct = Math.round((s.water.useM3 / s.water.capacityM3) * 100);
  const waterAfterPct = Math.round(((s.water.useM3 + addM3) / s.water.capacityM3) * 100);
  const waterStatus = statusOf(waterAfterPct);

  const schoolBeforePct = Math.round((s.school.enrolled / s.school.capacity) * 100);
  const schoolAfterPct = Math.round(((s.school.enrolled + children) / s.school.capacity) * 100);
  const schoolStatus = statusOf(schoolAfterPct);

  // Ambulance from closest station (by normal travel time)
  let bestStation = STATIONS[0].id;
  let beforeSec = Infinity;
  for (const st of STATIONS) {
    const run = simulateAmbulance({ from: st.id, to: s.id, mode: "normal", traffic });
    if (run.timeSec < beforeSec) {
      beforeSec = run.timeSec;
      bestStation = st.id;
    }
  }
  const afterRun = simulateAmbulance({
    from: bestStation,
    to: s.id,
    mode: "normal",
    traffic,
    extraVC: extra,
  });
  const afterSec = afterRun.timeSec;
  const delaySec = round1(Math.max(0, afterSec - beforeSec));
  const ambStatus = statusOf((afterSec / SIM.TARGET_AMBULANCE_SEC) * 100);

  const violations = [];
  if (roadStatus === "over") violations.push("road");
  if (waterStatus === "over") violations.push("water");
  if (schoolStatus === "over") violations.push("school");
  if (ambStatus === "over") violations.push("ambulance");

  const score = round1(
    0.35 * roadAfterPct +
      0.25 * waterAfterPct +
      0.25 * schoolAfterPct +
      0.15 * ((afterSec / SIM.TARGET_AMBULANCE_SEC) * 100) +
      50 * violations.length
  );

  const impactGeom = [...extra.entries()].map(([edgeId, addedVC]) => ({
    edgeId,
    addedVC: round2(addedVC),
  }));

  return {
    site: s.id,
    type,
    units: u,
    traffic,
    residents,
    children,
    peakTripsVph: trips,
    road: {
      beforePct: roadBeforePct,
      afterPct: roadAfterPct,
      status: roadStatus,
      edges: access.map((e) => e.id),
    },
    water: {
      beforePct: waterBeforePct,
      afterPct: waterAfterPct,
      status: waterStatus,
      addM3,
    },
    school: {
      beforePct: schoolBeforePct,
      afterPct: schoolAfterPct,
      status: schoolStatus,
      addPupils: children,
      name: s.school.name,
    },
    ambulance: {
      beforeSec: round1(beforeSec),
      afterSec: round1(afterSec),
      delaySec,
      status: ambStatus,
      fromStation: bestStation,
    },
    score,
    violations,
    impactGeom,
  };
}

export function compareBuild({ type = "apartment", units, traffic = DEFAULT_TRAFFIC, sites } = {}) {
  if (!BUILD_TYPES[type]) {
    throw new ApiError(400, "BAD_REQUEST", `Неизвестный тип застройки: ${type}`, `Белгісіз құрылыс түрі: ${type}`, { field: "type" });
  }
  if (!TRAFFIC[traffic]) {
    throw new ApiError(400, "BAD_REQUEST", `Неизвестный уровень трафика: ${traffic}`, `Белгісіз трафик деңгейі: ${traffic}`, { field: "traffic" });
  }
  const siteIds = Array.isArray(sites) && sites.length > 0 ? sites : SITES.map((s) => s.id);
  const u = resolveUnits(type, units);

  const results = siteIds.map((site) => simulateBuild({ site, type, units: u, traffic }));
  const sorted = [...results].sort((a, b) => {
    const av = a.violations.length > 0 ? 1 : 0;
    const bv = b.violations.length > 0 ? 1 : 0;
    if (av !== bv) return av - bv;
    return a.score - b.score;
  });

  const ranking = sorted.map((r) => r.site);
  return {
    type,
    units: u,
    traffic,
    results,
    ranking,
    best: ranking[0],
  };
}
