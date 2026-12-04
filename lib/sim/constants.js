// SYRNAMA · Единые константы контракта v1 (источник правды для фронта и бекенда)

export const CITY_CENTER = [44.8488, 65.5030];
// Прямоугольник, внутри которого строим граф улиц (центр + ближайшие микрорайоны)
export const GRAPH_BBOX = { south: 44.828, west: 65.462, north: 44.886, east: 65.548 };
export const MAP_START = { center: [44.8560, 65.5040], zoom: 14 };

export const TRAFFIC = {
  night:  { mult: 0.45, label: { ru: "Ночь", kk: "Түн" } },
  normal: { mult: 1.00, label: { ru: "Обычный день", kk: "Қалыпты күн" } },
  peak:   { mult: 1.45, label: { ru: "Час пик", kk: "Қарбалас уақыт" } },
  jam:    { mult: 1.80, label: { ru: "Пробка / ЧП", kk: "Кептеліс / ТЖ" } },
};
export const DEFAULT_TRAFFIC = "peak";

export const STATIONS = [
  { id: "st1", name: { ru: "Станция скорой помощи (центр)", kk: "Жедел жәрдем станциясы (орталық)" }, ll: [44.8475, 65.5000] },
  { id: "st2", name: { ru: "Подстанция скорой, мкр Шұғыла", kk: "Жедел жәрдем қосалқы станциясы, Шұғыла" }, ll: [44.8700, 65.5020] },
];

export const HOSPITALS = [
  { id: "h1", name: { ru: "Областная многопрофильная больница", kk: "Облыстық көпбейінді аурухана" }, ll: [44.8530, 65.4950] },
  { id: "h2", name: { ru: "Городская больница", kk: "Қалалық аурухана" }, ll: [44.8420, 65.5150] },
];

export const INCIDENTS = [
  { id: "i1", ll: [44.8800, 65.4900], title: { ru: "ДТП, мкр Арай", kk: "Жол апаты, Арай ш/а" }, severity: "critical" },
  { id: "i2", ll: [44.8565, 65.5115], title: { ru: "Инфаркт, район вокзала", kk: "Инфаркт, вокзал маңы" }, severity: "critical" },
  { id: "i3", ll: [44.8580, 65.4700], title: { ru: "Травма ребёнка, мкр Береке", kk: "Бала жарақаты, Береке ш/а" }, severity: "urgent" },
  { id: "i4", ll: [44.8650, 65.5230], title: { ru: "Пожилой человек, мкр Ақмешіт", kk: "Қарт адам, Ақмешіт ш/а" }, severity: "urgent" },
];
export const DEMO_SCENARIO = { from: "st1", to: "i1", traffic: "peak", blocked: [] };

// Участки под застройку (демо-данные)
export const SITES = [
  {
    id: "s1",
    name: { ru: "Мкр Арай, пустырь у ул. Шернияза", kk: "Арай ш/а, Шернияз к-сі маңындағы бос жер" },
    ll: [44.8830, 65.4850],
    school: { name: { ru: "Школа №1 (демо)", kk: "№1 мектеп (демо)" }, capacity: 1200, enrolled: 1150 },
    water: { capacityM3: 9000, useM3: 7400 },
  },
  {
    id: "s2",
    name: { ru: "Мкр Береке, западная окраина", kk: "Береке ш/а, батыс шеті" },
    ll: [44.8590, 65.4680],
    school: { name: { ru: "Школа №2 (демо)", kk: "№2 мектеп (демо)" }, capacity: 1500, enrolled: 1020 },
    water: { capacityM3: 12000, useM3: 7800 },
  },
  {
    id: "s3",
    name: { ru: "Мкр Ақмешіт, у ул. Бөкейхана", kk: "Ақмешіт ш/а, Бөкейхан к-сі маңы" },
    ll: [44.8660, 65.5260],
    school: { name: { ru: "Школа №3 (демо)", kk: "№3 мектеп (демо)" }, capacity: 1000, enrolled: 1080 },
    water: { capacityM3: 8000, useM3: 7200 },
  },
];

export const BUILD_TYPES = {
  apartment: { label: { ru: "Многоэтажный ЖК (9 этажей)", kk: "Көпқабатты ТК (9 қабат)" }, defaultUnits: 400, residentsPerUnit: 3.2, peakTripsPerUnit: 0.45 },
  private:   { label: { ru: "Частные дома", kk: "Жеке үйлер" },                          defaultUnits: 80,  residentsPerUnit: 3.8, peakTripsPerUnit: 0.85 },
  mixed:     { label: { ru: "ЖК + магазины на 1 этаже", kk: "ТК + 1-қабатта дүкендер" },  defaultUnits: 300, residentsPerUnit: 3.2, peakTripsPerUnit: 0.60 },
};
export const UNITS_MIN = 20;
export const UNITS_MAX = 2000;

