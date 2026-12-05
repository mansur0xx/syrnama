"use client";
// Public part (/city): real dark 3D map of Kyzylorda. Click anywhere = ambulance call.
// Route to the nearest hospital on real OpenStreetMap streets, normal signals vs AI green corridor.
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { maplibregl } from "@/lib/twin/map";
import { useDarkMap, readRoads, readHospitals, tileZoom } from "@/lib/twin/useDarkMap";
import { buildGraph, nearestNode, dist } from "@/lib/twin/graph";
import { planRace, posAt, doneLine, TRAFFIC, mmss } from "@/lib/twin/sim";

const SPEEDUP = 12;
const EMPTY = { type: "FeatureCollection", features: [] };
const line = (coords, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "LineString", coordinates: coords } });
const pt = (p, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: p } });
const hsh = (n) => ((n * 2654435761) >>> 0) % 60;

function addLayers(map) {
  const src = (id) => { if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: EMPTY }); };
  ["syr-n", "syr-ai", "syr-done", "syr-sig", "syr-cars"].forEach(src);
  map.addLayer({ id: "syr-cars", type: "circle", source: "syr-cars", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 1.6, 17, 4], "circle-color": ["get", "c"], "circle-opacity": 0.9 } });
  map.addLayer({ id: "syr-n", type: "line", source: "syr-n", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#8E8E87", "line-width": 3, "line-dasharray": [0.6, 2] } });
  map.addLayer({ id: "syr-ai-glow", type: "line", source: "syr-ai", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#22C55E", "line-width": 16, "line-opacity": 0.18, "line-blur": 4 } });
  map.addLayer({ id: "syr-done", type: "line", source: "syr-done", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#22C55E", "line-width": 5 } });
  map.addLayer({ id: "syr-sig-halo", type: "circle", source: "syr-sig", filter: ["==", ["get", "s"], "corr"], paint: { "circle-radius": 14, "circle-color": "#22C55E", "circle-opacity": 0.25, "circle-blur": 0.6 } });
  map.addLayer({ id: "syr-sig", type: "circle", source: "syr-sig", paint: { "circle-radius": 5.5, "circle-color": ["match", ["get", "s"], "corr", "#22C55E", "green", "#16A34A", "#EF4444"], "circle-stroke-color": "#0A0A0A", "circle-stroke-width": 2 } });
}

function marker(cls, html) {
  const el = document.createElement("div"); el.className = cls; el.innerHTML = html; return el;
}

export default function AmbulanceTwin() {
  const box = useRef(null);
  const { map, err } = useDarkMap(box);
  const S = useRef({ g: null, hosp: [], race: null, t: 0, run: false, cars: [], last: 0, corr: new Set(), clock: 0 });
  const mk = useRef({ hosp: [], call: null, ai: null, n: null });
  const [ui, setUi] = useState({ status: "loading", traffic: "peak", cars: true, t: 0, run: false, race: null, hospN: 0, roads: 0 });
  const uiRef = useRef(ui); uiRef.current = ui;

  // build graph + hospitals from what the map has loaded
  function rebuild() {
    if (!map || S.current.run) return;
    const lines = readRoads(map);
    const g = buildGraph(lines, tileZoom(map));
    const hs = readHospitals(map).map((h) => ({ ...h, node: nearestNode(g, h.p, 600) })).filter((h) => h.node >= 0);
    S.current.g = g; S.current.hosp = hs;
    seedCars(g);
    mk.current.hosp.forEach((m) => m.remove());
    mk.current.hosp = hs.map((h) => new maplibregl.Marker({ element: marker("tw-hosp", "+") }).setLngLat(h.p).addTo(map));
    setUi((u) => ({ ...u, status: g.nodes.length ? "ready" : "empty", hospN: hs.length, roads: lines.length }));
  }

  function seedCars(g) {
    const edges = [];
    g.adj.forEach((es, a) => es.forEach((e) => { if (a < e.to && e.len > 15) edges.push([a, e.to, e.cls, e.len]); }));
    const major = edges.filter((e) => e[2] !== "minor" && e[2] !== "service");
    const pool = major.length > 30 ? major : edges;
    const cols = ["#F3F2EE", "#A3A39C", "#6F6F69", "#D6D3CB"];
    const n = Math.min(320, pool.length * 2);
    S.current.cars = Array.from({ length: n }, (_, i) => { const e = pool[(i * 7919) % pool.length]; return { a: e[0], b: e[1], len: e[3], cls: e[2], k: (i * 0.37) % 1, c: cols[i % 4] }; });
  }

  useEffect(() => {
    if (!map) return;
    addLayers(map);
    let tmr;
    const onIdle = () => { clearTimeout(tmr); tmr = setTimeout(rebuild, 250); };
    map.on("idle", onIdle);
    map.on("moveend", onIdle);
    map.on("click", (e) => place([e.lngLat.lng, e.lngLat.lat]));
    map.getCanvas().style.cursor = "crosshair";
    let raf, lastSet = 0;
    const loop = (ts) => {
      const st = S.current, dt = st.last ? Math.min(0.1, (ts - st.last) / 1000) : 0; st.last = ts; st.clock += dt;
      if (st.run && st.race) {
        const T = Math.max(st.race.N.T, st.race.AI.T) + 1;
        st.t = Math.min(T, st.t + dt * SPEEDUP);
        if (st.t >= T) st.run = false;
        drawRace(); if (ts - lastSet > 120 || !st.run) { lastSet = ts; setUi((u) => ({ ...u, t: st.t, run: st.run })); }
      } else if (st.race) drawSignals();
      moveCars(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); clearTimeout(tmr); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  function place(p) {
    const st = S.current;
    if (st.run) return;
    if (!st.g || !st.g.nodes.length) return setUi((u) => ({ ...u, status: "empty" }));
    const src = nearestNode(st.g, p, 500);
    if (src < 0) return setUi((u) => ({ ...u, status: "far" }));
    if (!st.hosp.length) return setUi((u) => ({ ...u, status: "nohosp" }));
    const race = planRace(st.g, src, st.hosp, TRAFFIC[uiRef.current.traffic]);
    if (!race) return setUi((u) => ({ ...u, status: "noroute" }));
    st.race = race; st.t = 0; st.run = false;
    map.getSource("syr-n").setData(line(race.coords));
    map.getSource("syr-ai").setData(line(race.coords));
    map.getSource("syr-done").setData(EMPTY);
    const callEl = marker("tw-mk", '<span class="dot" style="border-color:#DC2626"></span><span class="tag"><i class="siren"></i>ВЫЗОВ</span>');
    mk.current.call?.remove(); mk.current.ai?.remove(); mk.current.n?.remove(); mk.current.ai = mk.current.n = null;
    mk.current.call = new maplibregl.Marker({ element: callEl, anchor: "left" }).setLngLat(st.g.nodes[src].p).addTo(map);
    mk.current.hosp.forEach((m, i) => m.getElement().classList.toggle("best", st.hosp[i] === race.hospital));
    drawSignals();
    const b = race.coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(race.coords[0], race.coords[0]));
    map.fitBounds(b, { padding: { top: 120, bottom: 140, left: 60, right: 440 }, pitch: 55, duration: 1200, maxZoom: 16 });
    setUi((u) => ({ ...u, status: "ready", race, t: 0, run: false }));
  }

  function drawSignals() {
    const st = S.current, r = st.race; if (!r || !map.getSource("syr-sig")) return;
    const started = st.t > 0; st.corr = new Set();
    const feats = r.signals.map((s) => {
      const corr = started && st.t >= s.tAI - 6 && st.t <= s.tAI + 3;
      if (corr) st.corr.add(s.i);
      const cyc = ((st.clock * 6 + hsh(s.i)) % 60) < 30;
      return pt(s.p, { s: corr ? "corr" : cyc ? "green" : "red" });
    });
    map.getSource("syr-sig").setData({ type: "FeatureCollection", features: feats });
  }

  function drawRace() {
    const st = S.current, r = st.race;
    const a = posAt(r.AI, st.t), n = posAt(r.N, st.t);
    map.getSource("syr-done").setData(line(doneLine(r.AI, st.t)));
    if (!mk.current.ai) {
      mk.current.call?.remove(); mk.current.call = null;
      mk.current.n = new maplibregl.Marker({ element: marker("tw-mk", '<span class="dot" style="border-color:#8E8E87"></span><span class="tag" style="background:#3a3a37"><i class="siren"></i>ОБЫЧНАЯ</span>'), anchor: "left" }).setLngLat(n.p).addTo(map);
      mk.current.ai = new maplibregl.Marker({ element: marker("tw-mk", '<span class="dot" style="border-color:#22C55E;box-shadow:0 0 0 6px rgba(34,197,94,.3)"></span><span class="tag" style="background:#16A34A"><i class="siren"></i>AI</span>'), anchor: "left" }).setLngLat(a.p).addTo(map);
    }
    mk.current.ai.setLngLat(a.p); mk.current.n.setLngLat(n.p);
    drawSignals();
  }

  function moveCars(dt) {
    const st = S.current, g = st.g; if (!g || !map.getSource("syr-cars")) return;
    if (!uiRef.current.cars) { map.getSource("syr-cars").setData(EMPTY); return; }
    const mult = TRAFFIC[uiRef.current.traffic];
    const feats = [];
    for (const c of st.cars) {
      const holdAt = st.corr.has(c.b) && !(st.race && st.race.path.includes(c.a));
      if (!(holdAt && c.k > 0.85)) {
        const v = ({ trunk: 16, primary: 13, secondary: 12, tertiary: 11 }[c.cls] || 8) / (1 + 0.15 * Math.pow(Math.min(1.6, 0.8 * mult), 4));
        c.k += (v * 4 * dt) / c.len;
      }
      if (c.k >= 1) {
        const nx = g.adj[c.b].filter((e) => e.to !== c.a); const e = nx.length ? nx[(Math.random() * nx.length) | 0] : g.adj[c.b][0];
        if (e) { c.a = c.b; c.b = e.to; c.len = Math.max(5, e.len); c.cls = e.cls; c.k = 0; } else c.k = 0;
      }
      const A = g.nodes[c.a].p, B = g.nodes[c.b].p;
      feats.push(pt([A[0] + (B[0] - A[0]) * c.k, A[1] + (B[1] - A[1]) * c.k], { c: c.c }));
    }
    map.getSource("syr-cars").setData({ type: "FeatureCollection", features: feats });
  }

  const go = () => {
    const st = S.current; if (!st.race) return;
    st.t = 0; st.run = true; mk.current.ai?.remove(); mk.current.n?.remove(); mk.current.ai = mk.current.n = null;
    setUi((u) => ({ ...u, run: true, t: 0 }));
  };
  const setTraffic = (k) => {
    setUi((u) => ({ ...u, traffic: k }));
    const st = S.current;
    if (st.race && !st.run) { const src = st.race.path[0]; const r = planRace(st.g, src, st.hosp, TRAFFIC[k]); if (r) { st.race = r; st.t = 0; setUi((u) => ({ ...u, race: r, t: 0, traffic: k })); } }
  };

  const r = ui.race, t = ui.t, started = t > 0;
  const done = r && !ui.run && t >= Math.max(r.N.T, r.AI.T);
  const saved = r ? Math.max(0, r.N.T - r.AI.T) : 0;
  const nPos = r ? posAt(r.N, t) : null, aPos = r ? posAt(r.AI, t) : null;
  const hint = ui.status === "loading" ? "ЗАГРУЖАЮ УЛИЦЫ КЫЗЫЛОРДЫ…" : ui.status === "nohosp" ? "В ЭТОЙ ЧАСТИ КАРТЫ НЕТ БОЛЬНИЦ · СДВИНЬТЕ ИЛИ ОТДАЛИТЕ КАРТУ" : ui.status === "far" ? "РЯДОМ НЕТ ДОРОГИ · КЛИКНИТЕ БЛИЖЕ К УЛИЦЕ" : ui.status === "empty" || ui.status === "noroute" ? "ПРИБЛИЗЬТЕ КАРТУ К ЦЕНТРУ ГОРОДА" : started ? "СКОРОСТЬ ×12 · СЕРАЯ ЖДЁТ НА КРАСНОМ, ЗЕЛЁНОЙ AI ОТКРЫВАЕТ СВЕТОФОРЫ" : "КЛИКНИТЕ В ЛЮБОЕ МЕСТО КАРТЫ, ЧТОБЫ ВЫЗВАТЬ СКОРУЮ";

  return (
    <>
      <div ref={box} className="tw-map" />
      {err && <div className="tw-err">{err}</div>}
      <div className="tw-chips">
        <div className="tw-chip">{hint}</div>
        <div className="tw-chip"><i style={{ background: "#22C55E" }} />AI-КОРИДОР<i style={{ background: "#8E8E87" }} />ОБЫЧНЫЙ<i style={{ background: "#2563EB", width: 8, height: 8, borderRadius: 2 }} />БОЛЬНИЦЫ: {ui.hospN}</div>
      </div>
      {r && started && (
        <div className="tw-score">
          <div><div className="tw-lab">Обычные светофоры</div><b>{mmss(Math.min(t, r.N.T))}</b><span style={{ fontSize: 12, color: "#A3A39C" }}>{r.N.seg.filter((s) => s.wait && t >= s.t0).length} остановок · {nPos.end ? "на месте" : nPos.wait ? "стоит на красном" : "едет"}</span></div>
          <div><div className="tw-lab" style={{ color: "#22C55E" }}>AI · зелёный коридор</div><b style={{ color: "#22C55E" }}>{mmss(Math.min(t, r.AI.T))}</b><span style={{ fontSize: 12, color: "#A3A39C" }}>0 остановок · {aPos.end ? "на месте" : "едет"}</span></div>
        </div>
      )}
      <aside className="tw-panel">
        <div>
          <div className="tw-eye">Цифровой двойник · реальная карта</div>
          <h1 className="tw-h">ВЫЗОВИТЕ СКОРУЮ <em>В ЛЮБУЮ ТОЧКУ</em></h1>
          <p className="tw-p">Кликните по карте. Система найдёт ближайшую больницу по времени в пути, проложит маршрут по настоящим улицам Кызылорды и покажет, как AI переключает светофоры.</p>
        </div>
        <div className="tw-rows">
          <div className="tw-row"><span>Ближайшая больница</span><b>{r ? r.hospital.name : "—"}</b></div>
          <div className="tw-row"><span>Маршрут</span><b>{r ? (r.AI.len / 1000).toFixed(1).replace(".", ",") + " км" : "—"}</b></div>
          <div className="tw-row"><span>Светофоров на пути</span><b>{r ? r.signals.length : "—"}</b></div>
        </div>
        <div>
          <div className="tw-lab">Трафик города</div>
          <div className="tw-seg">{[["night", "Ночь"], ["day", "День"], ["peak", "Пик"], ["jam", "Пробка"]].map(([k, l]) => <button key={k} className={ui.traffic === k ? "on" : ""} onClick={() => setTraffic(k)} disabled={ui.run}>{l}</button>)}</div>
          <button className={"tw-tgl" + (ui.cars ? " on" : "")} onClick={() => setUi((u) => ({ ...u, cars: !u.cars }))}><span>Машины горожан</span><i /></button>
        </div>
        <button className="tw-go" onClick={go} disabled={!r || ui.run}>{done ? "Повторить" : ui.run ? "Едут…" : "Поехали"} <span>→</span></button>
        {done && (
          <div className="tw-card">
            <div className="tw-lab" style={{ color: "#22C55E" }}>Результат</div>
            <div className="tw-big">AI БЫСТРЕЕ НА <span style={{ color: "#22C55E" }}>{mmss(saved)}</span> <span style={{ color: "#6F6F69" }}>({Math.round((saved / r.N.T) * 100)}%)</span></div>
            <div className="tw-p" style={{ marginTop: 0 }}>Остановок на красном: {r.N.stops} → 0. Машин горожан подождали на поперечных улицах: <b style={{ color: "#F3F2EE" }}>{r.crossCars}</b>. Это честная цена коридора.</div>
          </div>
        )}
        <div style={{ marginTop: "auto", font: "500 9px/1.6 ui-monospace,Menlo,monospace", letterSpacing: ".08em", color: "#6F6F69" }}>
          УЛИЦЫ И БОЛЬНИЦЫ: OPENSTREETMAP. СВЕТОФОРАМИ СЧИТАЕМ ПЕРЕКРЁСТКИ ГЛАВНЫХ УЛИЦ, ОТКРЫТОГО РЕЕСТРА АСУДД НЕТ. ЭТО СИМУЛЯЦИЯ, К РЕАЛЬНЫМ СВЕТОФОРАМ НЕ ПОДКЛЮЧЕНО.
        </div>
      </aside>
    </>
  );
}
