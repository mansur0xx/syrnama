import fs from "node:fs";
import path from "node:path";

const CITY_CENTER = [44.8488, 65.5030];
const GRAPH_BBOX = { south: 44.828, west: 65.462, north: 44.886, east: 65.548 };

const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const QUERY = `[out:json][timeout:60];
(
  way["highway"~"^(trunk|primary|secondary|tertiary|primary_link|secondary_link|tertiary_link|residential|unclassified)$"](${GRAPH_BBOX.south},${GRAPH_BBOX.west},${GRAPH_BBOX.north},${GRAPH_BBOX.east});
);
(._;>;);
out body;
node["highway"="traffic_signals"](${GRAPH_BBOX.south},${GRAPH_BBOX.west},${GRAPH_BBOX.north},${GRAPH_BBOX.east});
out body;`;

function hash(s) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function haversineM(a, b) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const q = s1 * s1 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(q)));
}

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

function round2(x) {
  return Math.round(x * 100) / 100;
}

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function normalizeClass(hw) {
  if (hw === "trunk" || hw === "primary" || hw === "primary_link" || hw === "trunk_link") return "primary";
  if (hw === "secondary" || hw === "secondary_link") return "secondary";
  if (hw === "tertiary" || hw === "tertiary_link" || hw === "unclassified") return "tertiary";
  if (hw === "residential") return "residential";
  return null;
}

async function fetchOsmRaw(rawPath) {
  if (fs.existsSync(rawPath) && !process.argv.includes("--fetch")) {
    console.log("Using cached", rawPath);
    return JSON.parse(fs.readFileSync(rawPath, "utf8"));
  }
  let lastErr = null;
  for (const url of OVERPASS_URLS) {
    try {
      console.log("Fetching Overpass:", url);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json",
          "User-Agent": "SyrnamaHackathon/1.0 (Kyzylorda Smart City)",
        },
        body: "data=" + encodeURIComponent(QUERY),
        signal: AbortSignal.timeout(65_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.elements || !data.elements.length) throw new Error("Empty elements");
      fs.mkdirSync(path.dirname(rawPath), { recursive: true });
      fs.writeFileSync(rawPath, JSON.stringify(data));
      console.log("Saved raw OSM:", data.elements.length, "elements");
      return data;
    } catch (e) {
      console.warn("Overpass failed:", url, e.message);
      lastErr = e;
    }
  }
  throw lastErr || new Error("All Overpass endpoints failed");
}

