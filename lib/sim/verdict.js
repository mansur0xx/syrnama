import crypto from "node:crypto";
import {
  DEFAULT_TRAFFIC,
  INCIDENTS,
  SIM,
  SITES,
  STATIONS,
} from "./constants.js";
import { compareAmbulance, formatMmSs } from "./ambulance.js";
import { compareBuild } from "./build.js";
import { ApiError } from "./http.js";
import { getPollByTopic } from "./polls.js";
import { optimizeSignals } from "./signals.js";
import { compareStreet } from "./street.js";
import { buildExplanationTemplate } from "./templates.js";
import { explain } from "../llm.js";

const round1 = (x) => Math.round(x * 10) / 10;
const round2 = (x) => Math.round(x * 100) / 100;

const VERDICT_CACHE = (globalThis.__syrVerdictCache ||= new Map());
const CACHE_TTL_MS = 10 * 60 * 1000;

function normalizeWeights(weights, hasCitizens) {
  if (!hasCitizens) return { sim: 1, people: 0 };
  const s = Number(weights?.sim);
  const p = Number(weights?.people);
  if (Number.isFinite(s) && Number.isFinite(p) && s >= 0 && p >= 0 && s + p > 0) {
    return { sim: s / (s + p), people: p / (s + p) };
  }
  return { sim: SIM.W_SIM, people: SIM.W_PEOPLE };
}

function minMaxScore(val, minV, maxV, lowerBetter = true) {
  if (Math.abs(maxV - minV) < 1e-9) return 1;
  return lowerBetter ? (maxV - val) / (maxV - minV) : (val - minV) / (maxV - minV);
}

function formatCitizens(poll) {
  if (!poll) return null;
  const shares = poll.options.map((o) => ({
    optionId: o.id,
    label: o.label,
    pct: o.pct,
  }));
  let top = shares[0]?.optionId || null;
  let maxVotes = -1;
  for (const o of poll.options) {
    if (o.votes > maxVotes) {
      maxVotes = o.votes;
      top = o.id;
    }
  }
  return {
    pollId: poll.id,
    total: poll.total,
    seeded: poll.seeded,
    live: poll.live,
    shares,
    top,
  };
}

function shareMapFromPoll(poll) {
  const m = new Map();
  if (!poll || poll.total <= 0) return m;
  for (const o of poll.options) {
    m.set(o.id, o.votes / poll.total);
  }
  return m;
}

async function prepareBuild(params) {
  const type = params.type || "apartment";
  const traffic = params.traffic || DEFAULT_TRAFFIC;
  const comp = compareBuild({ type, units: params.units, traffic });
  const poll = await getPollByTopic("build");
  const citizens = formatCitizens(poll);
  const shares = shareMapFromPoll(poll);

  const scores = comp.results.map((r) => r.score);
  const minS = Math.min(...scores);
  const maxS = Math.max(...scores);

  const options = comp.results.map((r) => {
    const siteDef = SITES.find((s) => s.id === r.site);
    return {
      id: r.site,
      label: siteDef.name,
      metrics: [
        { key: "road", label: { ru: "Дороги", kk: "Жолдар" }, value: r.road.afterPct, unit: "%", better: "lower" },
        { key: "water", label: { ru: "Водопровод", kk: "Су құбыры" }, value: r.water.afterPct, unit: "%", better: "lower" },
        { key: "school", label: { ru: "Школа", kk: "Мектеп" }, value: r.school.afterPct, unit: "%", better: "lower" },
        { key: "ambulanceDelay", label: { ru: "Задержка скорой", kk: "Жедел жәрдем кідірісі" }, value: r.ambulance.delaySec, unit: "с", better: "lower" },
        { key: "ambulanceAfter", label: { ru: "Доезд скорой", kk: "Жедел жәрдем жетуі" }, value: r.ambulance.afterSec, unit: "с", better: "lower" },
      ],
      simScore: round2(minMaxScore(r.score, minS, maxS, true)),
      peopleShare: round2(shares.get(r.site) || 0),
      finalScore: 0,
      violations: r.violations,
      excluded: false,
    };
  });

  const topId = citizens?.top;
  const topRes = comp.results.find((r) => r.site === topId) || comp.results[0];
  const topSite = SITES.find((s) => s.id === topRes.site);
  const topPct = citizens?.shares.find((s) => s.optionId === topId)?.pct ?? 0;
  const bestSite = SITES.find((s) => s.id === comp.best);

  const problem = {
    title: {
      ru: `Где строить ЖК на ${comp.units} квартир`,
      kk: `${comp.units} пәтерлік ТК-ны қай жерде салу`,
    },
    facts: [
      {
        label: { ru: `Жители за ${topSite.name.ru}`, kk: `Тұрғындар ${topSite.name.kk} қолдайды` },
        value: `${topPct}%`,
      },
      {
        label: { ru: `Школа у ${topSite.name.ru}`, kk: `${topSite.name.kk} мектебі` },
        value: `${topRes.school.afterPct}%`,
      },
      {
        label: { ru: "Лучший по симуляции", kk: "Симуляция бойынша ең үздігі" },
        value: bestSite.name.ru,
      },
    ],
  };

  return { problem, citizens, options, extraCtx: { units: comp.units } };
}

