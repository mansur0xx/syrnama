import { formatMmSs } from "./ambulance.js";

function violationText(vList, metricsMap, lang) {
  const parts = vList.map((v) => {
    const val = metricsMap[v];
    if (lang === "kk") {
      if (v === "school") return `мектеп ${val}%-ға дейін толып кетеді`;
      if (v === "water") return `су құбыры ${val}% жүктелген`;
      if (v === "road") return `жолдар ${val}%-ға дейін шамадан тыс жүктелген`;
      if (v === "ambulance") return "жедел жәрдем 10 минутта үлгермейді";
      if (v === "oversaturated") return `қанығу деңгейі ${val} шектен асады`;
      return v;
    }
    if (v === "school") return `школа переполнена до ${val}%`;
    if (v === "water") return `водопровод загружен на ${val}%`;
    if (v === "road") return `дороги перегружены до ${val}%`;
    if (v === "ambulance") return "скорая не успевает за 10 минут";
    if (v === "oversaturated") return `перегрузка перекрёстка (насыщение ${val})`;
    return v;
  });
  return parts.join(", ");
}

function metricMap(opt) {
  const m = {};
  for (const item of opt.metrics) m[item.key] = item.value;
  return m;
}

function buildTemplate(ctx, lang) {
  const { rec, topOpt, worstOpt, citizens, agrees, weights, units } = ctx;
  const rm = metricMap(rec);
  const wm = metricMap(worstOpt);
  const tm = topOpt ? metricMap(topOpt) : rm;
  const pctTop = citizens ? (citizens.shares.find((s) => s.optionId === citizens.top)?.pct ?? 0) : 0;
  const wPeople = Math.round(weights.people * 100);
  const recName = rec.label[lang];
  const worstName = worstOpt.label[lang];
  const topName = topOpt ? topOpt.label[lang] : recName;
  const ambMmSs = formatMmSs(rm.ambulanceAfter || 300);

  if (lang === "kk") {
    const viol = topOpt && topOpt.violations.length
      ? violationText(topOpt.violations, tm, "kk")
      : `жиынтық балл төмен (${topOpt?.finalScore ?? 0})`;
    return {
      summary: `«${recName}» учаскесін ұсынамыз: мұнда мектеп, су құбыры және жолдар ${units} жаңа пәтерді көтереді.`,
      reasoning: [
        `Мектеп: ${rm.school}% жүктеме, «${worstName}» учаскесінде ${wm.school}%.`,
        `Қарбалас уақытта жолдар: өткізу қабілетінің ${rm.road}%.`,
        `Жедел жәрдем ең көбі ${rm.ambulanceDelay} с кешірек жетеді.`,
        agrees
          ? `Бұл тұрғындардың көпшілігінің таңдауымен сәйкес (${pctTop}%).`
          : `Тұрғындардың көпшілігі (${pctTop}%) «${topName}» таңдады, бірақ онда ${viol}. Тұрғындар пікірі ${wPeople}% салмақпен ескерілді.`,
      ],
      risks: [
        "3–5 жылдан кейін мектепті кеңейту қажет болуы мүмкін.",
        "Кіреберіс жолдарды орнында тексеру керек.",
      ],
      expected: `Жаңа тұрғындар мектепте орын алады, жедел жәрдем ${ambMmSs} ішінде жетеді.`,
      humanCheck: "Мектеп пен су арнасының нақты деректерін және көрші учаскелердің құрылыс жоспарларын тексеру.",
    };
  }

  const viol = topOpt && topOpt.violations.length
    ? violationText(topOpt.violations, tm, "ru")
    : `итоговый балл ниже (${topOpt?.finalScore ?? 0})`;
  return {
    summary: `Рекомендуем участок «${recName}»: здесь школа, водопровод и дороги выдерживают ${units} новых квартир.`,
    reasoning: [
      `Школа: ${rm.school}% загрузки против ${wm.school}% у «${worstName}».`,
      `Дороги в час пик: ${rm.road}% от пропускной способности.`,
      `Скорая будет ехать дольше всего на ${rm.ambulanceDelay} с.`,
      agrees
        ? `Это совпадает с выбором большинства жителей (${pctTop}%).`
        : `Большинство жителей (${pctTop}%) выбрало «${topName}», но там ${viol}. Голос жителей учтён с весом ${wPeople}%.`,
    ],
    risks: [
      "Через 3–5 лет может понадобиться расширение школы.",
      "Подъездные дороги нужно проверить на месте.",
    ],
    expected: `Новые жители получат место в школе и доезд скорой в пределах ${ambMmSs}.`,
    humanCheck: "Проверить реальные данные школы и водоканала, а также планы застройки соседних участков.",
  };
}

