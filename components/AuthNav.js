"use client";
import { useUser, signOut } from "@/lib/auth";
import { useLang } from "@/lib/lang";

// Header buttons: guests see Войти / Регистрация, signed-in people see their name and Выйти.
export default function AuthNav({ cls = "st-pill", dark = "st-pill dark", accent }) {
  const u = useUser();
  const { pick } = useLang();
  if (u === undefined) return <span style={{ minWidth: 180 }} />;
  if (u) return (
    <>
      {u.role === "admin" && <a className={cls} href="/ops">{pick("Админ-панель", "Әкімші панелі")}</a>}
      <span className={cls} style={{ cursor: "default" }}>● {u.name}</span>
      <button className={cls} onClick={signOut} style={{ font: "inherit", cursor: "pointer" }}>{pick("Выйти", "Шығу")}</button>
    </>
  );
  return (
    <>
      <a className={cls} href="/login">{pick("Войти", "Кіру")}</a>
      <a className={dark} href="/register" style={accent}>{pick("Регистрация", "Тіркелу")}</a>
    </>
  );
}