async function prepareStreet(params) {
  const traffic = params.traffic || DEFAULT_TRAFFIC;
  const comp = compareStreet({ traffic });
  const poll = await getPollByTopic("street");
  const citizens = formatCitizens(poll);
  const shares = shareMapFromPoll(poll);

  const options = comp.options.map((o) => ({
    id: o.id,
    label: o.label,
    metrics: [
      { key: "networkDelayPct", label: { ru: "Задержка по сети", kk: "Желі бойынша кідіріс" }, value: o.networkDelayPct, unit: "%", better: "lower" },
      { key: "ambulanceSec", label: { ru: "Время скорой", kk: "Жедел жәрдем уақыты" }, value: o.ambulanceSec, unit: "с", better: "lower" },
      { key: "safety", label: { ru: "Безопасность", kk: "Қауіпсіздік" }, value: o.safety, unit: "/100", better: "higher" },
      { key: "costMln", label: { ru: "Стоимость", kk: "Құны" }, value: o.costMln, unit: "млн ₸", better: "lower" },
    ],
    simScore: round2(o.score),
    peopleShare: round2(shares.get(o.id) || 0),
    finalScore: 0,
    violations: [],
    excluded: false,
  }));

  const topId = citizens?.top;
  const topOpt = comp.options.find((o) => o.id === topId) || comp.options[0];
  const topPct = citizens?.shares.find((s) => s.optionId === topId)?.pct ?? 0;
  const sign = topOpt.networkDelayPct > 0 ? `+${topOpt.networkDelayPct}` : `${topOpt.networkDelayPct}`;

  const problem = {
    title: {
      ru: "Как изменить участок ул. Әйтеке би",
      kk: "Әйтеке би көшесінің бөлігін қалай өзгерту керек",
    },
    facts: [
      {
        label: { ru: `Жители за «${topOpt.label.ru}»`, kk: `Тұрғындар «${topOpt.label.kk}» қолдайды` },
        value: `${topPct}%`,
      },
      {
        label: { ru: `Задержка по сети при «${topOpt.label.ru}»`, kk: `«${topOpt.label.kk}» кезіндегі кідіріс` },
        value: `${sign}%`,
      },
      {
        label: { ru: "Оценка безопасности", kk: "Қауіпсіздік бағасы" },
        value: `${topOpt.safety}/100`,
      },
    ],
  };

  return { problem, citizens, options, extraCtx: {} };
}

