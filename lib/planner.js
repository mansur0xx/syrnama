// Planner for new city objects (admin only). Pure code: every number is computed here from
// editable inputs; Claude only explains them. Defaults are estimates and are marked as such.

export const TYPES = {
  school: { name: "Школа", short: "ШКОЛА", color: "#F59E0B" },
  clinic: { name: "Поликлиника", short: "ПОЛИКЛИНИКА", color: "#60A5FA" },
  housing: { name: "Жилой дом", short: "ЖИЛОЙ ДОМ", color: "#E5E4DF" },
  mall: { name: "ТРЦ", short: "ТРЦ", color: "#C084FC" },
};

const CENTER = [65.5030, 44.8488];
const R = 6371000, rad = Math.PI / 180;
export function distM(a, b) { const x = (b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad), y = (b[1] - a[1]) * rad; return Math.sqrt(x * x + y * y) * R; }
const snap = (v, steps) => steps.find((s) => s >= v) ?? steps[steps.length - 1];
const r0 = (v) => Math.round(v), r10 = (v) => Math.round(v / 10) * 10, r100 = (v) => Math.round(v / 100) * 100;

// people per km² falls from the centre to the edge (estimate, editable through "residents")
export function densityAt(p) { const d = distM(p, CENTER) / 1000; return Math.round(2200 + 7800 * Math.exp(-d / 1.8)); }
export function residentsAround(p, radiusKm) { return r100(densityAt(p) * Math.PI * radiusKm * radiusKm * 0.55); } // 55%: built-up share

// Input schema per type: key, label, unit, default(p, ctx), step, note
export const INPUTS = {
  school: [
    ["residents", "Жителей в зоне 1,5 км", "чел.", (p) => residentsAround(p, 1.5), 500, "оценка по плотности, уточните по данным акимата"],
    ["childShare", "Доля детей 6–17 лет", "%", () => 22, 0.5, "молодая демография области, оценка"],
    ["existingSeats", "Мест в школах рядом", "мест", (p, c) => r100(c.residents * c.childShare / 100 * 0.82), 100, "оценка: сейчас дефицит около 18%"],
    ["seats", "Проект: мест", "мест", null, 300, "AI предлагает, можно изменить"],
    ["costPerSeat", "Цена 1 места", "млн ₸", () => 9, 0.5, "ориентир по типовым школам РК, уточняется по смете"],
  ],
  clinic: [
    ["residents", "Жителей в зоне 2 км", "чел.", (p) => residentsAround(p, 2), 500, "оценка по плотности"],
    ["norm", "Посещений в смену на 1000 жит.", "пос.", () => 18.2, 0.5, "градостроительная норма, оценка"],
    ["existingVisits", "Мощность поликлиник рядом", "пос./смену", (p, c) => r10(c.residents / 1000 * c.norm * 0.62), 10, "оценка"],
    ["capacity", "Проект: посещений в смену", "пос.", null, 50, "AI предлагает, можно изменить"],
    ["costPerM2", "Цена 1 м² с оборудованием", "тыс. ₸", () => 540, 10, "оценка для медобъектов, уточняется по смете"],
  ],
  housing: [
    ["floors", "Этажей", "эт.", () => 9, 1, ""],
    ["sections", "Подъездов", "шт.", () => 3, 1, ""],
    ["perFloor", "Квартир на этаже подъезда", "шт.", () => 4, 1, ""],
    ["aptArea", "Средняя квартира", "м²", () => 64, 1, ""],
    ["perApt", "Жителей в квартире", "чел.", () => 3.6, 0.1, "семьи в Кызылорде крупнее средних, оценка"],
    ["costPerM2", "Цена 1 м² (общей площади)", "тыс. ₸", () => 290, 10, "оценка для региона, уточняется по смете"],
    ["schoolFree", "Свободных мест в школах рядом", "мест", () => 120, 10, "оценка, уточнить в отделе образования"],
  ],
  mall: [
    ["residents", "Жителей города в зоне 5 км", "чел.", (p) => Math.min(330000, residentsAround(p, 5)), 1000, "оценка"],
    ["glaPerRes", "Спрос торговых площадей", "м²/жит.", () => 0.42, 0.01, "оценка для городов 300 тыс."],
    ["existingGla", "Уже есть ТРЦ в зоне", "м²", () => 70000, 1000, "оценка, уточнить"],
    ["gla", "Проект: арендная площадь", "м²", null, 1000, "AI предлагает, можно изменить"],
    ["costPerM2", "Цена 1 м² (общей площади)", "тыс. ₸", () => 350, 10, "оценка, уточняется по смете"],
  ],
};

