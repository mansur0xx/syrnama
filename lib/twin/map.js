"use client";
// Dark real map of Kyzylorda: MapLibre GL + OpenStreetMap vector tiles (OpenFreeMap, no key).
// We load the open "liberty" style and repaint every layer black/graphite ourselves,
// so the look does not depend on a third-party dark style.
import maplibregl from "maplibre-gl";

export const KZO = { center: [65.5030, 44.8488], bounds: [[65.40, 44.78], [65.62, 44.92]] };
export const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
export const SRC = "openmaptiles";
export const ACC = "#FF4D1F";

const C = {
  bg: "#0A0A0A", land: "#101010", park: "#0F1511", water: "#0D1B22", waterLine: "#16323D",
  major: "#3B3B38", minor: "#252523", casing: "#0A0A0A", rail: "#1E1E1C", text: "#8E8E87", halo: "#0A0A0A",
};

function paint(map, id, prop, val) { try { map.setPaintProperty(id, prop, val); } catch {} }
function layout(map, id, prop, val) { try { map.setLayoutProperty(id, prop, val); } catch {} }

export function darken(map) {
  for (const l of map.getStyle().layers) {
    const id = l.id, s = id.toLowerCase();
    if (l.type === "background") paint(map, id, "background-color", C.bg);
    else if (l.type === "fill") {
      const col = /water|ocean|river|lake/.test(s) ? C.water : /park|grass|wood|forest|landcover|green|cemetery|pitch/.test(s) ? C.park : C.land;
      paint(map, id, "fill-color", col); paint(map, id, "fill-outline-color", col);
      if (/building/.test(s)) paint(map, id, "fill-color", "#161616");
    } else if (l.type === "line") {
      if (/water|river|stream|canal/.test(s)) paint(map, id, "line-color", C.waterLine);
      else if (/casing/.test(s)) paint(map, id, "line-color", C.casing);
      else if (/rail|transit/.test(s)) paint(map, id, "line-color", C.rail);
      else if (/boundary|admin/.test(s)) { paint(map, id, "line-color", "#2A2A28"); }
      else if (/motorway|trunk|primary|secondary/.test(s)) paint(map, id, "line-color", C.major);
      else paint(map, id, "line-color", C.minor);
    } else if (l.type === "symbol") {
      paint(map, id, "text-color", C.text); paint(map, id, "text-halo-color", C.halo); paint(map, id, "text-halo-width", 1.2);
      paint(map, id, "icon-opacity", 0.0);
      if (/poi|housenumber|shield|oneway/.test(s)) layout(map, id, "visibility", "none");
    } else if (l.type === "fill-extrusion") {
      layout(map, id, "visibility", "none"); // replaced by our own building layer below
    }
  }
}

export function addBuildings(map) {
  if (map.getLayer("syr-b3d")) return;
  map.addLayer({
    id: "syr-b3d", type: "fill-extrusion", source: SRC, "source-layer": "building", minzoom: 13,
    paint: {
      "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, "#1A1A19", 12, "#24241F", 30, "#30302B", 60, "#3E3D37"],
      "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
      "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
      "fill-extrusion-opacity": 0.95,
    },
  });
}

// Creates the map; resolves when style + buildings are ready.
export function createDarkMap(container, opts = {}) {
  const map = new maplibregl.Map({
    container, style: STYLE_URL, center: KZO.center, zoom: 14.4, pitch: 58, bearing: -24,
    maxBounds: KZO.bounds, minZoom: 12, maxZoom: 18.5, antialias: true, attributionControl: { compact: true },
    ...opts,
  });
  const ready = new Promise((res) => {
    map.on("load", () => { darken(map); addBuildings(map); res(map); });
  });
  return { map, ready };
}

export { maplibregl };
