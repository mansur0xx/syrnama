"use client";
import "../site.css";
import { useState } from "react";
import AuthShell from "@/components/auth/AuthShell";
import { register } from "@/lib/residents";
import { useUser } from "@/lib/auth";

export default function Register() {
  const [f, setF] = useState({ name: "", phone: "", login: "", password: "" }), [agree, setAgree] = useState(true), [err, setErr] = useState(""), [done, setDone] = useState(false);
  const u = useUser();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const n = f.password.length, score = !n ? 0 : n < 6 ? 1 : n < 8 ? 2 : /[0-9]/.test(f.password) && /[A-ZА-Я]/.test(f.password) ? 4 : 3;
  const cols = ["#DC2626", "#F59E0B", "#84CC16", "#16A34A"];
  const ok = f.name.trim() && f.phone.trim().length > 5 && /^[a-zA-Z0-9_.-]{3,}$/.test(f.login.trim()) && n >= 6 && agree;
  const submit = async (e) => { e.preventDefault(); if (!ok) return; const m = await register(f); if (m) setErr(m); else setDone(true); };
  if (u && !done) { if (typeof location !== "undefined") location.replace("/city"); return null; }
  if (done) return (
    <AuthShell title={["ДОБРО", "ПОЖАЛОВАТЬ"]} sub="Аккаунт жителя создан.">
      <div className="st-rise" style={{ textAlign: "center" }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#16A34A", color: "#fff", display: "grid", placeItems: "center", fontSize: 28, margin: "0 auto" }}>✓</div>
        <h2 className="st-h" style={{ fontSize: 56 }}>АККАУНТ СОЗДАН</h2>
        <p className="st-p" style={{ margin: "12px auto 0" }}>Логин: <b>{f.login.trim().toLowerCase()}</b>. Демо-режим: аккаунт сохранён в этом браузере.</p>
        <a className="st-btn dark" href="/voice" style={{ marginTop: 24, width: "100%" }}>Проголосовать за объект →</a>
        <a className="st-btn ghost" href="/city" style={{ marginTop: 10, width: "100%" }}>Открыть карту города</a>
      </div>
    </AuthShell>
  );
  return (
    <AuthShell title={["ГОРОД ЖДЁТ", "ВАШЕГО ГОЛОСА"]} sub="Регистрация только для жителей. Вы голосуете за объекты и видите, как ваше мнение сверяется с расчётом. Акимат получает доступ отдельно, не через эту форму.">
      <form onSubmit={submit}>
        <h2 className="st-h" style={{ fontSize: 52 }}>РЕГИСТРАЦИЯ ЖИТЕЛЯ</h2>
        <p className="st-p" style={{ fontSize: 14, marginTop: 6 }}>Две минуты. Бесплатно навсегда.</p>
        <label className="st-lab">Имя и фамилия</label><input className="st-in" name="name" value={f.name} onChange={set("name")} placeholder="Айгерим Сейткали" />
        <label className="st-lab">Телефон</label><input className="st-in" name="phone" value={f.phone} onChange={set("phone")} placeholder="+7 700 000 00 00" />
        <label className="st-lab">Логин (латиница, от 3 символов)</label><input className="st-in" name="login" autoComplete="username" value={f.login} onChange={set("login")} placeholder="aigerim" />
        <label className="st-lab">Пароль</label><input className="st-in" name="password" type="password" autoComplete="new-password" value={f.password} onChange={set("password")} placeholder="Минимум 6 символов" />
        <div style={{ display: "flex", gap: 4, margin: "8px 0 4px" }}>{[0, 1, 2, 3].map((i) => <i key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: i < score ? cols[score - 1] : "#ECEBE6" }} />)}</div>
        <div style={{ fontSize: 12, color: "#7a7a73" }}>{["Добавьте пароль", "Слабый пароль", "Средний", "Хороший", "Надёжный пароль"][score]}</div>
        <label style={{ display: "flex", gap: 10, fontSize: 13, color: "#55554f", margin: "14px 0 4px", cursor: "pointer" }}><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />Согласен с обработкой персональных данных по закону РК</label>
        {err && <div style={{ color: "#DC2626", fontSize: 13, marginTop: 8 }}>{err}</div>}
        <button className="st-btn" type="submit" style={{ width: "100%", marginTop: 16 }} disabled={!ok}>Создать аккаунт →</button>
        <p style={{ fontSize: 14, color: "#55554f", marginTop: 22, textAlign: "center" }}>Уже есть аккаунт? <a href="/login" style={{ color: "#111", fontWeight: 600 }}>Войти</a></p>
      </form>
    </AuthShell>
  );
}