export function defaults(type, p) {
  const c = {};
  for (const [k, , , f] of INPUTS[type]) if (f) c[k] = f(p, c);
  c[INPUTS[type].find((x) => !x[3])?.[0]] = undefined;
  const rec = recommend(type, c);
  for (const k in rec) if (c[k] === undefined) c[k] = rec[k];
  return c;
}

export function recommend(type, c) {
  if (type === "school") { const kids = c.residents * c.childShare / 100; const def = Math.max(0, kids - c.existingSeats); return { seats: snap(def * 0.92, [300, 600, 900, 1200, 1500, 2000, 2500]) }; }
  if (type === "clinic") { const need = c.residents / 1000 * c.norm; const def = Math.max(0, need - c.existingVisits); return { capacity: snap(def, [100, 150, 250, 350, 500, 750, 1000]) }; }
  if (type === "mall") { const free = Math.max(0, c.residents * c.glaPerRes - c.existingGla); return { gla: Math.max(8000, Math.min(60000, Math.round(free / 2 / 1000) * 1000)) }; }
  return {};
}

const fmtN = (v) => Math.round(v).toLocaleString("ru-RU");
export const fmtT = (mlnT) => (mlnT >= 1000 ? (mlnT / 1000).toFixed(2).replace(".", ",") + " млрд ₸" : fmtN(mlnT) + " млн ₸");

