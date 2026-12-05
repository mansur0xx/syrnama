"use client";
// Scroll-driven "video": the real dark map of Kyzylorda is the film, scroll is the timeline.
// Camera flies between shots, the ambulance and the new building move with the scroll.
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { maplibregl } from "@/lib/twin/map";
import { useDarkMap, readRoads, readHospitals, tileZoom } from "@/lib/twin/useDarkMap";
import { buildGraph, nearestNode } from "@/lib/twin/graph";
import { planRace, posAt, doneLine, TRAFFIC, mmss } from "@/lib/twin/sim";
import { useLang } from "@/lib/lang";

const SITE = [65.4935, 44.8585];
const CALL = [65.5215, 44.8635];
const SHOTS = [
  { c: [65.5030, 44.8488], z: 12.4, p: 0, b: 0 },
  { c: [65.5030, 44.8488], z: 15.0, p: 62, b: -28 },
  { c: [65.5120, 44.8560], z: 14.6, p: 55, b: -55 },
  { c: SITE, z: 16.3, p: 62, b: 20 },
  { c: [65.5030, 44.8520], z: 14.2, p: 50, b: 60 },
  { c: [65.5030, 44.8488], z: 13.2, p: 30, b: 90 },
];

const STEPS_I18N = {
  ru: [
    { eye: "SYRNAMA · ЦИФРОВОЙ ДВОЙНИК", h: ["КЫЗЫЛОРДА", "ЦЕЛИКОМ В МОДЕЛИ"], p: "Листайте вниз: покажем, как платформа помогает городу принимать решения до того, как тратить деньги." },
    { eye: "01 · РЕАЛЬНАЯ КАРТА", h: ["НАСТОЯЩИЕ УЛИЦЫ", "И ДОМА"], p: "Улицы, здания и больницы из OpenStreetMap. Это не рисунок: модель знает, где какой перекрёсток и как едет транспорт." },
    { eye: "02 · СКОРАЯ", h: ["СКОРАЯ БЕЗ", "КРАСНОГО СВЕТА"], p: "Житель вызывает скорую. Система находит ближайшую больницу по времени и включает зелёный коридор на светофорах пути." },
    { eye: "03 · ЗАСТРОЙКА", h: ["СНАЧАЛА МОДЕЛЬ,", "ПОТОМ СТРОЙКА"], p: "Акимат ставит школу на карту. Код считает, сколько детей рядом, сколько нужно мест, денег и месяцев. Здание растёт, цена растёт вместе с ним." },
    { eye: "04 · РЕШЕНИЕ", h: ["РЕШАЕТ КОД,", "УТВЕРЖДАЕТ ЧЕЛОВЕК"], p: "Цифры считает код. AI объясняет их на казахском и русском и готовит черновик тендера с правовой основой. Финальное слово за акиматом." },
    { eye: "05 · ПОПРОБУЙТЕ", h: ["ОТКРОЙТЕ", "ПЛАТФОРМУ"], p: "Вызовите скорую в любую точку города и посмотрите, сколько минут экономит AI." },
  ],
  kk: [
    { eye: "SYRNAMA · ЦИФРЛЫҚ ЕГІЗ", h: ["ҚЫЗЫЛОРДА", "ТОЛЫҚ МОДЕЛЬДЕ"], p: "Төмен қарай жылжытыңыз: платформа қалаға қаражат жұмсамай тұрып дұрыс шешім қабылдауға қалай көмектесетінін көрсетеміз." },
    { eye: "01 · НАҚТЫ КАРТА", h: ["НАҒЫЗ КӨШЕЛЕР", "МЕН ҮЙЛЕР"], p: "OpenStreetMap деректеріндегі көшелер, ғимараттар мен ауруханалар. Бұл жай сурет емес: модель әр қиылыс пен көлік ағынын біледі." },
    { eye: "02 · ЖЕДЕЛ ЖӘРДЕМ", h: ["ҚЫЗЫЛ ШАМСЫЗ", "ЖЕДЕЛ ЖӘРДЕМ"], p: "Тұрғын жедел жәрдем шақырады. Жүйе ең жақын аурухананы уақыт бойынша тауып, жолдағы бағдаршамдарда жасыл дәліз ашады." },
    { eye: "03 · ҚҰРЫЛЫС", h: ["АЛДЫМЕН МОДЕЛЬ,", "КЕЙІН ҚҰРЫЛЫС"], p: "Әкімдік картаға мектеп қояды. Код маңайдағы бала санын, қажетті орын, бюджет пен мерзімді есептейді. Ғимаратпен бірге смета да есептеледі." },
    { eye: "04 · ШЕШІМ", h: ["КОД ШЕШЕДІ,", "АДАМ БЕКІТЕДІ"], p: "Цифрларды код есептейді. AI оны қазақша және орысша түсіндіріп, құқықтық негізі бар тендер жобасын дайындайды. Соңғы сөз — әкімдікте." },
    { eye: "05 · БАЙҚАП КӨРІҢІЗ", h: ["ПЛАТФОРМАНЫ", "АШЫҢЫЗ"], p: "Қаланың кез келген нүктесіне жедел жәрдем шақырып, AI қанша минут үнемдейтінін көріңіз." },
  ],
};

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const EMPTY = { type: "FeatureCollection", features: [] };

