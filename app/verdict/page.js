"use client";
import "../site.css";
import SiteTop from "@/components/SiteTop";
import { finalScores, VOTE_WEIGHT } from "@/lib/voice";
import { useVotes } from "@/lib/useVotes";
import { lawsFor } from "@/lib/laws";
import { useLang } from "@/lib/lang";

export default function Verdict() {
  const { lang, pick } = useLang();
  const { votes } = useVotes();
  const fs = finalScores(votes.school || {}), top = fs[0];
  const topName = lang === "kk" ? top.nameKk : top.name;
  const tot = Object.values(votes.school || {}).reduce((a, b) => a + b, 0);
  const cv = votes.corridor || {}, ctot = Object.values(cv).reduce((a, b) => a + b, 0);
  const simW = Math.round((1 - VOTE_WEIGHT) * 100);
  const voteW = Math.round(VOTE_WEIGHT * 100);

  const S = lang === "kk"
    ? [
        ["Мәселе", `Қала мектептері шамадан тыс толы. ${topName} аймағында 6–17 жастағы балалар: ${top.r.out[0].v}, орын тапшылығы: ${top.r.out[1].v}. Аудан мектептерінің жүктемесі: ${top.r.out[3].v}.`],
        ["Тұрғындар пікірі", tot ? `${tot} адам дауыс берді. ` + fs.map((s) => `${s.nameKk}: ${Math.round(s.share * 100)}%`).join(", ") + `. Жедел жәрдемге арналған AI-дәлізді ${ctot} адамның ${ctot ? Math.round(((cv.yes || 0) / ctot) * 100) : 0}%-ы қолдайды.` : "Дауыс беру «Дауыс» бетінде ашық. Әзірге дауыс жоқ, вердикт тек модель есебіне сүйенеді."],
        ["Нұсқалар", fs.map((s) => `${s.nameKk}: ${s.r.head}, ${s.costText}, ${s.r.months} ай.`).join("\n")],
        ["Цифрлар", top.r.out.map((o) => `${o.k}: ${o.v}`).join("\n")],
        ["Ұсыныс", `${topName} ауданында мектеп салу: ${top.r.head}. Қорытынды баға 100-ден ${top.final}.`],
        ["Негіздеме", `Қорытынды = ${simW}% модель есебі + ${voteW}% тұрғындар дауысы. ${topName} ауданының нәтижесі ең жоғары: есеп ${top.r.score}, дауыс ${Math.round(top.share * 100)}%. Цифрларды код есептеді, мәтін жаңа сан қоспай түсіндіреді.`],
        ["Тәуекелдер", top.r.warn.length ? top.r.warn.join("\n") : "Есеп бойынша айтарлықтай тәуекел жоқ. Учаскені, инженерлік желілерді және мердігерлерді тексеру қажет."],
        ["Құқықтық негіз", lawsFor("school", "tender").map((l) => "• " + l).join("\n")],
      ]
    : [
        ["Проблема", `Школы города переполнены. В зоне ${topName} детей 6–17 лет: ${top.r.out[0].v}, дефицит мест: ${top.r.out[1].v}. Загрузка школ района: ${top.r.out[3].v}.`],
        ["Мнение жителей", tot ? `Проголосовали ${tot} человек. ` + fs.map((s) => `${s.name}: ${Math.round(s.share * 100)}%`).join(", ") + `. AI-коридор для скорой поддерживают ${ctot ? Math.round(((cv.yes || 0) / ctot) * 100) : 0}% из ${ctot}.` : "Голосование открыто на странице «Голос». Пока голосов нет, вердикт опирается только на расчёт."],
        ["Варианты", fs.map((s) => `${s.name}: ${s.r.head}, ${s.costText}, ${s.r.months} мес.`).join("\n")],
        ["Цифры", top.r.out.map((o) => `${o.k}: ${o.v}`).join("\n")],
        ["Рекомендация", `Строить школу в ${topName}: ${top.r.head}. Итоговая оценка ${top.final} из 100.`],
        ["Обоснование", `Итог = ${simW}% расчёт модели + ${voteW}% голос жителей. У района ${topName} самый высокий итог: расчёт ${top.r.score}, голос ${Math.round(top.share * 100)}%. Числа посчитал код, текст объясняет их без новых цифр.`],
        ["Риски", top.r.warn.length ? top.r.warn.join("\n") : "Существенных рисков по расчёту нет. Проверить участок, сети и наличие подрядчиков."],
        ["Правовая основа", lawsFor("school", "tender").map((l) => "• " + l).join("\n")],
      ];

  return (
    <div className="st">
      <SiteTop active="/verdict" />
      <div className="st-wrap" style={{ maxWidth: 980 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div className="st-eye">{pick("ВЕРДИКТ · ДОКУМЕНТ ДЛЯ АКИМАТА", "ВЕРДИКТ · ӘКІМДІККЕ АРНАЛҒАН ҚҰЖАТ")}</div>
            <h1 className="st-h"><span>{pick("ГДЕ СТРОИТЬ", "ЖАҢА МЕКТЕПТІ")}</span><span className="acc">{pick("НОВУЮ ШКОЛУ", "ҚАЙДА САЛУ КЕРЕК")}</span></h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ transform: "rotate(-8deg)", border: "3px solid #FF4D1F", color: "#FF4D1F", borderRadius: 12, padding: "10px 14px", font: "400 18px/1.1 Netflix,Oswald,sans-serif", textAlign: "center", letterSpacing: ".04em", background: "rgba(255,255,255,.85)" }}>
              {pick(<>РЕШАЕТ КОД<br />ОБЪЯСНЯЕТ AI<br />УТВЕРЖДАЕТ ЧЕЛОВЕК</>, <>КОД ШЕШЕДІ<br />AI ТҮСІНДІРЕДІ<br />АДАМ БЕКІТЕДІ</>)}
            </div>
            <button className="st-btn ghost" onClick={() => print()}>{pick("Скачать PDF", "PDF жүктеу")}</button>
          </div>
        </div>
        <div className="st-card" style={{ marginTop: 30, padding: 0, position: "relative" }}>
          {S.map(([h, t], i) => (
            <div key={h} style={{ display: "grid", gridTemplateColumns: "56px 1fr", gap: 8, padding: "20px 24px", borderTop: i ? "1px solid #e4e3dd" : 0 }}>
              <div style={{ font: "400 34px/1 Netflix,Oswald,sans-serif", color: i === 4 ? "#FF4D1F" : "#cfccc4" }}>{String(i + 1).padStart(2, "0")}</div>
              <div>
                <div style={{ font: "600 16px/1.3 inherit" }}>{h}</div>
                <div style={{ marginTop: 6, fontSize: 14, lineHeight: 1.6, color: "#33332f", whiteSpace: "pre-line" }}>{t}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="st-mono" style={{ marginTop: 14 }}>
          {pick(
            "ИСХОДНЫЕ ДАННЫЕ — ОЦЕНКИ ПО НОРМАТИВАМ, АКИМАТ УТОЧНЯЕТ ИХ В /OPS. СТАТЬИ ЗАКОНОВ ПОДБИРАЕТ ЮРИСТ.",
            "БАСТАПҚЫ ДЕРЕКТЕР — НОРМАТИВТІК БАҒАЛАУЛАР, ӘКІМДІК ОЛАРДЫ /OPS БӨЛІМІНДЕ НАҚТЫЛАЙДЫ. ЗАҢ БАПТАРЫН ЗАҢГЕР ТАҢДАЙДЫ."
          )}
        </p>
      </div>
    </div>
  );
}
