"use client";
// Public part (/city): real dark 3D map of Kyzylorda. Click anywhere = ambulance call.
// Uses the connected OpenStreetMap graph from /api/city/graph + real hospitals,
// and races two ambulances simultaneously: normal signals (slower, red waits) vs AI green corridor (faster).
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { maplibregl } from "@/lib/twin/map";
import { useDarkMap } from "@/lib/twin/useDarkMap";
import { TRAFFIC, mmss } from "@/lib/twin/sim";
import { HOSPITALS, STATIONS } from "@/lib/sim/constants";
import { useLang } from "@/lib/lang";

const SPEEDUP = 12;
const EMPTY = { type: "FeatureCollection", features: [] };
const line = (coords, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "LineString", coordinates: coords } });
const pt = (p, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: p } });
const hsh = (n) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 13; return x >>> 0; };

const R_EARTH = 6371000;
const RAD = Math.PI / 180;
function distM(a, b) {
  const x = (b[0] - a[0]) * RAD * Math.cos(((a[1] + b[1]) / 2) * RAD);
  const y = (b[1] - a[1]) * RAD;
  return Math.sqrt(x * x + y * y) * R_EARTH;
}

// Convert /api/city/graph JSON ({ nodes: [{id, ll:[lat,lng], signal}], edges: [{a,b,geom,lengthM,speedKmh,baseVC,oneway,cls}] })
// into fast indexed graph with [lng, lat] coords for MapLibre.
function parseBackendGraph(raw) {
  const idToIdx = new Map();
  const nodes = raw.nodes.map((n, i) => {
    idToIdx.set(n.id, i);
    return { id: n.id, p: [n.ll[1], n.ll[0]], signal: Boolean(n.signal), deg: n.deg || 0 };
  });
  const adj = nodes.map(() => []);
  for (const e of raw.edges) {
    const a = idToIdx.get(e.a);
    const b = idToIdx.get(e.b);
    if (a === undefined || b === undefined || a === b) continue;
    const geom = (e.geom || []).map(([lat, lng]) => [lng, lat]);
    const geomFwd = geom.length >= 2 ? geom : [nodes[a].p, nodes[b].p];
    const geomRev = [...geomFwd].reverse();
    const len = Math.max(10, e.lengthM || distM(nodes[a].p, nodes[b].p));
    const speed = e.speedKmh || 50;
    const baseVC = e.baseVC || 0.5;
    adj[a].push({ to: b, len, speed, baseVC, cls: e.cls || "secondary", geom: geomFwd });
    if (!e.oneway) {
      adj[b].push({ to: a, len, speed, baseVC, cls: e.cls || "secondary", geom: geomRev });
    }
  }
  return { nodes, adj };
}