function rect(p, w, d) { const dx = w / 2 / (111320 * Math.cos((p[1] * Math.PI) / 180)), dy = d / 2 / 110540; return [[[p[0] - dx, p[1] - dy], [p[0] + dx, p[1] - dy], [p[0] + dx, p[1] + dy], [p[0] - dx, p[1] + dy], [p[0] - dx, p[1] - dy]]]; }

export default function ScrollStory() {
  const { lang, pick } = useLang();
  const sec = useRef(null), box = useRef(null);
  const { map } = useDarkMap(box, { interactive: false, center: SHOTS[0].c, zoom: SHOTS[0].z, pitch: 0, bearing: 0, maxBounds: null, attributionControl: { compact: true } });
  const race = useRef(null), mk = useRef({});
  const [st, setSt] = useState({ i: 0, k: 0, t: 0, cost: 0, have: false });

  useEffect(() => {
    if (!map) return;
    map.addSource("ss-route", { type: "geojson", data: EMPTY });
    map.addSource("ss-done", { type: "geojson", data: EMPTY });
    map.addSource("ss-b", { type: "geojson", data: EMPTY });
    map.addLayer({ id: "ss-route", type: "line", source: "ss-route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#22C55E", "line-width": 14, "line-opacity": 0.18, "line-blur": 3 } });
    map.addLayer({ id: "ss-done", type: "line", source: "ss-done", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#22C55E", "line-width": 5 } });
    map.addLayer({ id: "ss-b", type: "fill-extrusion", source: "ss-b", paint: { "fill-extrusion-color": ["get", "c"], "fill-extrusion-height": ["get", "h"], "fill-extrusion-opacity": 0.97 } });
    const tryPlan = () => {
      if (race.current) return;
      const g = buildGraph(readRoads(map), tileZoom(map));
      const hs = readHospitals(map).map((h) => ({ ...h, node: nearestNode(g, h.p, 600) })).filter((h) => h.node >= 0);
      const src = nearestNode(g, CALL, 600);
      if (src < 0 || !hs.length) return;
      const r = planRace(g, src, hs, TRAFFIC.peak);
      if (!r) return;
      race.current = r; map.getSource("ss-route").setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: r.coords } });
      setSt((s) => ({ ...s, have: true }));
    };
    map.on("idle", tryPlan);
    const onScroll = () => {
      const el = sec.current; if (!el) return;
      const r = el.getBoundingClientRect(), total = el.offsetHeight - innerHeight;
      const prog = Math.max(0, Math.min(0.9999, -r.top / total)) * (SHOTS.length - 1);
      const i = Math.floor(prog), k = prog - i, e = ease(k), A = SHOTS[i], B = SHOTS[Math.min(i + 1, SHOTS.length - 1)];
      map.jumpTo({ center: [lerp(A.c[0], B.c[0], e), lerp(A.c[1], B.c[1], e)], zoom: lerp(A.z, B.z, e), pitch: lerp(A.p, B.p, e), bearing: lerp(A.b, B.b, e) });
      const rc = race.current; let t = 0;
      if (rc) {
        const local = Math.max(0, Math.min(1, prog - 1.6)); t = local * rc.AI.T;
        map.getSource("ss-done").setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: doneLine(rc.AI, t).length > 1 ? doneLine(rc.AI, t) : [rc.coords[0], rc.coords[0]] } });
        const p = posAt(rc.AI, t).p;
        if (!mk.current.amb) { const el2 = document.createElement("div"); el2.className = "ss-amb"; el2.innerHTML = "<i></i><b>AI · 103</b>"; mk.current.amb = new maplibregl.Marker({ element: el2, anchor: "left" }).setLngLat(p).addTo(map); }
        mk.current.amb.setLngLat(p); mk.current.amb.getElement().style.opacity = prog > 1.3 && prog < 3.2 ? 1 : 0;
      }
      const bk = Math.max(0, Math.min(1, prog - 2.55));
      const H = 4 * 3.6, h = bk < 0.2 ? 0.6 : H * Math.min(1, (bk - 0.2) / 0.7);
      map.getSource("ss-b").setData(bk > 0 ? { type: "Feature", properties: { c: bk > 0.85 ? "#F59E0B" : bk > 0.55 ? "#B9B6AE" : "#77736B", h }, geometry: { type: "Polygon", coordinates: rect(SITE, 110, 70) } } : EMPTY);
      setSt((s) => ({ ...s, i: Math.round(prog), k: prog, t, cost: bk }));
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    return () => removeEventListener("scroll", onScroll);
  }, [map]);

  const steps = STEPS_I18N[lang] || STEPS_I18N.ru;
  const s = steps[Math.min(steps.length - 1, st.i)];
  const rc = race.current;
  return (
    <section ref={sec} className="ss" style={{ height: SHOTS.length * 110 + "vh" }}>
      <div className="ss-stick">
        <div ref={box} className="ss-map" />
        <div className="ss-shade" />
        <div className="ss-text" key={st.i + "-" + lang}>
          <div className="ss-eye">{s.eye}</div>
          <h2 className="ss-h"><span>{s.h[0]}</span><span className="acc">{s.h[1]}</span></h2>
          <p className="ss-p">{s.p}</p>
          {st.i === 2 && rc && (
            <div className="ss-stat">
              <div><span>{pick("Обычные светофоры", "Қалыпты бағдаршамдар")}</span><b>{mmss(rc.N.T)}</b></div>
              <div><span>{pick("AI-коридор", "AI-дәліз")}</span><b className="g">{mmss(st.t)}</b></div>
            </div>
          )}
          {st.i === 3 && (
            <div className="ss-stat">
              <div><span>{pick("Школа · 900 мест", "Мектеп · 900 орын")}</span><b>{(8.1 * Math.min(1, st.cost)).toFixed(2).replace(".", ",")} {pick("млрд тг", "млрд ₸")}</b></div>
              <div><span>{pick("Месяц", "Ай")}</span><b>{Math.ceil(18 * Math.min(1, st.cost)) || 0} / 18</b></div>
            </div>
          )}
          {st.i >= 5 && <a className="ss-cta" href="/city">{pick("Открыть платформу", "Платформаны ашу")} <i>→</i></a>}
        </div>
        <div className="ss-bar"><i style={{ width: (st.k / (SHOTS.length - 1)) * 100 + "%" }} /></div>
        <div className="ss-dots">{steps.map((_, j) => <span key={j} className={j === st.i ? "on" : ""} />)}</div>
      </div>
    </section>
  );
}
