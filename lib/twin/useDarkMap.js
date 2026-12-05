"use client";
import { useEffect, useState } from "react";
import { createDarkMap, SRC } from "./map";

export function useDarkMap(ref, opts) {
  const [map, setMap] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!ref.current) return;
    let m;
    try {
      const r = createDarkMap(ref.current, opts);
      m = r.map;
      m.on("error", (e) => { if (String(e?.error?.message || "").match(/style|Failed to fetch/i)) setErr("Карта не загрузилась: проверьте интернет"); });
      r.ready.then(() => setMap(m));
    } catch (e) { setErr("Браузер не поддерживает WebGL"); }
    return () => { try { m && m.remove(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { map, err };
}

const ROAD = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service", "busway"]);

// Roads from the vector tiles that are loaded right now
export function readRoads(map) {
  const out = [];
  for (const f of map.querySourceFeatures(SRC, { sourceLayer: "transportation" })) {
    const cls = String(f.properties.class || "").replace("_construction", "");
    if (!ROAD.has(cls) || f.properties.brunnel === "tunnel") continue;
    const g = f.geometry;
    if (g.type === "LineString") out.push({ cls, coords: g.coordinates });
    else if (g.type === "MultiLineString") g.coordinates.forEach((c) => out.push({ cls, coords: c }));
  }
  return out;
}

// Hospitals from OpenStreetMap POIs in the loaded tiles
export function readHospitals(map) {
  const seen = new Map();
  for (const f of map.querySourceFeatures(SRC, { sourceLayer: "poi" })) {
    if (f.properties.class !== "hospital" || f.geometry.type !== "Point") continue;
    const p = f.geometry.coordinates;
    const name = f.properties["name:ru"] || f.properties.name || f.properties["name:kk"] || "Больница";
    const key = name + ":" + p[0].toFixed(3) + ":" + p[1].toFixed(3);
    if (!seen.has(key)) seen.set(key, { name, p, sub: f.properties.subclass || "" });
  }
  const all = [...seen.values()];
  const hosp = all.filter((h) => h.sub === "hospital");
  return hosp.length ? hosp : all;
}

export function tileZoom(map) { return Math.max(10, Math.min(14, Math.floor(map.getZoom()))); }
