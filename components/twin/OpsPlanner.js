"use client";
// Admin part (/ops): place new objects on the real map; code computes the numbers per type,
// the admin corrects inputs, Claude explains and drafts the tender. Users never see this.
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { maplibregl } from "@/lib/twin/map";
import { useDarkMap } from "@/lib/twin/useDarkMap";
import { TYPES, INPUTS, defaults, recommend, compute, fmtT, STAGES, spentShare } from "@/lib/planner";
import { lawsFor } from "@/lib/laws";
import { nearestDistrict, districtById } from "@/lib/geo";

const EMPTY = { type: "FeatureCollection", features: [] };
const LS = "syr-ops-projects";
const STAGE_COL = ["#5A4A3A", "#77736B", "#8E8A82", "#B9B6AE"];

function rect(p, areaM2, aspect = 1.6) {
  const w = Math.sqrt(areaM2 * aspect), d = areaM2 / w;
  const dx = w / 2 / (111320 * Math.cos((p[1] * Math.PI) / 180)), dy = d / 2 / 110540;
  return [[[p[0] - dx, p[1] - dy], [p[0] + dx, p[1] - dy], [p[0] + dx, p[1] + dy], [p[0] - dx, p[1] + dy], [p[0] - dx, p[1] - dy]]];
}
function stageOf(p) { return STAGES.findIndex(([, a, b]) => p >= a && p < b); }

