"use client";
import "../site.css";
import { useEffect, useState } from "react";
import SiteTop from "@/components/SiteTop";
import { QUESTIONS, TOPICS, SITES, finalScores, VOTE_WEIGHT } from "@/lib/voice";
import { useVotes } from "@/lib/useVotes";

const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "только что" : m < 60 ? m + " мин назад" : Math.round(m / 60) + " ч назад"; };
const topicName = Object.fromEntries(TOPICS);

function Opinions({ user }) {
  const [items, setItems] = useState([]), [text, setText] = useState(""), [topic, setTopic] = useState("school"), [err, setErr] = useState(""), [filter, setFilter] = useState("all");
  const load = () => fetch("/api/voice/opinions").then((r) => r.json()).then((j) => setItems(j.items || [])).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 6000); return () => clearInterval(t); }, []);
  const send = async () => {
    setErr("");
    const r = await fetch("/api/voice/opinions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, topic, name: user.name }) });
    const j = await r.json(); if (!r.ok) return setErr(j.error || "Не удалось отправить");
    setText(""); setItems(j.items || []);
  };
  const like = async (id) => { const k = "syr-liked"; const l = JSON.parse(localStorage.getItem(k) || "[]"); if (l.includes(id)) return; localStorage.setItem(k, JSON.stringify([...l, id])); const j = await (await fetch("/api/voice/opinions", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) })).json(); setItems(j.items || []); };
  const shown = items.filter((x) => filter === "all" || x.topic === filter);
  return (
    <div className="st-card" style={{ marginTop: 14 }}>
      <div className="st-eye">МНЕНИЯ ЖИТЕЛЕЙ</div>
      <h2 style={{ font: "600 22px/1.3 inherit", margin: "10px 0 6px" }}>Напишите, что думаете сами</h2>
      <p style={{ fontSize: 14, color: "#55554f", margin: 0 }}>Мнения читает акимат. Опросы дают цифры, а здесь можно объяснить, почему.</p>
      {user ? (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {TOPICS.map(([id, t]) => <button key={id} onClick={() => setTopic(id)} style={{ border: "1px solid " + (topic === id ? "#111" : "#e4e3dd"), background: topic === id ? "#111" : "#fff", color: topic === id ? "#fff" : "#111", borderRadius: 999, padding: "7px 13px", font: "inherit", fontSize: 13, cursor: "pointer" }}>{t}</button>)}
          </div>
          <textarea className="st-in" value={text} onChange={(e) => setText(e.target.value)} maxLength={600} rows={4} placeholder="Например: возле нашей школы нет безопасного перехода, а детей в классе больше 35…" style={{ height: "auto", padding: 14, resize: "vertical" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 12, flexWrap: "wrap" }}>
            <span className="st-mono">{text.length} / 600 · ПОДПИСЬ: {user.name.toUpperCase()}</span>
            <button className="st-btn dark" onClick={send} disabled={text.trim().length < 10}>Отправить мнение →</button>
          </div>
          {err && <div style={{ color: "#DC2626", fontSize: 13, marginTop: 8 }}>{err}</div>}
        </div>
      ) : <div style={{ marginTop: 14, padding: 16, background: "#F4F3EF", borderRadius: 14, fontSize: 14 }}>Чтобы писать мнения и голосовать, <a href="/register" style={{ color: "#111", fontWeight: 600 }}>зарегистрируйтесь</a> один раз или <a href="/login" style={{ color: "#111", fontWeight: 600 }}>войдите</a>.</div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "22px 0 12px" }}>
        {[["all", "Все"], ...TOPICS].map(([id, t]) => <button key={id} onClick={() => setFilter(id)} style={{ border: 0, background: filter === id ? "#FFE4DC" : "transparent", color: filter === id ? "#FF4D1F" : "#77776f", borderRadius: 999, padding: "6px 12px", font: "inherit", fontSize: 13, cursor: "pointer" }}>{t}</button>)}
      </div>
      {shown.length === 0 && <div style={{ color: "#77776f", fontSize: 14, padding: "10px 0" }}>Пока нет мнений в этой теме. Напишите первым.</div>}
      {shown.map((x) => (
        <div key={x.id} style={{ borderTop: "1px solid #ECEBE6", padding: "14px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><b style={{ fontSize: 14 }}>{x.name}</b><span className="st-mono">{topicName[x.topic].toUpperCase()} · {ago(x.t)}</span></div>
          <p style={{ margin: "6px 0 8px", fontSize: 15, lineHeight: 1.55, color: "#33332f" }}>{x.text}</p>
          <button onClick={() => like(x.id)} style={{ border: "1px solid #e4e3dd", background: "#fff", borderRadius: 999, padding: "5px 12px", font: "inherit", fontSize: 13, cursor: "pointer" }}>👍 Поддерживаю · {x.likes}</button>
        </div>
      ))}
    </div>
  );
}