function nearestGraphNode(g, lngLat) {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < g.nodes.length; i++) {
    if (g.adj[i].length === 0) continue;
    const d = distM(g.nodes[i].p, lngLat);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

function edgeSec(e, mult, ai) {
  const v = (e.speed * (ai ? 1.25 : 0.92)) / 3.6;
  const vc = Math.min(1.5, e.baseVC * mult) * (ai ? 0.45 : 1.0);
  return (e.len / v) * (1 + 0.15 * Math.pow(vc, 4));
}

function dijkstraFrom(g, src, mult) {
  const N = g.nodes.length;
  const d = new Float64Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const prevEdge = new Array(N).fill(null);
  const done = new Uint8Array(N);
  const heap = [];
  const push = (k, v) => {
    heap.push([k, v]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  d[src] = 0;
  push(0, src);
  while (heap.length) {
    const [du, u] = pop();
    if (done[u]) continue;
    done[u] = 1;
    for (const e of g.adj[u]) {
      const c = du + edgeSec(e, mult, true);
      if (c < d[e.to]) {
        d[e.to] = c;
        prev[e.to] = u;
        prevEdge[e.to] = e;
        push(c, e.to);
      }
    }
  }
  return { d, prev, prevEdge };
}

function planHospitalRace(g, callNode, hospitals, mult) {
  if (!hospitals.length) return null;
  // Find nearest hospital from which an ambulance drives TO the call point
  let best = null;
  let bestRun = null;
  for (const h of hospitals) {
    const res = dijkstraFrom(g, h.node, mult);
    if (isFinite(res.d[callNode]) && (!bestRun || res.d[callNode] < bestRun.d[callNode])) {
      best = h;
      bestRun = res;
    }
  }
  if (!best || !bestRun) return null;

  // Reconstruct path from hospital -> callNode
  const pathNodes = [];
  const pathEdges = [];
  let cur = callNode;
  while (cur !== -1) {
    pathNodes.push(cur);
    if (bestRun.prevEdge[cur]) pathEdges.push(bestRun.prevEdge[cur]);
    cur = bestRun.prev[cur];
  }
  pathNodes.reverse();
  pathEdges.reverse();

  // Build full smooth polyline
  const coords = [];
  for (let i = 0; i < pathEdges.length; i++) {
    const geom = pathEdges[i].geom;
    for (let k = i === 0 ? 0 : 1; k < geom.length; k++) {
      coords.push(geom[k]);
    }
  }
  if (!coords.length) coords.push(g.nodes[callNode].p, g.nodes[callNode].p);

  const buildSchedule = (ai) => {
    const seg = [];
    let t = 0;
    let stops = 0;
    let wait = 0;
    let len = 0;
    const nodeArriveT = new Map();

    for (let i = 0; i < pathEdges.length; i++) {
      const e = pathEdges[i];
      const dtEdge = edgeSec(e, mult, ai);
      len += e.len;
      const geom = e.geom;
      let geomLen = 0;
      const subLens = [];
      for (let k = 1; k < geom.length; k++) {
        const dl = Math.max(0.5, distM(geom[k - 1], geom[k]));
        subLens.push(dl);
        geomLen += dl;
      }
      for (let k = 1; k < geom.length; k++) {
        const dt = dtEdge * (subLens[k - 1] / (geomLen || 1));
        seg.push({ t0: t, t1: t + dt, a: geom[k - 1], b: geom[k], wait: false });
        t += dt;
      }

      const nextNodeIdx = pathNodes[i + 1];
      nodeArriveT.set(nextNodeIdx, t);

      if (i < pathEdges.length - 1 && g.nodes[nextNodeIdx].signal) {
        if (ai) {
          t += 1.5; // slight intersection slow on green corridor
        } else {
          const h = hsh(nextNodeIdx);
          // Normal ambulance hits red light on ~65% of signalized intersections
          if (h % 10 < 7) {
            const w = 14 + (h % 24);
            const ptNode = g.nodes[nextNodeIdx].p;
            seg.push({ t0: t, t1: t + w, a: ptNode, b: ptNode, wait: true });
            t += w;
            stops++;
            wait += w;
          } else {
            t += 2;
          }
        }
      }
    }
    return { seg, T: t, stops, wait, len, nodeArriveT };
  };

  const N = buildSchedule(false);
  const AI = buildSchedule(true);
  const sigNodes = pathNodes.slice(1, -1).filter((idx) => g.nodes[idx].signal);

  return {
    hospital: best,
    callNode,
    path: pathNodes,
    coords,
    N,
    AI,
    signals: sigNodes.map((idx) => ({
      i: idx,
      p: g.nodes[idx].p,
      tAI: AI.nodeArriveT.get(idx) ?? 0,
    })),
    crossCars: Math.round(Math.max(4, sigNodes.length * 4.2 * mult)),
  };
}

function posAt(S, t) {
  for (const s of S.seg) {
    if (t <= s.t1) {
      const k = s.wait ? 0 : (t - s.t0) / ((s.t1 - s.t0) || 1);
      return { p: [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k], wait: !!s.wait, end: false };
    }
  }
  const l = S.seg[S.seg.length - 1];
  return { p: l ? l.b : [65.503, 44.8488], wait: false, end: true };
}

function doneLine(S, t) {
  const pts = [];
  for (const s of S.seg) {
    if (s.wait) continue;
    if (!pts.length) pts.push(s.a);
    if (t >= s.t1) pts.push(s.b);
    else {
      const k = Math.max(0, (t - s.t0) / ((s.t1 - s.t0) || 1));
      pts.push([s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k]);
      break;
    }
  }
  return pts;
}

function addLayers(map) {
  const src = (id) => { if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: EMPTY }); };
  ["syr-n", "syr-ai", "syr-done", "syr-sig", "syr-cars"].forEach(src);
  map.addLayer({ id: "syr-cars", type: "circle", source: "syr-cars", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 1.8, 17, 4.2], "circle-color": ["get", "c"], "circle-opacity": 0.9 } });
  map.addLayer({ id: "syr-n", type: "line", source: "syr-n", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#8E8E87", "line-width": 3, "line-dasharray": [0.6, 2] } });
  map.addLayer({ id: "syr-ai-glow", type: "line", source: "syr-ai", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#22C55E", "line-width": 16, "line-opacity": 0.2, "line-blur": 4 } });
  map.addLayer({ id: "syr-done", type: "line", source: "syr-done", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#22C55E", "line-width": 5 } });
  map.addLayer({ id: "syr-sig-halo", type: "circle", source: "syr-sig", filter: ["==", ["get", "s"], "corr"], paint: { "circle-radius": 15, "circle-color": "#22C55E", "circle-opacity": 0.28, "circle-blur": 0.6 } });
  map.addLayer({ id: "syr-sig", type: "circle", source: "syr-sig", paint: { "circle-radius": 6, "circle-color": ["match", ["get", "s"], "corr", "#22C55E", "green", "#16A34A", "#EF4444"], "circle-stroke-color": "#0A0A0A", "circle-stroke-width": 2 } });
}

function marker(cls, html) {
  const el = document.createElement("div"); el.className = cls; el.innerHTML = html; return el;
}

export default function AmbulanceTwin() {
  const { lang, pick } = useLang();
  const langRef = useRef(lang); langRef.current = lang;
  const box = useRef(null);
  const { map, err } = useDarkMap(box);
  const S = useRef({ g: null, hosp: [], race: null, t: 0, run: false, cars: [], last: 0, corr: new Set(), clock: 0 });
  const mk = useRef({ hosp: [], call: null, ai: null, n: null });
  const [ui, setUi] = useState({ status: "loading", traffic: "peak", cars: true, t: 0, run: false, race: null, hospN: 0 });
  const uiRef = useRef(ui); uiRef.current = ui;

  function seedCars(g) {
    const edges = [];
    g.adj.forEach((es, a) => es.forEach((e) => { if (a < e.to && e.len > 20) edges.push([a, e.to, e.cls, e.len]); }));
    const pool = edges.length ? edges : [[0, 0, "primary", 100]];
    const cols = ["#F3F2EE", "#A3A39C", "#6F6F69", "#D6D3CB"];
    const n = Math.min(240, pool.length);
    S.current.cars = Array.from({ length: n }, (_, i) => {
      const e = pool[(i * 7919) % pool.length];
      return { a: e[0], b: e[1], len: e[3], cls: e[2], k: (i * 0.37) % 1, c: cols[i % 4] };
    });
  }

  // Load connected OSM street graph from backend once map is ready
  useEffect(() => {
    if (!map) return;
    let alive = true;
    addLayers(map);
    map.getCanvas().style.cursor = "crosshair";

    fetch("/api/city/graph")
      .then((r) => r.json())
      .then((raw) => {
        if (!alive || !raw?.nodes?.length) return;
        const g = parseBackendGraph(raw);
        const sources = [...STATIONS, ...HOSPITALS].map((h) => {
          const p = [h.ll[1], h.ll[0]];
          const node = nearestGraphNode(g, p);
          return { id: h.id, name: h.name, p: g.nodes[node].p, node };
        });
        S.current.g = g;
        S.current.hosp = sources;
        seedCars(g);
        mk.current.hosp.forEach((m) => m.remove());
        mk.current.hosp = sources.map((h) =>
          new maplibregl.Marker({ element: marker("tw-hosp", "+") }).setLngLat(h.p).addTo(map)
        );
        setUi((u) => ({ ...u, status: "ready", hospN: sources.length }));
      })
      .catch(() => {
        if (alive) setUi((u) => ({ ...u, status: "empty" }));
      });

    const onClick = (e) => place([e.lngLat.lng, e.lngLat.lat]);
    map.on("click", onClick);

    let raf;
    let lastSet = 0;
    const loop = (ts) => {
      const st = S.current;
      const dt = st.last ? Math.min(0.1, (ts - st.last) / 1000) : 0;
      st.last = ts;
      st.clock += dt;
      if (st.run && st.race) {
        const T = Math.max(st.race.N.T, st.race.AI.T) + 0.5;
        st.t = Math.min(T, st.t + dt * SPEEDUP);
        if (st.t >= T) st.run = false;
        drawRace();
        if (ts - lastSet > 100 || !st.run) {
          lastSet = ts;
          setUi((u) => ({ ...u, t: st.t, run: st.run }));
        }
      } else if (st.race) {
        drawSignals();
      }
      moveCars(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      map.off("click", onClick);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  function place(lngLat) {
    const st = S.current;
    if (!st.g || !st.g.nodes.length || !st.hosp.length) return;
    const callNode = nearestGraphNode(st.g, lngLat);
    if (callNode < 0) return;

    const race = planHospitalRace(st.g, callNode, st.hosp, TRAFFIC[uiRef.current.traffic]);
    if (!race) return;

    st.race = race;
    st.t = 0.01;
    st.run = true;

    map.getSource("syr-n")?.setData(line(race.coords));
    map.getSource("syr-ai")?.setData(line(race.coords));
    map.getSource("syr-done")?.setData(EMPTY);

    const callLabel = langRef.current === "kk" ? "ШАҚЫРУ" : "ВЫЗОВ";
    const callEl = marker("tw-mk", `<span class="dot" style="border-color:#DC2626"></span><span class="tag" style="background:#DC2626"><i class="siren"></i>${callLabel}</span>`);
    mk.current.call?.remove();
    mk.current.ai?.remove();
    mk.current.n?.remove();
    mk.current.ai = mk.current.n = null;
    mk.current.call = new maplibregl.Marker({ element: callEl, anchor: "left" }).setLngLat(st.g.nodes[callNode].p).addTo(map);

    mk.current.hosp.forEach((m, i) => m.getElement().classList.toggle("best", st.hosp[i] === race.hospital));
    drawRace();

    const b = race.coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(race.coords[0], race.coords[0]));
    map.fitBounds(b, { padding: { top: 110, bottom: 130, left: 60, right: 430 }, pitch: 52, duration: 900, maxZoom: 15.5 });
    setUi((u) => ({ ...u, status: "ready", race, t: 0.01, run: true }));
  }

  function drawSignals() {
    const st = S.current, r = st.race;
    if (!r || !map.getSource("syr-sig")) return;
    const started = st.t > 0;
    st.corr = new Set();
    const feats = r.signals.map((s) => {
      const corr = started && st.t >= s.tAI - 8 && st.t <= s.tAI + 4;
      if (corr) st.corr.add(s.i);
      const cyc = ((st.clock * 6 + hsh(s.i)) % 60) < 30;
      return pt(s.p, { s: corr ? "corr" : cyc ? "green" : "red" });
    });
    map.getSource("syr-sig").setData({ type: "FeatureCollection", features: feats });
  }

  function drawRace() {
    const st = S.current, r = st.race;
    if (!r) return;
    const a = posAt(r.AI, st.t), n = posAt(r.N, st.t);
    const donePts = doneLine(r.AI, st.t);
    map.getSource("syr-done")?.setData(donePts.length >= 2 ? line(donePts) : EMPTY);
    if (!mk.current.ai) {
      const normLabel = langRef.current === "kk" ? "ҚАЛЫПТЫ" : "ОБЫЧНАЯ";
      mk.current.n = new maplibregl.Marker({
        element: marker("tw-mk", `<span class="dot" style="border-color:#8E8E87"></span><span class="tag" style="background:#3a3a37"><i class="siren"></i>${normLabel}</span>`),
        anchor: "left",
      }).setLngLat(n.p).addTo(map);
      mk.current.ai = new maplibregl.Marker({
        element: marker("tw-mk", '<span class="dot" style="border-color:#22C55E;box-shadow:0 0 0 6px rgba(34,197,94,.3)"></span><span class="tag" style="background:#16A34A"><i class="siren"></i>AI</span>'),
        anchor: "left",
      }).setLngLat(a.p).addTo(map);
    }
    mk.current.ai.setLngLat(a.p);
    mk.current.n.setLngLat(n.p);
    drawSignals();
  }

  function moveCars(dt) {
    const st = S.current, g = st.g;
    if (!g || !map.getSource("syr-cars")) return;
    if (!uiRef.current.cars) { map.getSource("syr-cars").setData(EMPTY); return; }
    const mult = TRAFFIC[uiRef.current.traffic];
    const feats = [];
    for (const c of st.cars) {
      const holdAt = st.corr.has(c.b) && !(st.race && st.race.path.includes(c.a));
      if (!(holdAt && c.k > 0.85)) {
        const v = ({ primary: 14, secondary: 12, tertiary: 10 }[c.cls] || 10) / (1 + 0.15 * Math.pow(Math.min(1.5, 0.7 * mult), 4));
        c.k += (v * 4 * dt) / c.len;
      }
      if (c.k >= 1) {
        const nx = g.adj[c.b].filter((e) => e.to !== c.a);
        const e = nx.length ? nx[(Math.random() * nx.length) | 0] : g.adj[c.b][0];
        if (e) { c.a = c.b; c.b = e.to; c.len = Math.max(10, e.len); c.cls = e.cls; c.k = 0; } else c.k = 0;
      }
      const A = g.nodes[c.a].p, B = g.nodes[c.b].p;
      feats.push(pt([A[0] + (B[0] - A[0]) * c.k, A[1] + (B[1] - A[1]) * c.k], { c: c.c }));
    }
    map.getSource("syr-cars").setData({ type: "FeatureCollection", features: feats });
  }

  const go = () => {
    const st = S.current;
    if (!st.race) return;
    st.t = 0.01;
    st.run = true;
    mk.current.ai?.remove();
    mk.current.n?.remove();
    mk.current.ai = mk.current.n = null;
    drawRace();
    setUi((u) => ({ ...u, run: true, t: 0.01 }));
  };

  const setTraffic = (k) => {
    setUi((u) => ({ ...u, traffic: k }));
    const st = S.current;
    if (st.race && st.g) {
      const r = planHospitalRace(st.g, st.race.callNode, st.hosp, TRAFFIC[k]);
      if (r) {
        st.race = r;
        st.t = 0.01;
        st.run = true;
        mk.current.ai?.remove();
        mk.current.n?.remove();
        mk.current.ai = mk.current.n = null;
        map.getSource("syr-n")?.setData(line(r.coords));
        map.getSource("syr-ai")?.setData(line(r.coords));
        drawRace();
        setUi((u) => ({ ...u, race: r, t: 0.01, run: true, traffic: k }));
      }
    }
  };

  const r = ui.race, t = ui.t, started = t > 0;
  const done = r && !ui.run && t >= Math.max(r.N.T, r.AI.T);
  const saved = r ? Math.max(0, r.N.T - r.AI.T) : 0;
  const nPos = r ? posAt(r.N, t) : null, aPos = r ? posAt(r.AI, t) : null;
  const hospName = r ? (typeof r.hospital.name === "object" ? (lang === "kk" ? r.hospital.name.kk : r.hospital.name.ru) : r.hospital.name) : "—";

  const hint = ui.status === "loading"
    ? pick("ЗАГРУЖАЮ УЛИЦЫ КЫЗЫЛОРДЫ…", "ҚЫЗЫЛОРДА КӨШЕЛЕРІ ЖҮКТЕЛУДЕ…")
    : started
      ? pick("СКОРОСТЬ ×12 · СЕРАЯ ЖДЁТ НА КРАСНОМ, ЗЕЛЁНОЙ AI ОТКРЫВАЕТ СВЕТОФОРЫ · КЛИКНИТЕ В ДРУГУЮ ТОЧКУ ДЛЯ НОВОГО ВЫЗОВА", "ЖЫЛДАМДЫҚ ×12 · СҰР ҚЫЗЫЛДА КҮТЕДІ, ЖАСЫЛҒА AI БАҒДАРШАМ АШАДЫ · БАСҚА НҮКТЕГЕ БАСЫП ҚАЙТА ШАҚЫРЫҢЫЗ")
      : pick("КЛИКНИТЕ В ЛЮБОЕ МЕСТО КАРТЫ, ЧТОБЫ ВЫЗВАТЬ 2 СКОРЫЕ", "2 ЖЕДЕЛ ЖӘРДЕМ ШАҚЫРУ ҮШІН КАРТАНЫҢ КЕЗ КЕЛГЕН ЖЕРІНЕ БАСЫҢЫЗ");

  const trafficBtns = [
    ["night", pick("Ночь", "Түн")],
    ["day", pick("День", "Күн")],
    ["peak", pick("Пик", "Қарбалас")],
    ["jam", pick("Пробка", "Кептеліс")],
  ];

  return (
    <>
      <div ref={box} className="tw-map" />
      {err && <div className="tw-err">{err}</div>}
      <div className="tw-chips">
        <div className="tw-chip">{hint}</div>
        <div className="tw-chip">
          <i style={{ background: "#22C55E" }} />{pick("AI-КОРИДОР", "AI-ДӘЛІЗ")}
          <i style={{ background: "#8E8E87" }} />{pick("ОБЫЧНЫЙ", "ҚАЛЫПТЫ")}
          <i style={{ background: "#2563EB", width: 8, height: 8, borderRadius: 2 }} />{pick("СТАНЦИИ И БОЛЬНИЦЫ", "СТАНЦИЯЛАР МЕН АУРУХАНАЛАР")}: {ui.hospN}
        </div>
      </div>
      {r && started && (
        <div className="tw-score">
          <div>
            <div className="tw-lab">{pick("Обычные светофоры", "Қалыпты бағдаршамдар")}</div>
            <b>{mmss(Math.min(t, r.N.T))}</b>
            <span style={{ fontSize: 12, color: "#A3A39C" }}>
              {r.N.seg.filter((s) => s.wait && t >= s.t0).length} {pick("остановок", "аялдама")} · {nPos.end ? pick("на месте", "жетті") : nPos.wait ? pick("стоит на красном", "қызылда тұр") : pick("едет", "жүріп барады")}
            </span>
          </div>
          <div>
            <div className="tw-lab" style={{ color: "#22C55E" }}>{pick("AI · зелёный коридор", "AI · жасыл дәліз")}</div>
            <b style={{ color: "#22C55E" }}>{mmss(Math.min(t, r.AI.T))}</b>
            <span style={{ fontSize: 12, color: "#A3A39C" }}>
              0 {pick("остановок", "аялдама")} · {aPos.end ? pick("на месте", "жетті") : pick("едет", "жүріп барады")}
            </span>
          </div>
        </div>
      )}
      <aside className="tw-panel">
        <div>
          <div className="tw-eye">{pick("Цифровой двойник · реальная карта", "Цифрлық егіз · нақты карта")}</div>
          <h1 className="tw-h">
            {pick("ВЫЗОВИТЕ СКОРУЮ", "ЖЕДЕЛ ЖӘРДЕМДІ")} <em>{pick("В ЛЮБУЮ ТОЧКУ", "КЕЗ КЕЛГЕН НҮКТЕГЕ")}</em>
          </h1>
          <p className="tw-p">
            {pick(
              "Кликните по карте. Система найдёт ближайшую станцию/больницу по времени в пути, проложит маршрут по настоящим улицам Кызылорды и запустит две скорые: обычную и с AI-коридором.",
              "Картаға басыңыз. Жүйе жол уақыты бойынша ең жақын станцияны/аурухананы тауып, Қызылорданың нақты көшелерімен бағыт салады және екі жедел жәрдемді (қалыпты және AI-дәліз) қатар жібереді."
            )}
          </p>
        </div>
        <div className="tw-rows">
          <div className="tw-row"><span>{pick("Ближайшая станция", "Ең жақын станция")}</span><b>{hospName}</b></div>
          <div className="tw-row"><span>{pick("Маршрут", "Бағыт")}</span><b>{r ? (r.AI.len / 1000).toFixed(1).replace(".", ",") + " км" : "—"}</b></div>
          <div className="tw-row"><span>{pick("Светофоров на пути", "Жолдағы бағдаршамдар")}</span><b>{r ? r.signals.length : "—"}</b></div>
        </div>
        <div>
          <div className="tw-lab">{pick("Трафик города", "Қала трафигі")}</div>
          <div className="tw-seg">
            {trafficBtns.map(([k, l]) => (
              <button key={k} className={ui.traffic === k ? "on" : ""} onClick={() => setTraffic(k)}>{l}</button>
            ))}
          </div>
          <button className={"tw-tgl" + (ui.cars ? " on" : "")} onClick={() => setUi((u) => ({ ...u, cars: !u.cars }))}>
            <span>{pick("Машины горожан", "Қала көліктері")}</span><i />
          </button>
        </div>
        <button className="tw-go" onClick={go} disabled={!r || ui.run}>
          {done ? pick("Повторить", "Қайталау") : ui.run ? pick("Едут…", "Жолда…") : pick("Поехали", "Жіберу")} <span>→</span>
        </button>
        {done && (
          <div className="tw-card">
            <div className="tw-lab" style={{ color: "#22C55E" }}>{pick("Результат", "Нәтиже")}</div>
            <div className="tw-big">
              {pick("AI БЫСТРЕЕ НА", "AI ЖЫЛДАМЫРАҚ")} <span style={{ color: "#22C55E" }}>{mmss(saved)}</span> <span style={{ color: "#6F6F69" }}>({r.N.T > 0 ? Math.round((saved / r.N.T) * 100) : 0}%)</span>
            </div>
            <div className="tw-p" style={{ marginTop: 0 }}>
              {pick(
                <>Остановок на красном: {r.N.stops} → 0. Машин горожан подождали на поперечных улицах: <b style={{ color: "#F3F2EE" }}>{r.crossCars}</b>. Это честная цена коридора.</>,
                <>Қызыл шамда тоқтау: {r.N.stops} → 0. Көлденең көшелерде күткен көліктер: <b style={{ color: "#F3F2EE" }}>{r.crossCars}</b>. Бұл дәліздің әділ бағасы.</>
              )}
            </div>
          </div>
        )}
        <div style={{ marginTop: "auto", font: "500 9px/1.6 ui-monospace,Menlo,monospace", letterSpacing: ".08em", color: "#6F6F69" }}>
          {pick(
            "УЛИЦЫ И БОЛЬНИЦЫ: OPENSTREETMAP. СВЕТОФОРАМИ СЧИТАЕМ ПЕРЕКРЁСТКИ ГЛАВНЫХ УЛИЦ, ОТКРЫТОГО РЕЕСТРА АСУДД НЕТ. ЭТО СИМУЛЯЦИЯ, К РЕАЛЬНЫМ СВЕТОФОРАМ НЕ ПОДКЛЮЧЕНО.",
            "КӨШЕЛЕР МЕН АУРУХАНАЛАР: OPENSTREETMAP. БАҒДАРШАМ РЕТІНДЕ НЕГІЗГІ КӨШЕЛЕР ҚИЫЛЫСТАРЫ АЛЫНДЫ. БҰЛ СИМУЛЯЦИЯ, НАҚТЫ БАҒДАРШАМДАРҒА ҚОСЫЛМАҒАН."
          )}
        </div>
      </aside>
    </>
  );
}
