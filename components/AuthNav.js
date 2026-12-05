"use client";
import { useUser, signOut } from "@/lib/auth";
// Header buttons: guests see Войти / Регистрация, signed-in people see their name and Выйти.
export default function AuthNav({ cls = "st-pill", dark = "st-pill dark", accent }) {
  const u = useUser();
  if (u === undefined) return <span style={{ minWidth: 180 }} />;
  if (u) return (
    <>
      {u.role === "admin" && <a className={cls} href="/ops">Админ-панель</a>}
      <span className={cls} style={{ cursor: "default" }}>● {u.name}</span>
      <button className={cls} onClick={signOut} style={{ font: "inherit", cursor: "pointer" }}>Выйти</button>
    </>
  );
  return (<><a className={cls} href="/login">Войти</a><a className={dark} href="/register" style={accent}>Регистрация</a></>);
}
