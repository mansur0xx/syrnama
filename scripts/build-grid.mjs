import fs from "node:fs";
import path from "node:path";

const CITY_CENTER = [44.8488, 65.5030];
const GRAPH_BBOX = { south: 44.828, west: 65.462, north: 44.886, east: 65.548 };

const STREETS_EW = [
  { ru: "ул. Әйтеке би", kk: "Әйтеке би к-сі" },
  { ru: "пр. Абая", kk: "Абай даңғылы" },
  { ru: "ул. Желтоксан", kk: "Желтоқсан к-сі" },
  { ru: "ул. Коркыт Ата", kk: "Қорқыт Ата к-сі" },
  { ru: "ул. Байтурсынова", kk: "Байтұрсынов к-сі" },
  { ru: "ул. Шернияза", kk: "Шернияз к-сі" },
  { ru: "ул. Толе би", kk: "Төле би к-сі" },
];

const STREETS_NS = [
  { ru: "пр. Назарбаева", kk: "Назарбаев даңғылы" },
  { ru: "ул. Жібек жолы", kk: "Жібек жолы к-сі" },
  { ru: "ул. Бөкейхана", kk: "Бөкейхан к-сі" },
  { ru: "ул. Казыбек би", kk: "Қазыбек би к-сі" },
  { ru: "ул. Сырдарья", kk: "Сырдария к-сі" },
  { ru: "ул. Муратбаева", kk: "Мұратбаев к-сі" },
  { ru: "ул. Токмагамбетова", kk: "Тоқмағамбетов к-сі" },
  { ru: "ул. Есенова", kk: "Есенов к-сі" },
  { ru: "ул. Султана Бейбарыса", kk: "Сұлтан Бейбарыс к-сі" },
];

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
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * s2 * s2)));
}
const round6 = (x) => Math.round(x * 1e6) / 1e6;
const round2 = (x) => Math.round(x * 100) / 100;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

const ROWS = 9;
const COLS = 11;
const nodes = [];
const nodeGrid = [];

for (let r = 0; r < ROWS; r++) {
  nodeGrid[r] = [];
  const lat = round6(GRAPH_BBOX.south + 0.004 + (r / (ROWS - 1)) * (GRAPH_BBOX.north - GRAPH_BBOX.south - 0.008));
  for (let c = 0; c < COLS; c++) {
    const lng = round6(GRAPH_BBOX.west + 0.004 + (c / (COLS - 1)) * (GRAPH_BBOX.east - GRAPH_BBOX.west - 0.008));
    const id = `n${r * COLS + c}`;
    const node = { id, ll: [lat, lng], signal: false, deg: 0 };
    nodes.push(node);
    nodeGrid[r][c] = node;
  }
}

const edges = [];
const majorInc = new Map();
const baseByCls = { primary: 0.62, secondary: 0.52, tertiary: 0.40 };

function addEdge(aNode, bNode, cls, name) {
  const id = `e${edges.length}`;
  const lengthM = Math.round(haversineM(aNode.ll, bNode.ll));
  const mid = [(aNode.ll[0] + bNode.ll[0]) / 2, (aNode.ll[1] + bNode.ll[1]) / 2];
  const dCenter = haversineM(mid, CITY_CENTER);
  const centerBoost = 0.15 * Math.max(0, 1 - dCenter / 2500);
  const noise = ((hash(id) % 1000) / 1000 - 0.5) * 0.10;
  const baseVC = clamp(round2(baseByCls[cls] + centerBoost + noise), 0.15, 0.95);
  const lanes = cls === "tertiary" ? 1 : 2;
  const speedKmh = cls === "tertiary" ? 50 : 60;
  edges.push({
    id, a: aNode.id, b: bNode.id, name, cls, lengthM, lanes, speedKmh, baseVC, oneway: false,
    geom: [aNode.ll, bNode.ll],
  });
  aNode.deg++;
  bNode.deg++;
  if (cls === "primary" || cls === "secondary") {
    majorInc.set(aNode.id, (majorInc.get(aNode.id) || 0) + 1);
    majorInc.set(bNode.id, (majorInc.get(bNode.id) || 0) + 1);
  }
}

for (let r = 0; r < ROWS; r++) {
  const cls = r % 3 === 1 ? "primary" : r % 2 === 0 ? "secondary" : "tertiary";
  const name = STREETS_EW[r % STREETS_EW.length];
  for (let c = 0; c < COLS - 1; c++) addEdge(nodeGrid[r][c], nodeGrid[r][c + 1], cls, name);
}
for (let c = 0; c < COLS; c++) {
  const cls = c % 3 === 1 ? "primary" : c % 2 === 0 ? "secondary" : "tertiary";
  const name = STREETS_NS[c % STREETS_NS.length];
  for (let r = 0; r < ROWS - 1; r++) addEdge(nodeGrid[r][c], nodeGrid[r + 1][c], cls, name);
}

for (const n of nodes) {
  n.signal = n.deg >= 3 && (majorInc.get(n.id) || 0) >= 2;
}

const today = new Date().toISOString().slice(0, 10);
const outPath = path.join(process.cwd(), "lib", "sim", "data", "graph.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({ version: `grid-${today}`, bbox: GRAPH_BBOX, nodes, edges }));
console.log(`Fallback grid built: ${nodes.length} nodes, ${edges.length} edges, ${nodes.filter(n => n.signal).length} signals`);