function streetTemplate(ctx, lang) {
  const { rec, topOpt, citizens, agrees, weights } = ctx;
  const rm = metricMap(rec);
  const tm = topOpt ? metricMap(topOpt) : rm;
  const pctTop = citizens ? (citizens.shares.find((s) => s.optionId === citizens.top)?.pct ?? 0) : 0;
  const wPeople = Math.round(weights.people * 100);
  const recName = rec.label[lang];
  const topName = topOpt ? topOpt.label[lang] : recName;
  const delaySign = rm.networkDelayPct > 0 ? `+${rm.networkDelayPct}` : `${rm.networkDelayPct}`;
  const topDelaySign = tm.networkDelayPct > 0 ? `+${tm.networkDelayPct}` : `${tm.networkDelayPct}`;

  if (lang === "kk") {
    return {
      summary: `«${recName}» нұсқасын ұсынамыз: ол жол жүктемесі, қауіпсіздік және бюджет бойынша ең тиімді теңгерімді береді.`,
      reasoning: [
        `Жалпы желі бойынша кідіріс өзгерісі: ${delaySign}%.`,
        `Жедел жәрдемнің жету уақыты: ${rm.ambulanceSec} с.`,
        `Жаяу жүргіншілер қауіпсіздігі: ${rm.safety}/100, құны: ${rm.costMln} млн ₸.`,
        agrees
          ? `Бұл тұрғындардың көпшілігінің таңдауымен сәйкес (${pctTop}%).`
          : `Тұрғындардың көпшілігі (${pctTop}%) «${topName}» таңдады (кідіріс ${topDelaySign}%, қауіпсіздік ${tm.safety}/100). Тұрғындар пікірі ${wPeople}% салмақпен ескерілді.`,
      ],
      risks: [
        "Көрші көшелердегі көлік ағынының қайта бөлінуін бақылау қажет.",
        "Жергілікті бизнес пен тұрғындармен келісу қосымша уақыт алуы мүмкін.",
      ],
      expected: `Желідегі кідіріс ${delaySign}% деңгейінде сақталып, қауіпсіздік индексі ${rm.safety}/100 болады.`,
      humanCheck: "Жол полициясымен және көше бойындағы кәсіпкерлермен нақты сызбаны келісу.",
    };
  }

  return {
    summary: `Рекомендуем вариант «${recName}»: он даёт лучший баланс задержек, безопасности и бюджета.`,
    reasoning: [
      `Изменение задержки по дорожной сети: ${delaySign}%.`,
      `Время доезда скорой через центр: ${rm.ambulanceSec} с.`,
      `Безопасность пешеходов: ${rm.safety} из 100, оценка стоимости: ${rm.costMln} млн ₸.`,
      agrees
        ? `Это совпадает с выбором большинства жителей (${pctTop}%).`
        : `Большинство жителей (${pctTop}%) выбрало «${topName}» (задержка ${topDelaySign}%, безопасность ${tm.safety}/100). Голос жителей учтён с весом ${wPeople}%.`,
    ],
    risks: [
      "Возможен переток трафика на соседние улицы в часы пик.",
      "Потребуется согласование схемы движения с жителями и бизнесом.",
    ],
    expected: `Задержка по сети составит ${delaySign}% при индексе безопасности ${rm.safety}/100 и бюджете ${rm.costMln} млн ₸.`,
    humanCheck: "Проверить схему организации движения с дорожной полицией и провести общественные слушания.",
  };
}