export default function Voice() {
  const { votes, mine, vote, user } = useVotes();
  const fs = finalScores(votes.school || {});
  const can = !!user;
  return (
    <div className="st">
      <SiteTop active="/voice" />
      <div className="st-wrap">
        <div className="st-eye">ГОЛОС ЖИТЕЛЕЙ</div>
        <h1 className="st-h"><span>ГОЛОС ПРОВЕРЕН</span><span className="acc">РАСЧЁТОМ</span></h1>
        <p className="st-p">{QUESTIONS.length} опросов и свободные мнения. Один голос на аккаунт. Голос за школу входит в итоговую оценку с весом {Math.round(VOTE_WEIGHT * 100)}%, остальное считает модель города. Остальные опросы акимат видит как настроение города.</p>
        {!can && user !== undefined && <div style={{ marginTop: 18, padding: "14px 18px", background: "#FFF3EE", border: "1px solid #FFD4C4", borderRadius: 14, fontSize: 14 }}>Голосовать могут зарегистрированные жители. <a href="/register" style={{ color: "#FF4D1F", fontWeight: 600 }}>Регистрация</a> занимает минуту и нужна один раз.</div>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))", gap: 14, marginTop: 28 }}>
          {QUESTIONS.map((Q) => {
            const v = votes[Q.id] || {}, tot = Object.values(v).reduce((a, b) => a + b, 0), done = !!mine[Q.id];
            return (
              <div key={Q.id} className="st-card">
                <div style={{ display: "flex", justifyContent: "space-between" }}><span className="st-mono">{tot} {tot % 10 === 1 && tot % 100 !== 11 ? "ГОЛОС" : "ГОЛОСОВ"}</span>{Q.tag && <span className="st-mono" style={{ color: "#FF4D1F" }}>{Q.tag}</span>}</div>
                <h2 style={{ font: "600 20px/1.3 inherit", margin: "10px 0 6px" }}>{Q.q}</h2>
                {Q.note && <p style={{ fontSize: 13, color: "#77776f", margin: "0 0 12px" }}>{Q.note}</p>}
                <div style={{ marginTop: Q.note ? 0 : 10 }}>
                {Q.opts.map((o) => {
                  const pct = tot ? Math.round(((v[o.id] || 0) / tot) * 100) : 0, me = mine[Q.id] === o.id;
                  return (
                    <button key={o.id} onClick={() => vote(Q.id, o.id)} disabled={!can || done} style={{ position: "relative", width: "100%", textAlign: "left", border: "1px solid " + (me ? "#111" : "#e4e3dd"), background: "#fff", borderRadius: 12, padding: "13px 14px", marginBottom: 8, font: "inherit", fontSize: 14, cursor: can && !done ? "pointer" : "default", overflow: "hidden", opacity: can ? 1 : 0.7 }}>
                      {done && <i style={{ position: "absolute", inset: 0, width: pct + "%", background: me ? "rgba(255,77,31,.14)" : "#F4F3EF" }} />}
                      <span style={{ position: "relative", display: "flex", justifyContent: "space-between" }}><span>{me ? "✓ " : ""}{o.t}</span>{done && <b>{pct}%</b>}</span>
                    </button>
                  );
                })}
                </div>
                {can && !done && <div className="st-mono" style={{ marginTop: 6 }}>РЕЗУЛЬТАТЫ ПОКАЖЕМ ПОСЛЕ ВАШЕГО ГОЛОСА</div>}
              </div>
            );
          })}
        </div>
        <Opinions user={user} />
        <div className="st-card" style={{ marginTop: 14 }}>
          <div className="st-eye">ГОЛОС + РАСЧЁТ · ШКОЛА</div>
          <p style={{ fontSize: 14, color: "#55554f", margin: "10px 0 0", maxWidth: 760 }}>Модель взяла три микрорайона, где школ не хватает, и посчитала для каждого. Оценка из 100 = {Math.round((1 - VOTE_WEIGHT) * 100)}% расчёт (загрузка школ, дефицит мест) + {Math.round(VOTE_WEIGHT * 100)}% голоса жителей.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12, marginTop: 14 }}>
            {fs.map((s, i) => (
              <div key={s.id} style={{ border: "1px solid " + (i === 0 ? "#111" : "#e4e3dd"), borderRadius: 16, padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><b>{s.name}</b>{i === 0 && <span style={{ color: "#FF4D1F", font: "600 11px/1 ui-monospace,Menlo,monospace" }}>ЛИДЕР</span>}</div>
                <div style={{ font: "400 48px/1 Netflix,Oswald,sans-serif", margin: "10px 0 6px" }}>{s.final}</div>
                <div style={{ fontSize: 13, color: "#55554f", lineHeight: 1.5 }}>Расчёт модели: {s.r.score} · голос жителей: {Math.round(s.share * 100)}%<br />Детей 6–17 лет: {s.r.out[0].v} · дефицит мест: {s.r.out[1].v}<br />Школа {s.r.head} · {s.costText}</div>
              </div>
            ))}
          </div>
          <a className="st-btn dark" href="/verdict" style={{ marginTop: 18 }}>Смотреть вердикт →</a>
        </div>
      </div>
    </div>
  );
}