export const SIM = {
  // дороги
  LANE_CAPACITY_VPH: 900,       // эффективная пропускная способность полосы городской улицы со светофорами, авто/час
  SAT_FLOW_VPH: 1800,           // поток насыщения на полосу (для Вебстера)
  BPR_ALPHA: 0.15, BPR_BETA: 4, // формула BPR (US Bureau of Public Roads)
  VC_CAP: 1.5,                  // потолок отношения поток/пропускная способность
  // светофоры
  SIGNAL_CYCLE_SEC: 60,
  SIGNAL_SPLIT: 0.5,            // доля зелёного для направления «север-юг», остальное «восток-запад»
  LOST_TIME_SEC: 8,             // потерянное время цикла (Вебстер)
  QUEUE_SEC_PER_VC: 8,          // доп. задержка на разъезд очереди после красного, сек × v/c
  INTERSECTION_SLOW_SEC: 2,     // скорая притормаживает на каждом светофорном перекрёстке даже на зелёный
  // скорая
  AMB_SPEED_FACTOR: 1.25,       // со спецсигналом едет на 25% быстрее лимита (на свободной дороге)
  CORRIDOR_CLEAR: 0.5,          // в AI-режиме поток впереди скорой «расчищен»: v/c умножается на 0.5
  CORRIDOR_HOLD_SEC: 12,        // сколько секунд держим зелёный коридор на перекрёстке (поперечные стоят)
  TARGET_AMBULANCE_SEC: 600,    // целевое время доезда, параметр демо (10 мин)
  CALLS_PER_DAY: 180,           // вызовов скорой в день по городу, параметр демо
  CRITICAL_SHARE: 0.3,          // доля вызовов 1-й категории срочности, параметр демо
  // застройка
  WATER_M3_PER_PERSON_DAY: 0.22,// 220 л/чел/сутки
  SCHOOL_AGE_SHARE: 0.18,       // доля детей школьного возраста
  BUILD_DECAY_PER_HOP: 0.5,     // доп. трафик от ЖК затухает в 2 раза на каждом следующем перекрёстке
  // решения
  W_SIM: 0.7, W_PEOPLE: 0.3,    // вес симуляции и голоса жителей в итоговом балле
  STATUS_WARN: 85, STATUS_OVER: 100,
  PLAYBACK_SPEEDS: [5, 10, 20], DEFAULT_PLAYBACK: 10,
};

export const POLLS = [
  {
    id: "p_build",
    topic: "build",
    question: { ru: "Где построить новый ЖК на 400 квартир?", kk: "400 пәтерлік жаңа ТК-ны қай жерде салу керек?" },
    options: [
      { id: "s1", label: { ru: "Мкр Арай", kk: "Арай ш/а" }, seed: 212 },
      { id: "s2", label: { ru: "Мкр Береке", kk: "Береке ш/а" }, seed: 148 },
      { id: "s3", label: { ru: "Мкр Ақмешіт", kk: "Ақмешіт ш/а" }, seed: 265 },
    ],
  },
  {
    id: "p_street",
    topic: "street",
    question: { ru: "Что сделать с участком ул. Әйтеке би в центре?", kk: "Орталықтағы Әйтеке би көшесінің бөлігін не істеу керек?" },
    options: [
      { id: "parking",    label: { ru: "Парковка вдоль улицы", kk: "Көше бойы тұрақ" }, seed: 341 },
      { id: "pedestrian", label: { ru: "Пешеходная зона", kk: "Жаяу жүргіншілер аймағы" }, seed: 190 },
      { id: "lane",       label: { ru: "Дополнительная полоса", kk: "Қосымша жолақ" }, seed: 222 },
      { id: "keep",       label: { ru: "Оставить как есть", kk: "Өзгертпеу" }, seed: 61 },
    ],
  },
  {
    id: "p_corridor",
    topic: "ambulance",
    question: { ru: "Готовы подождать на перекрёстке до 15 секунд дольше, чтобы скорая доезжала быстрее?", kk: "Жедел жәрдем тезірек жетуі үшін қиылыста 15 секундқа дейін көбірек күтуге дайынсыз ба?" },
    options: [
      { id: "always",        label: { ru: "Да, для любого вызова", kk: "Иә, кез келген шақыру үшін" }, seed: 402 },
      { id: "critical_only", label: { ru: "Только для критических вызовов", kk: "Тек аса қауіпті шақырулар үшін" }, seed: 255 },
      { id: "none",          label: { ru: "Нет", kk: "Жоқ" }, seed: 77 },
    ],
  },
];

export const STREET_TARGET = { nameMatch: ["Әйтеке", "Айтеке"], fallbackCenter: [44.8470, 65.5030], radiusM: 450 };
export const STREET_OPTIONS = {
  parking:    { capacityMult: 0.75, closed: false, costMln: 45,  safety: 40, label: { ru: "Парковка вдоль улицы", kk: "Көше бойы тұрақ" } },
  pedestrian: { capacityMult: 0,    closed: true,  costMln: 120, safety: 90, label: { ru: "Пешеходная зона", kk: "Жаяу жүргіншілер аймағы" } },
  lane:       { capacityMult: 1.5,  closed: false, costMln: 380, safety: 45, label: { ru: "Дополнительная полоса", kk: "Қосымша жолақ" } },
  keep:       { capacityMult: 1.0,  closed: false, costMln: 0,   safety: 55, label: { ru: "Оставить как есть", kk: "Өзгертпеу" } },
};
export const STREET_WEIGHTS = { delay: 0.35, ambulance: 0.25, safety: 0.25, cost: 0.15 };

export const COLORS = {
  ai: "#16A34A",        // зелёный коридор / AI
  aiGlow: "#4ADE80",
  normal: "#6B7280",    // обычный режим
  conflict: "#DC2626",  // перегрузка, конфликтующие направления
  warn: "#F59E0B",
  signalGreen: "#22C55E", signalRed: "#EF4444",
  accent: "#FF4D1F",    // фирменный акцент главной страницы
};