function ambulanceTemplate(ctx, lang) {
  const { rec, topOpt, citizens, agrees, weights, baseNormalSec } = ctx;
  const rm = metricMap(rec);
  const pctTop = citizens ? (citizens.shares.find((s) => s.optionId === citizens.top)?.pct ?? 0) : 0;
  const wPeople = Math.round(weights.people * 100);
  const recName = rec.label[lang];
  const topName = topOpt ? topOpt.label[lang] : recName;
  const savedSec = Math.max(0, Math.round(baseNormalSec - rm.avgTimeSec));

  if (lang === "kk") {
    return {
      summary: `«${recName}» саясатын ұсынамыз: орташа жету уақыты ${formatMmSs(rm.avgTimeSec)} дейін қысқарады.`,
      reasoning: [
        `Орташа жету уақыты: ${rm.avgTimeSec} с (қазіргі режимнен ${savedSec} с жылдам).`,
        `10 минут ішінде жету үлесі: ${rm.withinTargetPct}%.`,
        `Басқа жүргізушілер үшін кідіріс бағасы: тәулігіне ${rm.driverCostVehHr} көлік-сағат.`,
        agrees
          ? `Бұл тұрғындардың көпшілігінің таңдауымен сәйкес (${pctTop}%).`
          : `Тұрғындардың көпшілігі (${pctTop}%) «${topName}» таңдады, бірақ симуляция бойынша тиімділігі төмен. Тұрғындар пікірі ${wPeople}% салмақпен ескерілді.`,
      ],
      risks: [
        "Қарбалас уақытта көлденең көшелерде қысқа кезектер пайда болуы мүмкін.",
        "Бағдаршам контроллерлерін диспетчерлік орталықпен біріктіру қажет.",
      ],
      expected: `Жедел жәрдем орта есеппен ${formatMmSs(rm.avgTimeSec)} ішінде жетеді, ал 10 минутқа үлгеру үлесі ${rm.withinTargetPct}% болады.`,
      humanCheck: "Жедел жәрдем станциясымен және бағдаршам жүйесі операторымен пилоттық дәлізді келісу.",
    };
  }

  return {
    summary: `Рекомендуем политику «${recName}»: среднее время доезда скорой снижается до ${formatMmSs(rm.avgTimeSec)}.`,
    reasoning: [
      `Среднее время доезда: ${rm.avgTimeSec} с (на ${savedSec} с быстрее обычного режима).`,
      `Доля вызовов в пределах 10 минут: ${rm.withinTargetPct}%.`,
      `Цена для остальных водителей: ${rm.driverCostVehHr} машино-часов в день.`,
      agrees
        ? `Это совпадает с выбором большинства жителей (${pctTop}%).`
        : `Большинство жителей (${pctTop}%) выбрало «${topName}», однако по симуляции итоговый баланс ниже. Голос жителей учтён с весом ${wPeople}%.`,
    ],
    risks: [
      "В час пик возможны кратковременные очереди на поперечных улицах.",
      "Требуется интеграция контроллеров светофоров с диспетчерской 103.",
    ],
    expected: `Среднее время доезда составит ${formatMmSs(rm.avgTimeSec)} при доле своевременных выездов ${rm.withinTargetPct}%.`,
    humanCheck: "Проверить техническую совместимость контроллеров светофоров и согласовать пилот со службой 103.",
  };
}

function signalsTemplate(ctx, lang) {
  const { rec, worstOpt } = ctx;
  const rm = metricMap(rec);
  const wm = metricMap(worstOpt);
  const recName = rec.label[lang];

  if (lang === "kk") {
    return {
      summary: `«${recName}» жоспарын ұсынамыз: орташа кідіріс ${rm.avgDelaySec} с дейін төмендейді.`,
      reasoning: [
        `Бір көлікке орташа кідіріс: ${rm.avgDelaySec} с (ең нашар нұсқада ${wm.avgDelaySec} с).`,
        `Бір көлікке шаққандағы аялдама саны: ${rm.stopsPerVeh}.`,
        `Максималды қанығу коэффициенті: ${rm.maxSaturation}.`,
      ],
      risks: [
        "Жасыл толқынды нақты жылдамдыққа қарай далалық баптау қажет.",
        "Жаяу жүргіншілер фазаларының минималды уақытын сақтау маңызды.",
      ],
      expected: `Басты дәліздегі орташа кідіріс ${rm.avgDelaySec} с деңгейіне түседі.`,
      humanCheck: "Қарбалас уақытта далалық өлшеу жүргізіп, жаяу жүргінші өткелдерінің қауіпсіздігін тексеру.",
    };
  }

  return {
    summary: `Рекомендуем план «${recName}»: средняя задержка на перекрёстках снижается до ${rm.avgDelaySec} с.`,
    reasoning: [
      `Средняя задержка на машину: ${rm.avgDelaySec} с против ${wm.avgDelaySec} с у базового варианта.`,
      `Среднее число остановок на машину: ${rm.stopsPerVeh}.`,
      `Максимальное насыщение по коридору: ${rm.maxSaturation}.`,
    ],
    risks: [
      "Зелёная волна требует калибровки по фактической скорости потока.",
      "Необходимо проверить минимальную длительность пешеходных фаз.",
    ],
    expected: `Средняя задержка на главном коридоре составит ${rm.avgDelaySec} с при насыщении не выше ${rm.maxSaturation}.`,
    humanCheck: "Провести замеры интенсивности на перекрёстках коридора и утвердить фазы с дорожной полицией.",
  };
}

export function buildExplanationTemplate(topic, ctx, lang = "ru") {
  const l = lang === "kk" ? "kk" : "ru";
  if (topic === "build") return buildTemplate(ctx, l);
  if (topic === "street") return streetTemplate(ctx, l);
  if (topic === "ambulance") return ambulanceTemplate(ctx, l);
  return signalsTemplate(ctx, l);
}
