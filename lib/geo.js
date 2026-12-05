// Gazetteer of Kyzylorda: districts / microdistricts with APPROXIMATE centre coordinates.
// Used to turn an address that AI extracted from free text into a point on the map.
export const CITY_CENTER = [44.8488, 65.5030];

export const DISTRICTS = [
  { id: "center",   ru: "Центр (пл. Ақмешіт)", kk: "Орталық (Ақмешіт алаңы)", lat: 44.8460, lng: 65.5050, keys: ["центр", "орталық", "площад", "алаң", "акорда", "ақорда"] },
  { id: "vokzal",   ru: "Район вокзала",        kk: "Вокзал маңы",            lat: 44.8565, lng: 65.5115, keys: ["вокзал", "станци", "бекет"] },
  { id: "shugyla",  ru: "мкр Шұғыла",           kk: "Шұғыла ш/а",             lat: 44.8710, lng: 65.5000, keys: ["шугыл", "шұғыл"] },
  { id: "akmeshit", ru: "мкр Ақмешіт",          kk: "Ақмешіт ш/а",            lat: 44.8650, lng: 65.5230, keys: ["акмешит", "ақмешіт", "ак мешит"] },
  { id: "saulet",   ru: "мкр Саулет",           kk: "Сәулет ш/а",             lat: 44.8615, lng: 65.4870, keys: ["саулет", "сәулет"] },
  { id: "merey",    ru: "мкр Мерей",            kk: "Мерей ш/а",              lat: 44.8755, lng: 65.5200, keys: ["мерей"] },
  { id: "aray",     ru: "мкр Арай",             kk: "Арай ш/а",               lat: 44.8805, lng: 65.4900, keys: ["арай"] },
  { id: "bereke",   ru: "мкр Береке",           kk: "Береке ш/а",             lat: 44.8580, lng: 65.4700, keys: ["береке"] },
  { id: "titova",   ru: "Посёлок Титова",       kk: "Титов кенті",            lat: 44.8500, lng: 65.5320, keys: ["титов"] },
  { id: "kb",       ru: "Район КБ",             kk: "КБ ауданы",              lat: 44.8380, lng: 65.4800, keys: ["кб", "кирпич"] },
  { id: "nauryz",   ru: "мкр Наурыз",           kk: "Наурыз ш/а",             lat: 44.8820, lng: 65.5350, keys: ["наурыз"] },
  { id: "akzharma", ru: "Ақжарма",              kk: "Ақжарма",                lat: 44.8650, lng: 65.5520, keys: ["акжарм", "ақжарм"] },
  { id: "leftbank", ru: "Левобережье",          kk: "Сол жағалау",            lat: 44.8270, lng: 65.5250, keys: ["левобереж", "сол жағалау", "левый берег", "жана кала", "жаңа қала"] },
  { id: "kyzylzharma", ru: "Қызылжарма",        kk: "Қызылжарма",             lat: 44.8300, lng: 65.4400, keys: ["кызылжарм", "қызылжарм"] },
  { id: "tasbogot", ru: "Тасбөгет",             kk: "Тасбөгет кенті",         lat: 44.7750, lng: 65.5450, keys: ["тасбугет", "тасбөгет", "тасбогет", "тасбоget"] },
  { id: "belkol",   ru: "Белкөл",               kk: "Белкөл кенті",           lat: 44.8100, lng: 65.3700, keys: ["белколь", "белкөл", "белкол"] },
];

