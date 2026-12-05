"use client";
import "./site.css";
import { LogoA } from "@/components/Brand";
import { LangSwitch, useLang } from "@/lib/lang";

export default function NotFound() {
  const { pick } = useLang();
  return (
    <div className="st" style={{ display: "flex", flexDirection: "column", position: "relative", overflow: "hidden" }}>
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} aria-hidden="true">
        <g stroke="#ECEBE6" strokeWidth="22"><line x1="0" y1="200" x2="1440" y2="200" /><line x1="0" y1="700" x2="1440" y2="700" /><line x1="180" y1="0" x2="180" y2="900" /><line x1="1260" y1="0" x2="1260" y2="900" /></g>
        <polyline points="180,900 180,700 1260,700 1260,200 980,200" fill="none" stroke="#FF4D1F" strokeWidth="5" strokeDasharray="18 26" className="nf-dash" />
        <circle cx="980" cy="200" r="18" fill="#fff" stroke="#FF4D1F" strokeWidth="3" /><text x="980" y="208" textAnchor="middle" fontSize="22" fill="#FF4D1F" fontFamily="Netflix,Oswald,sans-serif">?</text>
      </svg>
      <header style={{ height: 72, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 clamp(16px,4vw,56px)", position: "relative" }}>
        <a href="/" style={{ textDecoration: "none" }}><LogoA size={24} /></a>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="st-mono">{pick("ОШИБКА 404 · МАРШРУТ НЕ НАЙДЕН", "404 ҚАТЕСІ · БАҒЫТ ТАБЫЛМАДЫ")}</span>
          <LangSwitch cls="st-pill" />
        </div>
      </header>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", position: "relative", padding: 20 }}>
        <div style={{ font: "400 clamp(160px,28vw,360px)/.8 Netflix,Oswald,sans-serif" }}>4<span style={{ color: "#FF4D1F" }}>0</span>4</div>
        <h1 className="st-h" style={{ fontSize: "clamp(36px,5vw,64px)" }}>
          {pick("ЭТОЙ УЛИЦЫ НЕТ", "БҰЛ КӨШЕ")} <span className="acc" style={{ display: "inline" }}>{pick("В ДВОЙНИКЕ", "ЕГІЗДЕ ЖОҚ")}</span>
        </h1>
        <p className="st-p" style={{ textAlign: "center" }}>
          {pick(
            "Даже скорая с зелёным коридором не нашла эту страницу. Возможно, её снесли или она ещё в стадии котлована.",
            "Тіпті жасыл дәлізі бар жедел жәрдем бұл бетті таппады. Мүмкін, ол өшірілген немесе әлі салынуда."
          )}
        </p>
        <div style={{ display: "flex", gap: 10, marginTop: 26, flexWrap: "wrap", justifyContent: "center" }}>
          <a className="st-btn ghost" href="/">{pick("На главную", "Басты бетке")}</a>
          <a className="st-btn dark" href="/city">{pick("Открыть карту города →", "Қала картасын ашу →")}</a>
        </div>
      </div>
      <style>{`@keyframes nfd{to{stroke-dashoffset:-44}}.nf-dash{animation:nfd 1.2s linear infinite}`}</style>
    </div>
  );
}