function buildFromElements(elements, includeResidential) {
  const osmNodes = new Map();
  const signalCoords = [];
  const signalOsmIds = new Set();
  const ways = [];

  for (const el of elements) {
    if (el.type === "node") {
      osmNodes.set(el.id, [round6(el.lat), round6(el.lon)]);
      if (el.tags && el.tags.highway === "traffic_signals") {
        signalCoords.push([round6(el.lat), round6(el.lon)]);
        signalOsmIds.add(el.id);
      }
    } else if (el.type === "way" && el.nodes && el.nodes.length >= 2) {
      const cls = normalizeClass(el.tags?.highway);
      if (!cls) continue;
      if (!includeResidential && cls === "residential") continue;
      ways.push({ id: el.id, cls, tags: el.tags || {}, nodes: el.nodes });
    }
  }

  // Count node appearances across ways
  const nodeWayCount = new Map();
  for (const w of ways) {
    const seenInWay = new Set();
    for (const nid of w.nodes) {
      if (!seenInWay.has(nid)) {
        seenInWay.add(nid);
        nodeWayCount.set(nid, (nodeWayCount.get(nid) || 0) + 1);
      }
    }
  }

  // Determine junction nodes
  const isJunction = (nid, idx, len) =>
    idx === 0 || idx === len - 1 || (nodeWayCount.get(nid) || 0) >= 2 || signalOsmIds.has(nid);

  // Split ways into raw edges
  let rawEdges = [];
  for (const w of ways) {
    const tags = w.tags;
    let oneway = false;
    let reverse = false;
    if (tags.oneway === "yes" || tags.oneway === "true" || tags.oneway === "1" || tags.junction === "roundabout") {
      oneway = true;
    } else if (tags.oneway === "-1") {
      oneway = true;
      reverse = true;
    }

    const defaultLanes = { primary: 2, secondary: 2, tertiary: 1, residential: 1 }[w.cls];
    const parsedLanes = parseInt(tags.lanes, 10);
    const lanes = Number.isFinite(parsedLanes) && parsedLanes > 0
      ? (oneway ? parsedLanes : Math.max(1, Math.round(parsedLanes / 2)))
      : defaultLanes;

    const defaultSpeed = { primary: 60, secondary: 60, tertiary: 50, residential: 40 }[w.cls];
    const parsedSpeed = parseInt(tags.maxspeed, 10);
    const speedKmh = Number.isFinite(parsedSpeed) && parsedSpeed >= 20 && parsedSpeed <= 110 ? parsedSpeed : defaultSpeed;

    const ruName = tags["name:ru"] || tags.name || "без названия";
    const kkName = tags["name:kk"] || tags.name || "атаусыз";

    let segStart = 0;
    for (let i = 1; i < w.nodes.length; i++) {
      if (isJunction(w.nodes[i], i, w.nodes.length)) {
        const sliceIds = w.nodes.slice(segStart, i + 1);
        const geom = sliceIds.map((nid) => osmNodes.get(nid)).filter(Boolean);
        if (geom.length >= 2) {
          let aOsm = sliceIds[0];
          let bOsm = sliceIds[sliceIds.length - 1];
          let edgeGeom = geom;
          if (reverse) {
            [aOsm, bOsm] = [bOsm, aOsm];
            edgeGeom = [...geom].reverse();
          }
          let lengthM = 0;
          for (let k = 1; k < edgeGeom.length; k++) {
            lengthM += haversineM(edgeGeom[k - 1], edgeGeom[k]);
          }
          rawEdges.push({
            wayId: w.id,
            segIdx: segStart,
            aOsm,
            bOsm,
            cls: w.cls,
            lanes,
            speedKmh,
            oneway,
            name: { ru: ruName, kk: kkName },
            lengthM: Math.round(lengthM),
            geom: edgeGeom,
          });
        }
        segStart = i;
      }
    }
  }

  // Merge edges shorter than 5m via Union-Find
  const parent = new Map();
  const find = (x) => {
    while (parent.has(x) && parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    if (ra < rb) parent.set(rb, ra);
    else parent.set(ra, rb);
  };

  for (const e of rawEdges) {
    if (!parent.has(e.aOsm)) parent.set(e.aOsm, e.aOsm);
    if (!parent.has(e.bOsm)) parent.set(e.bOsm, e.bOsm);
    if (e.lengthM < 5) {
      union(e.aOsm, e.bOsm);
    }
  }

  rawEdges = rawEdges
    .map((e) => {
      const aOsm = find(e.aOsm);
      const bOsm = find(e.bOsm);
      const aCoord = osmNodes.get(aOsm);
      const bCoord = osmNodes.get(bOsm);
      const geom = [...e.geom];
      if (aCoord) geom[0] = aCoord;
      if (bCoord) geom[geom.length - 1] = bCoord;
      let lengthM = 0;
      for (let k = 1; k < geom.length; k++) lengthM += haversineM(geom[k - 1], geom[k]);
      return { ...e, aOsm, bOsm, lengthM: Math.max(5, Math.round(lengthM)), geom };
    })
    .filter((e) => e.aOsm !== e.bOsm);

  // Deduplicate parallel identical edges (keep higher class or shorter)
  const clsRank = { primary: 4, secondary: 3, tertiary: 2, residential: 1 };
  const edgeMap = new Map();
  for (const e of rawEdges) {
    const key = e.oneway ? `${e.aOsm}->${e.bOsm}` : (e.aOsm < e.bOsm ? `${e.aOsm}-${e.bOsm}` : `${e.bOsm}-${e.aOsm}`);
    const prev = edgeMap.get(key);
    if (!prev || clsRank[e.cls] > clsRank[prev.cls] || (clsRank[e.cls] === clsRank[prev.cls] && e.lengthM < prev.lengthM)) {
      edgeMap.set(key, e);
    }
  }
  rawEdges = Array.from(edgeMap.values());

  // Largest connected component (undirected)
  const adj = new Map();
  for (const e of rawEdges) {
    if (!adj.has(e.aOsm)) adj.set(e.aOsm, []);
    if (!adj.has(e.bOsm)) adj.set(e.bOsm, []);
    adj.get(e.aOsm).push(e.bOsm);
    adj.get(e.bOsm).push(e.aOsm);
  }
  const visited = new Set();
  let bestComp = new Set();
  for (const start of adj.keys()) {
    if (visited.has(start)) continue;
    const comp = new Set();
    const q = [start];
    visited.add(start);
    while (q.length) {
      const u = q.pop();
      comp.add(u);
      for (const v of adj.get(u) || []) {
        if (!visited.has(v)) {
          visited.add(v);
          q.push(v);
        }
      }
    }
    if (comp.size > bestComp.size) bestComp = comp;
  }

  rawEdges = rawEdges.filter((e) => bestComp.has(e.aOsm) && bestComp.has(e.bOsm));
  const usedOsmNodes = Array.from(bestComp).sort((a, b) => a - b);

  // If still > 450 nodes, contract non-signal degree-2 nodes on same class & name
  if (usedOsmNodes.length > 450) {
    const inc = new Map();
    for (const e of rawEdges) {
      if (!inc.has(e.aOsm)) inc.set(e.aOsm, []);
      if (!inc.has(e.bOsm)) inc.set(e.bOsm, []);
      inc.get(e.aOsm).push(e);
      inc.get(e.bOsm).push(e);
    }
    const removedEdges = new Set();
    const addedEdges = [];
    const contracted = new Set();
    for (const nid of usedOsmNodes) {
      const list = (inc.get(nid) || []).filter((e) => !removedEdges.has(e));
      if (list.length !== 2) continue;
      if (signalOsmIds.has(nid)) continue;
      const [e1, e2] = list;
      if (e1 === e2) continue;
      if (e1.cls !== e2.cls || e1.oneway !== e2.oneway) continue;
      // Align orientation so e1 ends at nid and e2 starts at nid
      let g1 = e1.geom;
      let u = e1.aOsm;
      if (e1.bOsm !== nid) {
        if (e1.oneway) continue;
        g1 = [...e1.geom].reverse();
        u = e1.bOsm;
      }
      let g2 = e2.geom;
      let v = e2.bOsm;
      if (e2.aOsm !== nid) {
        if (e2.oneway) continue;
        g2 = [...e2.geom].reverse();
        v = e2.aOsm;
      }
      if (u === v || contracted.has(u) || contracted.has(v)) continue;
      const mergedGeom = [...g1, ...g2.slice(1)];
      const merged = {
        ...e1,
        aOsm: u,
        bOsm: v,
        lengthM: e1.lengthM + e2.lengthM,
        geom: mergedGeom,
      };
      removedEdges.add(e1);
      removedEdges.add(e2);
      contracted.add(nid);
      addedEdges.push(merged);
      inc.get(u)?.push(merged);
      inc.get(v)?.push(merged);
    }
    rawEdges = rawEdges.filter((e) => !removedEdges.has(e)).concat(addedEdges);
  }

  // Recompute used nodes
  const finalNodeSet = new Set();
  for (const e of rawEdges) {
    finalNodeSet.add(e.aOsm);
    finalNodeSet.add(e.bOsm);
  }
  const sortedOsmNodes = Array.from(finalNodeSet).sort((a, b) => a - b);
  const osmToId = new Map();
  sortedOsmNodes.forEach((oid, idx) => osmToId.set(oid, `n${idx}`));

  // Sort edges deterministically
  rawEdges.sort((x, y) => (x.aOsm - y.aOsm) || (x.bOsm - y.bOsm) || (x.wayId - y.wayId));

  // Build final edges & degree stats
  const degMap = new Map();
  const majorIncMap = new Map();
  const baseByCls = { primary: 0.62, secondary: 0.52, tertiary: 0.40, residential: 0.22 };

  const edges = rawEdges.map((e, idx) => {
    const id = `e${idx}`;
    const a = osmToId.get(e.aOsm);
    const b = osmToId.get(e.bOsm);
    degMap.set(a, (degMap.get(a) || 0) + 1);
    degMap.set(b, (degMap.get(b) || 0) + 1);
    if (e.cls === "primary" || e.cls === "secondary") {
      majorIncMap.set(a, (majorIncMap.get(a) || 0) + 1);
      majorIncMap.set(b, (majorIncMap.get(b) || 0) + 1);
    }
    const mid = e.geom[Math.floor(e.geom.length / 2)];
    const dCenter = haversineM(mid, CITY_CENTER);
    const centerBoost = 0.15 * Math.max(0, 1 - dCenter / 2500);
    const noise = ((hash(id) % 1000) / 1000 - 0.5) * 0.10;
    const baseVC = clamp(round2(baseByCls[e.cls] + centerBoost + noise), 0.15, 0.95);

    // Simplify intermediate geom points if too dense (> 12 points)
    let geom = e.geom.map(([la, ln]) => [round6(la), round6(ln)]);
    if (geom.length > 12) {
      const step = Math.ceil((geom.length - 1) / 10);
      const simp = [geom[0]];
      for (let k = step; k < geom.length - 1; k += step) simp.push(geom[k]);
      simp.push(geom[geom.length - 1]);
      geom = simp;
    }

    return {
      id,
      a,
      b,
      name: e.name,
      cls: e.cls,
      lengthM: e.lengthM,
      lanes: e.lanes,
      speedKmh: e.speedKmh,
      baseVC,
      oneway: e.oneway,
      geom,
    };
  });

  const nodes = sortedOsmNodes.map((oid, idx) => {
    const id = `n${idx}`;
    const ll = osmNodes.get(oid);
    const deg = degMap.get(id) || 0;
    const majorInc = majorIncMap.get(id) || 0;
    let hasOsmSignal = signalOsmIds.has(oid);
    if (!hasOsmSignal) {
      for (const sc of signalCoords) {
        if (Math.abs(sc[0] - ll[0]) < 0.0004 && Math.abs(sc[1] - ll[1]) < 0.0005 && haversineM(sc, ll) <= 25) {
          hasOsmSignal = true;
          break;
        }
      }
    }
    const signal = hasOsmSignal || (deg >= 3 && majorInc >= 2);
    return { id, ll: [round6(ll[0]), round6(ll[1])], signal, deg };
  });

  return { nodes, edges };
}

async function main() {
  const root = process.cwd();
  const rawPath = path.join(root, "scripts", "osm-raw.json");
  const outPath = path.join(root, "lib", "sim", "data", "graph.json");

  const data = await fetchOsmRaw(rawPath);
  let { nodes, edges } = buildFromElements(data.elements, true);
  console.log(`With residential: ${nodes.length} nodes, ${edges.length} edges`);

  if (nodes.length > 450) {
    console.log("Too many nodes (>450), rebuilding without residential...");
    ({ nodes, edges } = buildFromElements(data.elements, false));
    console.log(`Without residential: ${nodes.length} nodes, ${edges.length} edges`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const graph = {
    version: `osm-${today}`,
    bbox: GRAPH_BBOX,
    nodes,
    edges,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const json = JSON.stringify(graph);
  fs.writeFileSync(outPath, json);

  const signals = nodes.filter((n) => n.signal).length;
  const totalKm = (edges.reduce((s, e) => s + e.lengthM, 0) / 1000).toFixed(1);
  console.log(`Written ${outPath}`);
  console.log(`Nodes: ${nodes.length}, Edges: ${edges.length}, Signals: ${signals}, Total length: ${totalKm} km, Size: ${(json.length / 1024).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error("Failed to build OSM graph:", err);
  process.exit(1);
});
