"use client";
import "../site.css";
import SiteTop from "@/components/SiteTop";
import { finalScores, VOTE_WEIGHT } from "@/lib/voice";
import { useVotes } from "@/lib/useVotes";
import { lawsFor } from "@/lib/laws";

export default function Verdict() {
  const { votes } = useVotes();
  const fs = finalScores(votes.school || {}), top = fs[0];
  const tot = Object.values(votes.school || {}).reduce((a, b) => a + b, 0);
  const cv = votes.corridor || {}, ctot = Object.values(cv).reduce((a, b) => a + b, 0);
  const S = [
    ["Проблема", `Школы города переполнены. в зоне ${top.name} детей 6–17 лет: ${top.r.out[0].v}, дефицит мест: ${top.r.out[1].v}. Загрузка школ района: ${top.r.out[3].v}.`],
    ["Мнение жителей", tot ? `Проголосовали ${tot} человек. ` + fs.map((s) => `${s.name}: ${Math.round(s.share * 100)}%`).join(", ") + `. AI-коридор для скорой поддерживают ${ctot ? Math.round(((cv.yes || 0) / ctot) * 100) : 0}% из ${ctot}.` : "Голосование открыто на странице «Голос». Пока голосов нет, вердикт опирается только на расчёт."],
    ["Варианты", fs.map((s) => `${s.name}: ${s.r.head}, ${s.costText}, ${s.r.months} мес.`).join("\n")],
    ["Цифры", top.r.out.map((o) => `${o.k}: ${o.v}`).join("\n")],
    ["Рекомендация", `Строить школу в ${top.name}: ${top.r.head}. Итоговая оценка ${top.final} из 100.`],
    ["Обоснование", `Итог = ${Math.round((1 - VOTE_WEIGHT) * 100)}% расчёт модели + ${Math.round(VOTE_WEIGHT * 100)}% голос жителей. У района ${top.name} самый высокий итог: расчёт ${top.r.score}, голос ${Math.round(top.share * 100)}%. Числа посчитал код, текст объясняет их без новых цифр.`],
    ["Риски", top.r.warn.length ? top.r.warn.join("\n") : "Существенных рисков по расчёту нет. Проверить участок, сети и наличие подрядчиков."],
    ["Правовая основа", lawsFor("school", "tender").map((l) => "• " + l).join("\n")],
  ];
  return (
    <div className="st">
      <SiteTop active="/verdict" />
      <div className="st-wrap" style={{ maxWidth: 980 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          <div><div className="st-eye">ВЕРДИКТ · ДОКУМЕНТ ДЛЯ АКИМАТА</div><h1 className="st-h"><span>ГДЕ СТРОИТЬ</span><span className="acc">НОВУЮ ШКОЛУ</span></h1></div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}><div style={{ transform: "rotate(-8deg)", border: "3px solid #FF4D1F", color: "#FF4D1F", borderRadius: 12, padding: "10px 14px", font: "400 18px/1.1 Netflix,Oswald,sans-serif", textAlign: "center", letterSpacing: ".04em", background: "rgba(255,255,255,.85)" }}>РЕШАЕТ КОД<br />ОБЪЯСНЯЕТ AI<br />УТВЕРЖДАЕТ ЧЕЛОВЕК</div><button className="st-btn ghost" onClick={() => print()}>Скачать PDF</button></div>
        </div>
        <div className="st-card" style={{ marginTop: 30, padding: 0, position: "relative" }}>
          {S.map(([h, t], i) => (
            <div key={h} style={{ display: "grid", gridTemplateColumns: "56px 1fr", gap: 8, padding: "20px 24px", borderTop: i ? "1px solid #e4e3dd" : 0 }}>
              <div style={{ font: "400 34px/1 Netflix,Oswald,sans-serif", color: i === 4 ? "#FF4D1F" : "#cfccc4" }}>{String(i + 1).padStart(2, "0")}</div>
              <div><div style={{ font: "600 16px/1.3 inherit" }}>{h}</div><div style={{ marginTop: 6, fontSize: 14, lineHeight: 1.6, color: "#33332f", whiteSpace: "pre-line" }}>{t}</div></div>
            </div>
          ))}
          
        </div>
        <p className="st-mono" style={{ marginTop: 14 }}>ИСХОДНЫЕ ДАННЫЕ — ОЦЕНКИ ПО НОРМАТИВАМ, АКИМАТ УТОЧНЯЕТ ИХ В /OPS. СТАТЬИ ЗАКОНОВ ПОДБИРАЕТ ЮРИСТ.</p>
      </div>
    </div>
  );
}
