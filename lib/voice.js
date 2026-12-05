// School site choice: code score (planner) + residents' votes (weight 30%).
import { defaults, compute, fmtT } from "./planner";
import { DISTRICTS } from "./geo";

export const VOTE_WEIGHT = 0.3;
export const SITES = ["saulet", "shugyla", "akmeshit"].map((id, i) => {
  const d = DISTRICTS.find((x) => x.id === id), p = [d.lng, d.lat];
  const inputs = defaults("school", p), r = compute("school", inputs);
  return { id, name: d.ru, p, inputs, r, costText: fmtT(r.cost) };
});
const D = (id) => DISTRICTS.find((x) => x.id === id).ru;
const YN = [{ id: "yes", t: "Да" }, { id: "no", t: "Нет" }, { id: "unsure", t: "Не знаю" }];
// "school" feeds the final score (30% weight). The rest are opinion polls shown to the akimat.
export const QUESTIONS = [
  { id: "school", tag: "ВЛИЯЕТ НА ВЕРДИКТ", q: "В каком микрорайоне строить новую школу?", note: "Три района, где по расчёту модели не хватает школьных мест.", opts: SITES.map((s) => ({ id: s.id, t: s.name })) },
  { id: "corridor", tag: "ВЛИЯЕТ НА ВЕРДИКТ", q: "Включать AI-коридор для скорой на главных улицах, даже если поперечные машины будут ждать дольше?", opts: YN },
  { id: "clinic", q: "Где нужна новая поликлиника?", opts: ["shugyla", "akmeshit", "leftbank", "kb", "bereke"].map((id) => ({ id, t: D(id) })) },
  { id: "first", q: "Что городу починить в первую очередь?", opts: [["roads", "Дороги и ямы"], ["water", "Водопровод и канализация"], ["light", "Освещение улиц и дворов"], ["yards", "Дворы и детские площадки"], ["heat", "Отопление"]].map(([id, t]) => ({ id, t })) },
  { id: "ems", q: "Как быстро к вам обычно приезжает скорая?", opts: [["u10", "До 10 минут"], ["m20", "10–20 минут"], ["o20", "Больше 20 минут"], ["never", "Не вызывали"]].map(([id, t]) => ({ id, t })) },
  { id: "class", q: "Сколько детей в классе, где учится ваш ребёнок?", opts: [["u25", "До 25"], ["m35", "25–35"], ["o35", "Больше 35"], ["none", "Нет детей школьного возраста"]].map(([id, t]) => ({ id, t })) },
  { id: "flood", q: "Чувствуете ли вы себя в безопасности при паводке на Сырдарье?", opts: [["yes", "Да, всё под контролем"], ["part", "Частично, нужны дамбы и оповещение"], ["no", "Нет, нужны срочные меры"]].map(([id, t]) => ({ id, t })) },
  { id: "park", q: "Нужен ли новый парк на набережной Сырдарьи?", opts: [{ id: "yes", t: "Да, нужен" }, { id: "no", t: "Нет, лучше потратить на другое" }, { id: "unsure", t: "Не знаю" }] },
  { id: "mall", q: "Нужен ли ещё один торговый центр?", opts: [{ id: "yes", t: "Да" }, { id: "no", t: "Нет, достаточно" }, { id: "park", t: "Лучше парк или спорткомплекс" }] },
  { id: "bus", q: "Как вы чаще всего ездите по городу?", opts: [["car", "На своей машине"], ["bus", "На автобусе"], ["taxi", "На такси"], ["walk", "Пешком или на велосипеде"]].map(([id, t]) => ({ id, t })) },
];
export const TOPICS = [["school", "Школы"], ["clinic", "Поликлиники и скорая"], ["roads", "Дороги и транспорт"], ["flood", "Сырдарья и паводок"], ["other", "Другое"]];
export function finalScores(votes) {
  const tot = SITES.reduce((s, x) => s + (votes[x.id] || 0), 0) || 1;
  return SITES.map((s) => { const share = (votes[s.id] || 0) / tot; return { ...s, share, final: Math.round((1 - VOTE_WEIGHT) * s.r.score + VOTE_WEIGHT * share * 100) }; }).sort((a, b) => b.final - a.final);
}