async function prepareAmbulance(params) {
  const traffic = params.traffic || DEFAULT_TRAFFIC;
  const poll = await getPollByTopic("ambulance");
  const citizens = formatCitizens(poll);
  const shares = shareMapFromPoll(poll);

  const runs = INCIDENTS.map((inc) => {
    let bestComp = null;
    for (const st of STATIONS) {
      const c = compareAmbulance({ from: st.id, to: inc.id, traffic });
      if (!bestComp || c.normal.timeSec < bestComp.normal.timeSec) {
        bestComp = c;
      }
    }
    return bestComp;
  });

  const n = runs.length;
  const avgNorm = runs.reduce((s, r) => s + r.normal.timeSec, 0) / n;
  const avgAi = runs.reduce((s, r) => s + r.ai.timeSec, 0) / n;
  const underNorm = (runs.filter((r) => r.normal.timeSec <= SIM.TARGET_AMBULANCE_SEC).length / n) * 100;
  const underAi = (runs.filter((r) => r.ai.timeSec <= SIM.TARGET_AMBULANCE_SEC).length / n) * 100;
  const avgStopsNorm = runs.reduce((s, r) => s + r.normal.stops, 0) / n;
  const avgStopsAi = runs.reduce((s, r) => s + r.ai.stops, 0) / n;
  const avgExtraMin = runs.reduce((s, r) => s + r.ai.crossImpact.extraDelayVehMin, 0) / n;

  const critShare = SIM.CRITICAL_SHARE;
  const rawPolicies = [
    {
      id: "none",
      label: { ru: "Без зелёного коридора", kk: "Жасыл дәлізсіз" },
      avgTimeSec: round1(avgNorm),
      withinTargetPct: Math.round(underNorm),
      driverCostVehHr: 0,
      avgStops: round1(avgStopsNorm),
    },
    {
      id: "critical_only",
      label: { ru: "Только для критических вызовов", kk: "Тек аса қауіпті шақырулар үшін" },
      avgTimeSec: round1(critShare * avgAi + (1 - critShare) * avgNorm),
      withinTargetPct: Math.round(critShare * underAi + (1 - critShare) * underNorm),
      driverCostVehHr: round1((SIM.CALLS_PER_DAY * critShare * avgExtraMin) / 60),
      avgStops: round1(critShare * avgStopsAi + (1 - critShare) * avgStopsNorm),
    },
    {
      id: "always",
      label: { ru: "Для любого вызова", kk: "Кез келген шақыру үшін" },
      avgTimeSec: round1(avgAi),
      withinTargetPct: Math.round(underAi),
      driverCostVehHr: round1((SIM.CALLS_PER_DAY * avgExtraMin) / 60),
      avgStops: round1(avgStopsAi),
    },
  ];

  const times = rawPolicies.map((p) => p.avgTimeSec);
  const costs = rawPolicies.map((p) => p.driverCostVehHr);
  const minT = Math.min(...times);
  const maxT = Math.max(...times);
  const minC = Math.min(...costs);
  const maxC = Math.max(...costs);

  const options = rawPolicies.map((p) => {
    const simScore = round2(
      0.7 * minMaxScore(p.avgTimeSec, minT, maxT, true) +
        0.3 * minMaxScore(p.driverCostVehHr, minC, maxC, true)
    );
    return {
      id: p.id,
      label: p.label,
      metrics: [
        { key: "avgTimeSec", label: { ru: "Среднее время доезда", kk: "Орташа жету уақыты" }, value: p.avgTimeSec, unit: "с", better: "lower" },
        { key: "withinTargetPct", label: { ru: "Доезды ≤ 10 мин", kk: "10 мин ішінде жету" }, value: p.withinTargetPct, unit: "%", better: "higher" },
        { key: "driverCostVehHr", label: { ru: "Цена для водителей", kk: "Жүргізушілер кідірісі" }, value: p.driverCostVehHr, unit: "маш-ч/день", better: "lower" },
        { key: "avgStops", label: { ru: "Среднее число остановок", kk: "Орташа аялдама саны" }, value: p.avgStops, unit: "", better: "lower" },
      ],
      simScore,
      peopleShare: round2(shares.get(p.id) || 0),
      finalScore: 0,
      violations: [],
      excluded: false,
    };
  });

  const alwaysPolicy = rawPolicies[2];
  const problem = {
    title: {
      ru: "Нужен ли зелёный коридор для скорой",
      kk: "Жедел жәрдем үшін жасыл дәліз қажет пе",
    },
    facts: [
      {
        label: { ru: "Среднее время доезда сейчас", kk: "Қазіргі орташа жету уақыты" },
        value: formatMmSs(avgNorm),
      },
      {
        label: { ru: "С зелёным коридором", kk: "Жасыл дәлізбен" },
        value: formatMmSs(avgAi),
      },
      {
        label: { ru: "Цена для водителей (все вызовы)", kk: "Жүргізушілер үшін (барлық шақыру)" },
        value: `${alwaysPolicy.driverCostVehHr} маш-ч/день`,
      },
    ],
  };

  return { problem, citizens, options, extraCtx: { baseNormalSec: round1(avgNorm) } };
}

async function prepareSignals(params) {
  const traffic = params.traffic || DEFAULT_TRAFFIC;
  const corridor = params.corridor || "main";
  const opt = optimizeSignals({ corridor, traffic });

  const delays = opt.plans.map((p) => p.avgDelaySec);
  const minD = Math.min(...delays);
  const maxD = Math.max(...delays);

  const options = opt.plans.map((p) => ({
    id: p.id,
    label: p.label,
    metrics: [
      { key: "avgDelaySec", label: { ru: "Средняя задержка", kk: "Орташа кідіріс" }, value: p.avgDelaySec, unit: "с", better: "lower" },
      { key: "stopsPerVeh", label: { ru: "Остановок на машину", kk: "Бір көлікке аялдама" }, value: p.stopsPerVeh, unit: "", better: "lower" },
      { key: "maxSaturation", label: { ru: "Макс. насыщение", kk: "Макс. қанығу" }, value: p.maxSaturation, unit: "", better: "lower" },
    ],
    simScore: round2(minMaxScore(p.avgDelaySec, minD, maxD, true)),
    peopleShare: 0,
    finalScore: 0,
    violations: p.violations,
    excluded: false,
  }));

  const planA = opt.plans[0];
  const bestPlan = opt.plans.find((p) => p.id === opt.best) || opt.plans[0];

  const problem = {
    title: {
      ru: "Оптимизация светофоров на главном коридоре",
      kk: "Басты дәліздегі бағдаршамдарды оңтайландыру",
    },
    facts: [
      {
        label: { ru: "Задержка сейчас (план A)", kk: "Қазіргі кідіріс (A жоспары)" },
        value: `${planA.avgDelaySec} с`,
      },
      {
        label: { ru: "Лучший план по Вебстеру", kk: "Вебстер бойынша үздік жоспар" },
        value: `${bestPlan.avgDelaySec} с`,
      },
      {
        label: { ru: "Светофоров в коридоре", kk: "Дәліздегі бағдаршамдар" },
        value: `${opt.corridorNodes.length}`,
      },
    ],
  };

  return { problem, citizens: null, options, extraCtx: {} };
}