// Streets -> nearest district (approximate) and a small offset so points do not overlap
export const STREETS = [
  { ru: "ул. Әйтеке би", keys: ["айтеке", "әйтеке"], d: "center", o: [0.001, -0.002] },
  { ru: "ул. Желтоқсан", keys: ["желтоксан", "желтоқсан"], d: "center", o: [0.003, 0.003] },
  { ru: "пр. Абая", keys: ["абай", "абая"], d: "vokzal", o: [-0.003, -0.004] },
  { ru: "ул. Токмаганбетова", keys: ["токмаган", "тоқмаған"], d: "center", o: [-0.002, 0.004] },
  { ru: "ул. Бөкейхана", keys: ["бокейхан", "бөкейхан"], d: "akmeshit", o: [-0.003, -0.002] },
  { ru: "ул. Қорқыт Ата", keys: ["коркыт", "қорқыт"], d: "center", o: [-0.001, -0.004] },
  { ru: "ул. Жанқожа батыра", keys: ["жанкож", "жанқож"], d: "vokzal", o: [0.002, 0.004] },
  { ru: "ул. Мұстафа Шоқай", keys: ["шокай", "шоқай"], d: "saulet", o: [0.002, 0.003] },
  { ru: "ул. Әуезова", keys: ["ауэзов", "әуезов"], d: "shugyla", o: [-0.003, 0.002] },
  { ru: "ул. Сұлтан Бейбарыс", keys: ["бейбарыс"], d: "merey", o: [-0.002, -0.003] },
  { ru: "ул. Иманжүсіп", keys: ["иманжус", "иманжүс"], d: "titova", o: [0.002, -0.003] },
  { ru: "ул. Абылай хана", keys: ["абылай"], d: "kb", o: [0.003, 0.002] },
  { ru: "ул. Төле би", keys: ["толе би", "төле би"], d: "bereke", o: [0.002, 0.003] },
  { ru: "ул. Бейбітшілік", keys: ["бейбитшил", "бейбітшіл"], d: "akzharma", o: [-0.002, -0.004] },
  { ru: "ул. Шернияза", keys: ["шернияз"], d: "aray", o: [-0.002, 0.003] },
  { ru: "ул. Батырбаева", keys: ["батырбаев"], d: "kyzylzharma", o: [0, 0] },
  { ru: "ул. Абенова", keys: ["абенов", "әбенов"], d: "kyzylzharma", o: [0.003, 0.004] },
  { ru: "ул. Досхожина", keys: ["досхожин", "досқожин"], d: "kyzylzharma", o: [-0.003, 0.003] },
  { ru: "ул. Сексенбаева", keys: ["сексенбаев"], d: "kyzylzharma", o: [0.002, -0.004] },
  { ru: "набережная Сырдарьи", keys: ["набережн", "жағалау", "сырдар"], d: "leftbank", o: [0.004, -0.004] },
];

const norm = (s) => (s || "").toLowerCase().replace(/ё/g, "е");

export function districtById(id) {
  return DISTRICTS.find((d) => d.id === id) || null;
}

function jitter(seed, amp = 0.0025) {
  let h = 0;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) | 0;
  const r1 = ((h & 0xffff) / 0xffff - 0.5) * 2;
  const r2 = (((h >>> 16) & 0xffff) / 0xffff - 0.5) * 2;
  return [r1 * amp, r2 * amp];
}

// Find a point for free-text address. Returns {lat,lng,district,precision}
export function geocode(text, seed = "") {
  const t = norm(text);
  for (const s of STREETS) {
    if (s.keys.some((k) => t.includes(k))) {
      const d = districtById(s.d);
      const j = jitter(seed + t, 0.0012);
      return { lat: d.lat + s.o[0] + j[0], lng: d.lng + s.o[1] + j[1], district: d.id, street: s.ru, precision: "street" };
    }
  }
  for (const d of DISTRICTS) {
    if (d.keys.some((k) => t.includes(k))) {
      const j = jitter(seed + t);
      return { lat: d.lat + j[0], lng: d.lng + j[1], district: d.id, precision: "district" };
    }
  }
  const j = jitter(seed + t, 0.004);
  return { lat: CITY_CENTER[0] + j[0], lng: CITY_CENTER[1] + j[1], district: "center", precision: "city" };
}

export function nearestDistrict(lat, lng) {
  let best = DISTRICTS[0], bd = Infinity;
  for (const d of DISTRICTS) {
    const dd = (d.lat - lat) ** 2 + ((d.lng - lng) * 0.71) ** 2;
    if (dd < bd) { bd = dd; best = d; }
  }
  return best.id;
}

export function distM(a, b) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Flood-risk zones along the Syrdarya (illustrative demo zones, not official data).
// base = how many cm above the alert level the zone starts to flood.
export const FLOOD_ZONES = [
  { id: "z1", ru: "Тасбөгет, прибрежная часть", kk: "Тасбөгет, жағалау бөлігі", lat: 44.7800, lng: 65.5350, r: 1100, threshold: 0, people: 4200 },
  { id: "z2", ru: "Левобережье, дачи", kk: "Сол жағалау, саяжайлар", lat: 44.8230, lng: 65.5450, r: 900, threshold: 20, people: 1800 },
  { id: "z3", ru: "Белкөл, низина", kk: "Белкөл, ойпаң", lat: 44.8060, lng: 65.3850, r: 1200, threshold: 35, people: 3100 },
  { id: "z4", ru: "Қызылжарма, береговая линия", kk: "Қызылжарма, жағалау", lat: 44.8250, lng: 65.4500, r: 800, threshold: 50, people: 2400 },
  { id: "z5", ru: "Набережная, частный сектор", kk: "Жағалау, жеке сектор", lat: 44.8340, lng: 65.5100, r: 700, threshold: 70, people: 2900 },
];