// Main calculation. Returns headline, outputs, cost (млн ₸), months, floors, footprint (м²), score, warnings.
export function compute(type, c) {
  const out = [], warn = []; let cost = 0, months = 0, floors = 3, area = 0, head = "", score = 50, why = "";
  if (type === "school") {
    const kids = c.residents * c.childShare / 100, def = kids - c.existingSeats, rec = recommend(type, c).seats;
    const loadBefore = kids / Math.max(1, c.existingSeats), loadAfter = kids / Math.max(1, c.existingSeats + c.seats);
    floors = c.seats <= 600 ? 3 : 4; area = c.seats * 14; cost = c.seats * c.costPerSeat; months = r0(12 + c.seats / 150);
    head = fmtN(c.seats) + " мест"; why = "Детей 6–17 лет в зоне: " + fmtN(kids) + ", мест рядом: " + fmtN(c.existingSeats) + ".";
    out.push(["Детей 6–17 лет в зоне", fmtN(kids)], ["Дефицит мест сейчас", def > 0 ? fmtN(def) : "нет"], ["AI рекомендует", fmtN(rec) + " мест"],
      ["Загрузка школ района", Math.round(loadBefore * 100) + "% → " + Math.round(loadAfter * 100) + "%"], ["Учителей нужно", "≈ " + fmtN(c.seats / 12)],
      ["Классов (по 25)", fmtN(c.seats / 25)], ["Площадь здания", fmtN(area) + " м²"], ["Утренний пик", "+" + fmtN(c.seats * 0.3) + " поездок авто"]);
    score = Math.max(5, Math.min(98, Math.round(40 + (loadBefore - 1) * 160)));
    if (def <= 0) warn.push("Дефицита мест нет: школа здесь будет недозагружена.");
    if (c.seats > def + 400 && def > 0) warn.push("Проект больше дефицита на " + fmtN(c.seats - def) + " мест.");
    if (c.seats < def) warn.push("Проект закрывает дефицит не полностью: останется " + fmtN(def - c.seats) + " детей без места.");
    if (loadAfter < 0.85) warn.push("После открытия школы района заполнены меньше чем на 85%.");
  } else if (type === "clinic") {
    const need = c.residents / 1000 * c.norm, def = need - c.existingVisits, rec = recommend(type, c).capacity;
    area = c.capacity * 20; floors = c.capacity <= 250 ? 3 : c.capacity <= 500 ? 4 : 5; cost = area * c.costPerM2 / 1000; months = r0(12 + c.capacity / 120);
    const doctors = c.capacity * 2 / 25;
    head = fmtN(c.capacity) + " посещений в смену"; why = "Нужно " + fmtN(need) + " посещений в смену, есть " + fmtN(c.existingVisits) + ".";
    out.push(["Потребность района", fmtN(need) + " пос./смену"], ["Дефицит сейчас", def > 0 ? fmtN(def) : "нет"], ["AI рекомендует", fmtN(rec) + " пос./смену"],
      ["Врачей (2 смены)", "≈ " + fmtN(doctors)], ["Медсестёр", "≈ " + fmtN(doctors * 2)], ["Прикреплённых жителей", "≈ " + fmtN(c.capacity / c.norm * 1000)],
      ["Площадь здания", fmtN(area) + " м²"], ["Парковка", fmtN(c.capacity * 0.15) + " мест"]);
    score = Math.max(5, Math.min(98, Math.round(35 + (def / Math.max(1, need)) * 160)));
    if (def <= 0) warn.push("Мощности рядом хватает: поликлиника продублирует существующие.");
    if (c.capacity > def * 1.5 && def > 0) warn.push("Проект заметно больше дефицита района.");
    warn.push("Главный риск — кадры: без " + fmtN(doctors) + " врачей здание простоит пустым.");
  } else if (type === "housing") {
    const apts = c.floors * c.sections * c.perFloor, living = apts * c.aptArea, gba = living / 0.75, res = apts * c.perApt;
    const kids = res * 0.22, pre = res * 0.09; area = gba; floors = c.floors; cost = gba * c.costPerM2 / 1000; months = r0(10 + c.floors * 1.1);
    const lack = Math.max(0, kids - c.schoolFree);
    head = fmtN(apts) + " квартир · " + fmtN(res) + " жителей"; why = "Новых школьников: " + fmtN(kids) + ", свободных мест рядом: " + fmtN(c.schoolFree) + ".";
    out.push(["Квартир", fmtN(apts)], ["Новых жителей", fmtN(res)], ["Школьников 6–17 лет", fmtN(kids)], ["Детей в садик (1–5)", fmtN(pre)],
      ["Не хватит мест в школах", lack ? fmtN(lack) : "хватит"], ["Парковка по норме", fmtN(apts * 0.5) + " мест"], ["Вода", fmtN(res * 0.2) + " м³/сутки"], ["Общая площадь", fmtN(gba) + " м²"]);
    score = Math.max(5, Math.min(95, Math.round(70 - lack / 6 - Math.max(0, c.floors - 12) * 3)));
    if (lack > 0) warn.push("Дому нужно ещё " + fmtN(lack) + " мест в школах: утверждать вместе со школой или пристройкой.");
    if (pre > 40) warn.push("Нужен детсад минимум на " + fmtN(pre) + " мест.");
    if (c.floors > 12) warn.push("Выше 12 этажей: проверьте давление воды и подъезд пожарных машин.");
  } else if (type === "mall") {
    const demand = c.residents * c.glaPerRes, free = demand - c.existingGla, rec = recommend(type, c).gla, gba = c.gla / 0.7;
    area = gba; floors = c.gla <= 20000 ? 2 : 3; cost = gba * c.costPerM2 / 1000; months = r0(14 + c.gla / 5000);
    head = fmtN(c.gla) + " м² аренды"; why = "Спрос зоны " + fmtN(demand) + " м², уже есть " + fmtN(c.existingGla) + " м².";
    out.push(["Спрос на площади", fmtN(demand) + " м²"], ["Свободный спрос", free > 0 ? fmtN(free) + " м²" : "нет"], ["AI рекомендует", fmtN(rec) + " м²"],
      ["Рабочих мест", "≈ " + fmtN(c.gla / 35)], ["Посетителей в выходной", "≈ " + fmtN(c.gla * 0.6)], ["Парковка", fmtN(c.gla / 100 * 4) + " мест"],
      ["Общая площадь", fmtN(gba) + " м²"], ["Трафик рядом в выходные", "+" + Math.round(c.gla / 2000) + "%"]);
    score = Math.max(5, Math.min(90, Math.round(30 + (free / Math.max(1, demand)) * 120)));
    if (free <= 0) warn.push("Свободного спроса нет: ТРЦ будет отнимать посетителей у существующих.");
    if (c.gla > free && free > 0) warn.push("Площадь больше свободного спроса на " + fmtN(c.gla - free) + " м².");
    warn.push("Объект коммерческий: лучше частный инвестор или ГЧП, а не бюджет.");
  }
  const footprint = area / floors;
  return { head, why, out: out.map(([k, v]) => ({ k, v })), cost, months, floors, area, footprint, score, warn };
}

export const STAGES = [["Котлован", 0, 0.1, 0.06], ["Фундамент", 0.1, 0.22, 0.14], ["Каркас", 0.22, 0.6, 0.38], ["Стены", 0.6, 0.85, 0.24], ["Кровля и фасад", 0.85, 1, 0.18]];
export const spentShare = (p) => STAGES.reduce((s, [, a, b, w]) => s + w * Math.max(0, Math.min(1, (p - a) / (b - a))), 0);