export async function computeVerdict({
  topic,
  params = {},
  weights = {},
  lang = "ru",
  explainWithAI = true,
} = {}) {
  const validTopics = ["ambulance", "build", "street", "signals"];
  if (!validTopics.includes(topic)) {
    throw new ApiError(
      400,
      "BAD_REQUEST",
      `Неизвестная тема вердикта: ${topic}`,
      `Белгісіз вердикт тақырыбы: ${topic}`,
      { field: "topic" }
    );
  }
  const l = lang === "kk" ? "kk" : "ru";

  let prepared;
  if (topic === "build") prepared = await prepareBuild(params);
  else if (topic === "street") prepared = await prepareStreet(params);
  else if (topic === "ambulance") prepared = await prepareAmbulance(params);
  else prepared = await prepareSignals(params);

  const { problem, citizens, options, extraCtx } = prepared;
  const w = normalizeWeights(weights, Boolean(citizens));

  const liveVotesBucket = Math.floor((citizens?.live || 0) / 5);
  const hashPayload = JSON.stringify({
    topic,
    params,
    weights: { sim: round2(w.sim), people: round2(w.people) },
    lang: l,
    liveVotesBucket,
  });
  const inputsHash = crypto.createHash("sha1").update(hashPayload).digest("hex");

  const cached = VERDICT_CACHE.get(inputsHash);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    if (!explainWithAI || cached.value.explanation.source === "claude" || !process.env.ANTHROPIC_API_KEY) {
      return cached.value;
    }
  }

  // Decision strictly by code (4.5)
  const hasClean = options.some((o) => o.violations.length === 0);
  for (const o of options) {
    o.excluded = hasClean && o.violations.length > 0;
    o.finalScore = round2(w.sim * o.simScore + w.people * o.peopleShare);
  }

  const eligible = options.filter((o) => !o.excluded);
  const pool = eligible.length > 0 ? eligible : options;
  pool.sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    return b.simScore - a.simScore;
  });

  const recOpt = pool[0];
  const worstOpt = [...options].sort((a, b) => a.simScore - b.simScore)[0];
  const topOpt = citizens ? options.find((o) => o.id === citizens.top) || null : null;

  const recommended = { id: recOpt.id, label: recOpt.label };
  const agreesWithCitizens = citizens ? recommended.id === citizens.top : true;

  // Build facts for LLM
  const factsForLlm = {
    topic,
    problem: {
      title: problem.title[l],
      facts: problem.facts.map((f) => ({ label: f.label[l], value: f.value })),
    },
    citizens: citizens
      ? {
          total: citizens.total,
          top: citizens.top,
          shares: citizens.shares.map((s) => ({ optionId: s.optionId, label: s.label[l], pct: s.pct })),
        }
      : null,
    options: options.map((o) => ({
      id: o.id,
      label: o.label[l],
      metrics: o.metrics.map((m) => ({ key: m.key, label: m.label[l], value: m.value, unit: m.unit })),
      simScore: o.simScore,
      peopleShare: o.peopleShare,
      finalScore: o.finalScore,
      violations: o.violations,
      excluded: o.excluded,
    })),
    recommended: { id: recommended.id, label: recommended.label[l] },
    agreesWithCitizens,
    weights: { sim: round2(w.sim), people: round2(w.people) },
  };

  let llmExp = null;
  if (explainWithAI) {
    llmExp = await explain(factsForLlm, l);
  }

  const explanation = llmExp
    ? { source: "claude", ...llmExp }
    : {
        source: "template",
        ...buildExplanationTemplate(
          topic,
          { rec: recOpt, topOpt, worstOpt, citizens, agrees: agreesWithCitizens, weights: w, ...extraCtx },
          l
        ),
      };

  const result = {
    topic,
    problem,
    citizens,
    options,
    recommended,
    agreesWithCitizens,
    explanation,
    decidedBy: "simulation",
    inputsHash,
    computedAt: new Date().toISOString(),
  };

  if (VERDICT_CACHE.size >= 100) {
    const firstKey = VERDICT_CACHE.keys().next().value;
    VERDICT_CACHE.delete(firstKey);
  }
  VERDICT_CACHE.set(inputsHash, { ts: Date.now(), value: result });

  return result;
}
