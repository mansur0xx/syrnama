"use client";
import { LogoA } from "@/components/Brand";
import { LangSwitch, useLang } from "@/lib/lang";

export default function AuthShell({ title, sub, children }) {
  const { pick } = useLang();
  return (
    <div className="st au">
      <div className="au-side" style={{ background: "#111", color: "#fff", padding: "36px 48px", display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: "100vh" }}>
        <a href="/" style={{ textDecoration: "none" }}><LogoA size={24} color="#fff" /></a>
        <div>
          <div className="st-eye">SYRNAMA</div>
          <h1 className="st-h"><span>{title[0]}</span><span className="acc">{title[1]}</span></h1>
          <p className="st-p" style={{ color: "#a3a39c" }}>{sub}</p>
        </div>
        <div className="st-mono" style={{ color: "#77776f" }}>
          {pick("ЖИТЕЛЯМ БЕСПЛАТНО · ДАННЫЕ ХРАНЯТСЯ В КАЗАХСТАНЕ", "ТҰРҒЫНДАРҒА ТЕГІН · ДЕРЕКТЕР ҚАЗАҚСТАНДА САҚТАЛАДЫ")}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", padding: "36px clamp(16px,5vw,56px)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <a href="/city" style={{ fontSize: 13, color: "#55554f", textDecoration: "none" }}>← {pick("К платформе", "Платформаға оралу")}</a>
          <LangSwitch cls="st-pill" />
        </div>
        <div style={{ width: "100%", maxWidth: 460, margin: "auto" }}>{children}</div>
      </div>
    </div>
  );
}
