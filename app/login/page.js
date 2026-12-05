"use client";
import "../site.css";
import { useState } from "react";
import AuthShell from "@/components/auth/AuthShell";
import { signIn } from "@/lib/residents";
import { useUser } from "@/lib/auth";
import { useLang } from "@/lib/lang";

export default function Login() {
  const { pick } = useLang();
  const [login, setLogin] = useState(""), [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const u = useUser();
  if (u) { if (typeof location !== "undefined") location.replace(u.role === "admin" ? "/ops" : "/city"); return null; }
  const ok = login.trim().length >= 3 && pw.length >= 4 && !busy;
  const submit = async (e) => {
    e.preventDefault(); if (!ok) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ login, password: pw }) }).then((x) => x.json());
      if (r.admin) { localStorage.setItem("syr-user", JSON.stringify({ name: pick("Акимат", "Әкімдік"), login, role: "admin" })); location.href = "/ops"; return; }
      if (await signIn(login, pw)) { location.href = "/city"; return; }
      setErr(pick("Неверный логин или пароль", "Логин немесе құпиясөз қате"));
    } catch { setErr(pick("Нет связи с сервером, попробуйте ещё раз", "Сервермен байланыс жоқ, қайта көріңіз")); }
    setBusy(false);
  };
  return (
    <AuthShell
      title={[pick("С ВОЗВРАЩЕНИЕМ", "ҚАЙТА ОРАЛУЫҢЫЗБЕН"), pick("В ГОРОД", "ҚАЛАҒА")]}
      sub={pick(
        "Жители входят в аккаунт, который создали при регистрации. Сотрудники акимата входят по логину и паролю, выданным администратором: такой аккаунт нельзя создать самому.",
        "Тұрғындар тіркелу кезінде жасаған аккаунтпен кіреді. Әкімдік қызметкерлері әкімші берген логин мен құпиясөз арқылы кіреді."
      )}
    >
      <form onSubmit={submit}>
        <h2 className="st-h" style={{ fontSize: 52 }}>{pick("ВОЙТИ", "КІРУ")}</h2>
        <label className="st-lab">{pick("Логин", "Логин")}</label>
        <input className="st-in" name="login" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} placeholder={pick("Ваш логин", "Логиніңіз")} />
        <label className="st-lab">{pick("Пароль", "Құпиясөз")}</label>
        <input className="st-in" name="password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={pick("Пароль", "Құпиясөз")} />
        {err && <div className="au-err" style={{ color: "#DC2626", fontSize: 13, marginTop: 10 }}>{err}</div>}
        <button className="st-btn" type="submit" style={{ width: "100%", marginTop: 16 }} disabled={!ok}>{busy ? pick("Проверяем…", "Тексеруде…") : pick("Войти →", "Кіру →")}</button>
        <button className="st-btn ghost" type="button" style={{ width: "100%", marginTop: 10 }} disabled>{pick("Войти через eGov (ЭЦП) · скоро", "eGov (ЭЦҚ) арқылы кіру · жақында")}</button>
        <p style={{ fontSize: 14, color: "#55554f", marginTop: 22, textAlign: "center" }}>
          {pick("Вы житель и ещё нет аккаунта?", "Сіз тұрғынсыз және аккаунтыңыз жоқ па?")}{" "}
          <a href="/register" style={{ color: "#111", fontWeight: 600 }}>{pick("Регистрация", "Тіркелу")}</a>
        </p>
      </form>
    </AuthShell>
  );
}
