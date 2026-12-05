"use client";
import { createContext, useContext, useEffect, useState } from "react";

const KEY = "qp-lang";
const LangCtx = createContext({
  lang: "ru",
  setLang: () => {},
  toggle: () => {},
  pick: (ru, kk) => ru,
});

export function LangProvider({ children }) {
  const [lang, setLangState] = useState("ru");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "kk" || saved === "ru") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {}
  }, []);

  const setLang = (next) => {
    const v = next === "kk" ? "kk" : "ru";
    setLangState(v);
    try {
      localStorage.setItem(KEY, v);
      document.documentElement.lang = v;
    } catch {}
  };

  const toggle = () => setLang(lang === "ru" ? "kk" : "ru");
  const pick = (ru, kk) => (lang === "kk" ? kk : ru);

  return (
    <LangCtx.Provider value={{ lang, setLang, toggle, pick }}>
      {children}
    </LangCtx.Provider>
  );
}

export function useLang() {
  return useContext(LangCtx);
}

export function LangSwitch({ cls = "st-pill", style }) {
  const { lang, setLang } = useLang();
  return (
    <span
      className={cls}
      role="group"
      aria-label="Language"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "0 10px",
        cursor: "pointer",
        userSelect: "none",
        ...style,
      }}
      onClick={() => setLang(lang === "ru" ? "kk" : "ru")}
      title={lang === "ru" ? "Тілді ауыстыру: Қазақша" : "Сменить язык: Русский"}
    >
      <span style={{ opacity: lang === "ru" ? 1 : 0.45, fontWeight: lang === "ru" ? 700 : 500 }}>РУС</span>
      <span style={{ opacity: 0.35 }}>/</span>
      <span style={{ opacity: lang === "kk" ? 1 : 0.45, fontWeight: lang === "kk" ? 700 : 500 }}>ҚАЗ</span>
    </span>
  );
}
