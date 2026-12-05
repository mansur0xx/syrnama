"use client";
import "../site.css";
import { useState } from "react";
import AuthShell from "@/components/auth/AuthShell";
import { signIn } from "@/lib/residents";
import { useUser } from "@/lib/auth";

export default function Login() {
  const [login, setLogin] = useState(""), [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const u = useUser();
  if (u) { if (typeof location !== "undefined") location.replace(u.role === "admin" ? "/ops" : "/city"); return null; }
  const ok = login.trim().length >= 3 && pw.length >= 4 && !busy;
  const submit = async (e) => {
    e.preventDefault(); if (!ok) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ login, password: pw }) }).then((x) => x.json());
      if (r.admin) { localStorage.setItem("syr-user", JSON.stringify({ name: "Акимат", login, role: "admin" })); location.href = "/ops"; return; }
      if (await signIn(login, pw)) { location.href = "/city"; return; }
      setErr("Неверный логин или пароль");
    } catch { setErr("Нет связи с сервером, попробуйте ещё раз"); }
    setBusy(false);
  };
  return (
    <AuthShell title={["С ВОЗВРАЩЕНИЕМ", "В ГОРОД"]} sub="Жители входят в аккаунт, который создали при регистрации. Сотрудники акимата входят по логину и паролю, выданным администратором: такой аккаунт нельзя создать самому.">
      <form onSubmit={submit}>
        <h2 className="st-h" style={{ fontSize: 52 }}>ВОЙТИ</h2>
        <label className="st-lab">Логин</label><input className="st-in" name="login" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="Ваш логин" />
        <label className="st-lab">Пароль</label><input className="st-in" name="password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Пароль" />
        {err && <div className="au-err" style={{ color: "#DC2626", fontSize: 13, marginTop: 10 }}>{err}</div>}
        <button className="st-btn" type="submit" style={{ width: "100%", marginTop: 16 }} disabled={!ok}>{busy ? "Проверяем…" : "Войти →"}</button>
        <button className="st-btn ghost" type="button" style={{ width: "100%", marginTop: 10 }} disabled>Войти через eGov (ЭЦП) · скоро</button>
        <p style={{ fontSize: 14, color: "#55554f", marginTop: 22, textAlign: "center" }}>Вы житель и ещё нет аккаунта? <a href="/register" style={{ color: "#111", fontWeight: 600 }}>Регистрация</a></p>
      </form>
    </AuthShell>
  );
}