export default function OpsPlanner() {
  const box = useRef(null);
  const { map, err } = useDarkMap(box, { zoom: 14, pitch: 55 });
  const [projects, setProjects] = useState([]);
  const [sel, setSel] = useState(null);
  const [tool, setTool] = useState("school");
  const [ai, setAi] = useState({ id: null, kind: "", text: "", busy: false, source: "" });
  const [extraLaw, setExtraLaw] = useState("");
  const toolRef = useRef(tool); toolRef.current = tool;
  const markers = useRef({});
  const anim = useRef({});

  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(LS) || "[]"); if (Array.isArray(s)) setProjects(s.map((x) => ({ ...x, progress: x.progress ?? 0 }))); } catch {} }, []);
  useEffect(() => { localStorage.setItem(LS, JSON.stringify(projects)); }, [projects]);

  useEffect(() => {
    if (!map) return;
    map.addSource("ops-plan", { type: "geojson", data: EMPTY });
    map.addSource("ops-built", { type: "geojson", data: EMPTY });
    map.addSource("ops-sel", { type: "geojson", data: EMPTY });
    map.addLayer({ id: "ops-plan", type: "fill-extrusion", source: "ops-plan", paint: { "fill-extrusion-color": ["get", "c"], "fill-extrusion-height": ["get", "h"], "fill-extrusion-opacity": 0.5 } });
    map.addLayer({ id: "ops-built", type: "fill-extrusion", source: "ops-built", paint: { "fill-extrusion-color": ["get", "c"], "fill-extrusion-height": ["get", "h"], "fill-extrusion-base": ["get", "b"], "fill-extrusion-opacity": 0.96 } });
    map.addLayer({ id: "ops-sel", type: "line", source: "ops-sel", paint: { "line-color": "#FF4D1F", "line-width": 3 } });
    map.getCanvas().style.cursor = "crosshair";
    map.on("click", (e) => {
      const hit = map.queryRenderedFeatures(e.point, { layers: ["ops-plan", "ops-built"] })[0];
      if (hit) { setSel(hit.properties.id); return; }
      const p = [e.lngLat.lng, e.lngLat.lat], type = toolRef.current;
      const d = districtById(nearestDistrict(p[1], p[0]));
      const pr = { id: "p" + Date.now().toString(36), type, p, place: d ? d.ru : "Кызылорда", inputs: defaults(type, p), mode: type === "mall" ? "ppp" : "tender", progress: 0, laws: [] };
      setProjects((ps) => [...ps, pr]); setSel(pr.id);
    });
  }, [map]);

  // redraw objects whenever projects change
  useEffect(() => {
    if (!map || !map.getSource("ops-plan")) return;
    const plan = [], built = [];
    for (const pr of projects) {
      const r = compute(pr.type, pr.inputs), H = r.floors * 3.4, poly = rect(pr.p, Math.max(300, r.footprint));
      const geom = { type: "Polygon", coordinates: poly };
      plan.push({ type: "Feature", properties: { id: pr.id, c: TYPES[pr.type].color, h: H }, geometry: geom });
      const p = pr.progress || 0;
      if (p > 0) {
        const st = stageOf(p);
        if (p < 0.22) built.push({ type: "Feature", properties: { id: pr.id, c: p < 0.1 ? STAGE_COL[0] : STAGE_COL[1], h: p < 0.1 ? 0.3 : 1.2, b: 0 }, geometry: geom });
        else {
          const hFrame = H * Math.min(1, (p - 0.22) / 0.38), hWall = p >= 0.6 ? H * Math.min(1, (p - 0.6) / 0.25) : 0;
          if (hWall > 0) built.push({ type: "Feature", properties: { id: pr.id, c: p >= 0.85 ? TYPES[pr.type].color : STAGE_COL[3], h: hWall, b: 0 }, geometry: geom });
          if (hFrame > hWall) built.push({ type: "Feature", properties: { id: pr.id, c: STAGE_COL[2], h: hFrame, b: hWall }, geometry: { type: "Polygon", coordinates: rect(pr.p, Math.max(300, r.footprint) * 0.92) } });
        }
        if (st < 0 && p >= 1) {/* done */}
      }
      // price tag
      const txt = p > 0 ? (p >= 1 ? "СДАН · " : (STAGES[stageOf(p)]?.[0] || "").toUpperCase() + " · ") + fmtT(r.cost * spentShare(p)) : TYPES[pr.type].short + " · " + fmtT(r.cost);
      let m = markers.current[pr.id];
      if (!m) {
        const el = document.createElement("div"); el.className = "tw-mk";
        el.innerHTML = '<span class="tag" style="font-size:11px;padding:6px 8px"></span>';
        m = markers.current[pr.id] = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -30] }).setLngLat(pr.p).addTo(map);
      }
      const tag = m.getElement().firstChild; tag.textContent = txt; tag.style.background = pr.id === sel ? "#FF4D1F" : p >= 1 ? "#16A34A" : "#111";
    }
    for (const id of Object.keys(markers.current)) if (!projects.some((p) => p.id === id)) { markers.current[id].remove(); delete markers.current[id]; }
    map.getSource("ops-plan").setData({ type: "FeatureCollection", features: plan });
    map.getSource("ops-built").setData({ type: "FeatureCollection", features: built });
    const s = projects.find((x) => x.id === sel);
    map.getSource("ops-sel").setData(s ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: rect(s.p, Math.max(300, compute(s.type, s.inputs).footprint))[0] } } : EMPTY);
  }, [projects, sel, map]);

  const cur = projects.find((x) => x.id === sel);
  const res = cur ? compute(cur.type, cur.inputs) : null;
  const rec = cur ? recommend(cur.type, cur.inputs) : null;
  const upd = (patch) => setProjects((ps) => ps.map((x) => (x.id === sel ? { ...x, ...patch } : x)));
  const setInput = (k, v) => {
    const touched = { ...(cur.touched || {}), [k]: true }, c = { ...cur.inputs, [k]: v };
    for (const [kk, , , f] of INPUTS[cur.type]) if (!touched[kk] && f && kk !== k) c[kk] = f(cur.p, c);
    const rc = recommend(cur.type, c); for (const kk in rc) if (!touched[kk]) c[kk] = rc[kk];
    upd({ inputs: c, touched });
  };
  const laws = cur ? [...lawsFor(cur.type, cur.mode), ...(cur.laws || [])] : [];

  function build() {
    if (!cur) return; const id = cur.id; cancelAnimationFrame(anim.current[id]);
    const t0 = performance.now(), dur = 16000;
    const step = (ts) => { const p = Math.min(1, (ts - t0) / dur); setProjects((ps) => ps.map((x) => (x.id === id ? { ...x, progress: p } : x))); if (p < 1) anim.current[id] = requestAnimationFrame(step); };
    anim.current[id] = requestAnimationFrame(step);
  }
  async function ask(kind) {
    if (!cur) return;
    setAi({ id: cur.id, kind, text: "", busy: true, source: "" });
    try {
      const r = await fetch("/api/ops/explain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, typeName: TYPES[cur.type].name, place: cur.place, mode: cur.mode, inputs: Object.fromEntries(INPUTS[cur.type].map(([k, l, u]) => [l + " (" + u + ")", cur.inputs[k]])), head: res.head, why: res.why, out: res.out, costText: fmtT(res.cost), months: res.months, warn: res.warn, laws }) });
      const j = await r.json();
      setAi({ id: cur.id, kind, text: j.text || j.error || "Ошибка", busy: false, source: j.source || "" });
    } catch (e) { setAi({ id: cur.id, kind, text: "Не удалось связаться с сервером.", busy: false, source: "" }); }
  }

  const tot = projects.reduce((a, pr) => { const r = compute(pr.type, pr.inputs); a.cost += r.cost; if (pr.type === "school") a.seats += pr.inputs.seats; if (pr.type === "clinic") a.visits += pr.inputs.capacity; if (pr.type === "housing") a.res += pr.inputs.floors * pr.inputs.sections * pr.inputs.perFloor * pr.inputs.perApt; return a; }, { cost: 0, seats: 0, visits: 0, res: 0 });

  return (
    <>
      <div ref={box} className="tw-map" />
      {err && <div className="tw-err">{err}</div>}
      <div className="tw-chips" style={{ flexDirection: "column", alignItems: "flex-start" }}>
        <div className="ops-kpi">
          <div><span>Объектов в плане</span><b>{projects.length}</b></div>
          <div><span>Бюджет плана</span><b>{fmtT(tot.cost)}</b></div>
          <div><span>Новых мест в школах</span><b>{tot.seats.toLocaleString("ru-RU")}</b></div>
          <div><span>Посещений в смену</span><b>{tot.visits.toLocaleString("ru-RU")}</b></div>
          <div><span>Новых жителей</span><b>{Math.round(tot.res).toLocaleString("ru-RU")}</b></div>
        </div>
        <div className="ops-tools">
          <span className="tw-lab" style={{ margin: "0 6px 0 4px" }}>Поставить</span>
          {Object.entries(TYPES).map(([k, t]) => <button key={k} className={tool === k ? "on" : ""} onClick={() => setTool(k)}><i style={{ background: t.color }} />{t.name}</button>)}
        </div>
        <div className="tw-chip">КЛИКНИТЕ ПО КАРТЕ, ЧТОБЫ ПОСТАВИТЬ «{TYPES[tool].name.toUpperCase()}». КЛИК ПО ОБЪЕКТУ ОТКРЫВАЕТ РАСЧЁТ</div>
      </div>

      <aside className="tw-panel" style={{ width: 430 }}>
        {!cur && (
          <div>
            <div className="tw-eye">Операционный центр · только для акимата</div>
            <h1 className="tw-h">ПЛАН ГОРОДА <em style={{ color: "#FF4D1F" }}>НА ЦИФРАХ</em></h1>
            <p className="tw-p">Выберите тип объекта слева и кликните по карте. Код посчитает, сколько нужно мест, детей, врачей, денег и месяцев для этой точки. Все исходные цифры можно поправить. Потом AI объяснит расчёт и соберёт черновик тендера или ГЧП.</p>
            <div className="tw-rows" style={{ marginTop: 18 }}>
              {projects.map((pr) => { const r = compute(pr.type, pr.inputs); return <button key={pr.id} className="ops-li" onClick={() => setSel(pr.id)}><i style={{ background: TYPES[pr.type].color }} /><span>{TYPES[pr.type].name} · {pr.place}</span><b>{fmtT(r.cost)}</b></button>; })}
              {!projects.length && <div className="tw-row"><span>Пока нет объектов</span><b>—</b></div>}
            </div>
          </div>
        )}
        {cur && res && (
          <>
            <div>
              <button className="ops-back" onClick={() => setSel(null)}>← Все объекты</button>
              <div className="tw-eye" style={{ marginTop: 12 }}>{TYPES[cur.type].name} · {cur.place}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
                <h1 className="tw-h" style={{ fontSize: 34 }}>{res.head.toUpperCase()}</h1>
                <div className="ops-score" style={{ borderColor: res.score >= 75 ? "#22C55E" : res.score >= 50 ? "#F59E0B" : "#EF4444" }}><b>{res.score}</b><span>приоритет</span></div>
              </div>
              <p className="tw-p">{res.why}</p>
            </div>
            <div className="ops-money">
              <div><span>Стоимость</span><b>{fmtT(res.cost)}</b></div>
              <div><span>Срок</span><b>{res.months} мес.</b></div>
              <div><span>Этажей</span><b>{res.floors}</b></div>
            </div>
            <div>
              <div className="tw-lab">Исходные данные · можно править</div>
              {INPUTS[cur.type].map(([k, label, unit, , step, note]) => (
                <label key={k} className="ops-in">
                  <span>{label}{note && <em>{note}</em>}</span>
                  <span className="ops-num"><input type="number" step={step} value={cur.inputs[k]} onChange={(e) => setInput(k, e.target.value === "" ? 0 : Number(e.target.value))} /><small>{unit}</small></span>
                  {rec && rec[k] !== undefined && rec[k] !== cur.inputs[k] && <button className="ops-rec" onClick={() => setInput(k, rec[k])}>AI: {rec[k].toLocaleString("ru-RU")}</button>}
                </label>
              ))}
            </div>
            <div>
              <div className="tw-lab">Результат расчёта</div>
              <div className="ops-grid">{res.out.map((o) => <div key={o.k}><span>{o.k}</span><b>{o.v}</b></div>)}</div>
              {res.warn.map((w) => <div key={w} className="ops-warn">⚠ {w}</div>)}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="tw-go" style={{ flex: 1, height: 44, fontSize: 14 }} onClick={() => ask("explain")}>Подробно: объяснение AI</button>
              <button className="ops-ghost" onClick={build}>{cur.progress > 0 && cur.progress < 1 ? "Строится…" : "Показать стройку"}</button>
            </div>
            {ai.id === cur.id && ai.kind === "explain" && <div className="ops-ai">{ai.busy ? "AI думает…" : ai.text}{ai.source === "template" && !ai.busy && <small>Шаблон: на сервере нет ключа Claude</small>}</div>}
            <div>
              <div className="tw-lab">Дальше</div>
              <div className="tw-seg"><button className={cur.mode === "tender" ? "on" : ""} onClick={() => upd({ mode: "tender" })}>Тендер (госзакупки)</button><button className={cur.mode === "ppp" ? "on" : ""} onClick={() => upd({ mode: "ppp" })}>ГЧП / инвестор</button></div>
              <button className="ops-ghost" style={{ width: "100%", marginTop: 8 }} onClick={() => ask("tender")}>Собрать черновик {cur.mode === "ppp" ? "заявки ГЧП" : "техзадания для тендера"}</button>
              {ai.id === cur.id && ai.kind === "tender" && <div className="ops-ai">{ai.busy ? "Собираю черновик…" : ai.text}{!ai.busy && <button className="ops-copy" onClick={() => navigator.clipboard?.writeText(ai.text)}>Скопировать</button>}</div>}
            </div>
            <div>
              <div className="tw-lab">Вердикт · правовая основа</div>
              <div className="ops-verdict">Решает код по цифрам ({res.score >= 75 ? "рекомендуем строить" : res.score >= 50 ? "строить после уточнения данных" : "не рекомендуем в этой точке"}), объясняет AI, утверждает акимат.</div>
              <ul className="ops-laws">{laws.map((l) => <li key={l}>{l}</li>)}</ul>
              <div style={{ display: "flex", gap: 6 }}><input className="ops-law-in" placeholder="Добавить статью, например: ст. 224 …" value={extraLaw} onChange={(e) => setExtraLaw(e.target.value)} /><button className="ops-ghost" onClick={() => { if (extraLaw.trim()) { upd({ laws: [...(cur.laws || []), extraLaw.trim()] }); setExtraLaw(""); } }}>+</button></div>
              <div style={{ font: "500 9px/1.6 ui-monospace,Menlo,monospace", color: "#6F6F69", marginTop: 6 }}>СТАТЬИ ПОДБИРАЕТ И ПРОВЕРЯЕТ ЮРИСТ АКИМАТА</div>
            </div>
            <button className="ops-del" onClick={() => { setProjects((ps) => ps.filter((x) => x.id !== cur.id)); setSel(null); }}>Удалить объект</button>
          </>
        )}
      </aside>
    </>
  );
}
