"use client";
import { useState } from "react";
import { LogoA } from "@/components/Brand";
import { useLang } from "@/lib/lang";

const PLANS_I18N = {
  ru: [
    { who: "РАЙОН · СТАРТ", name: "ПИЛОТ", m: "0 тг", y: "0 тг", um: "3 месяца", uy: "3 месяца", nm: "Потом переход на «Город» или отказ", ny: "Потом переход на «Город» или отказ", feats: ["Один район города", "Двойник трафика и скорая", "Симуляция стройки на 3 участках", "5 пользователей", "Поддержка в чате"], cta: "Посмотреть демо", href: "/city" },
    { who: "АКИМАТ ГОРОДА", name: "ГОРОД", m: "1,9 млн тг", y: "18,2 млн тг", um: "в месяц", uy: "в год", nm: "22,8 млн тг в год. При оплате сразу за год: 18,2 млн", ny: "Это 1,52 млн в месяц. Экономия 4,6 млн тг за год", feats: ["Весь город в двойнике", "Админ-панель: объекты, расчёты, тендер", "AI-объяснения на KZ и RU", "Правовая основа в каждом вердикте", "50 пользователей, роли и журнал", "Выгрузка вердиктов в PDF"], cta: "Посмотреть демо", href: "/city", hot: true },
    { who: "ОБЛАСТЬ · ВЕДОМСТВА", name: "ОБЛАСТЬ", m: "По запросу", y: "По запросу", um: "", uy: "", nm: "Договор и SLA", ny: "Договор и SLA", feats: ["Несколько городов и районов", "API и выгрузки для ведомств", "Размещение на серверах заказчика", "Подключение к АСУДД через партнёров", "SLA 99,9% и выделенная команда"], cta: "Посмотреть демо", href: "/city" },
  ],
  kk: [
    { who: "АУДАН · БАСТАУ", name: "ПИЛОТ", m: "0 ₸", y: "0 ₸", um: "3 ай", uy: "3 ай", nm: "Кейін «Қала» тарифіне өту немесе бас тарту", ny: "Кейін «Қала» тарифіне өту немесе бас тарту", feats: ["Қаланың бір ауданы", "Трафик егізі және жедел жәрдем", "3 учаскеде құрылыс симуляциясы", "5 пайдаланушы", "Чатта қолдау"], cta: "Демоны көру", href: "/city" },
    { who: "ҚАЛА ӘКІМДІГІ", name: "ҚАЛА", m: "1,9 млн ₸", y: "18,2 млн ₸", um: "айына", uy: "жылына", nm: "Жылына 22,8 млн ₸. Жылдық төлемде: 18,2 млн ₸", ny: "Айына 1,52 млн ₸. Жылына 4,6 млн ₸ үнем", feats: ["Бүкіл қала цифрлық егізде", "Әкімші панелі: нысандар, есеп, тендер", "ҚАЗ және РУС тілінде AI-түсіндірме", "Әр вердиктте құқықтық негіз", "50 пайдаланушы, рөлдер және журнал", "Вердикттерді PDF форматында жүктеу"], cta: "Демоны көру", href: "/city", hot: true },
    { who: "ОБЛЫС · ВЕДОМСТВОЛАР", name: "ОБЛЫС", m: "Сұрау бойынша", y: "Сұрау бойынша", um: "", uy: "", nm: "Келісімшарт және SLA", ny: "Келісімшарт және SLA", feats: ["Бірнеше қала мен аудан", "Ведомстволарға арналған API және экспорт", "Тапсырыс беруші серверінде орналастыру", "Серіктестер арқылы АСУДД-ге қосылу", "SLA 99,9% және жеке команда"], cta: "Демоны көру", href: "/city" },
  ],
};

export function Pricing() {
  const { lang, pick } = useLang();
  const [year, setYear] = useState(false);
  const plans = PLANS_I18N[lang] || PLANS_I18N.ru;
  return (
    <section id="pricing" className="lp-s pr">
      <div className="pr-head">
        <div>
          <div className="pr-eye">{pick("ТАРИФЫ · B2G И B2B", "ТАРИФТЕР · B2G ЖӘНЕ B2B")}</div>
          <h2 className="lp-h"><span>{pick("Для городов", "Қалалар мен")}</span><span className="acc">{pick("и бизнеса", "бизнес үшін")}</span></h2>
        </div>
        <div className="pr-sw">
          <button className={!year ? "on" : ""} onClick={() => setYear(false)}>{pick("Помесячно", "Ай сайын")}</button>
          <button className={year ? "on" : ""} onClick={() => setYear(true)}>{pick("За год", "Жылдық")} <b>−20%</b></button>
        </div>
      </div>
      <div className="pr-grid">
        {plans.map((p) => (
          <div key={p.name} className={"pr-card" + (p.hot ? " hot" : "")}>
            {p.hot && <i className="pr-badge">{pick("ВЫБОР АКИМАТОВ", "ӘКІМДІКТЕР ТАҢДАУЫ")}</i>}
            <div className="pr-who">{p.who}</div>
            <div className="pr-name">{p.name}</div>
            <div className="pr-price"><b>{year ? p.y : p.m}</b><span>{year ? p.uy : p.um}</span></div>
            <div className="pr-note">{year ? p.ny : p.nm}</div>
            <ul>{p.feats.map((f) => <li key={f}>{f}</li>)}</ul>
            <a href={p.href} className="pr-cta">{p.cta} →</a>
          </div>
        ))}
      </div>
      <div className="pr-one">
        <div><div className="pr-who" style={{ color: "#FF4D1F" }}>{pick("РАЗОВО · B2B", "БІР РЕТТІК · B2B")}</div><div className="pr-name" style={{ fontSize: 34, marginTop: 8 }}>{pick("ПРОВЕРКА УЧАСТКА", "УЧАСКЕНІ ТЕКСЕРУ")}</div></div>
        <div><b className="pr-price" style={{ fontSize: 30 }}>{year ? "360 000 ₸" : "450 000 ₸"}</b><div className="pr-note">{pick("за участок, отчёт за 24 часа", "бір учаске үшін, 24 сағатта есеп")}</div></div>
        <div><b>{pick("Застройщикам:", "Құрылыс салушыларға:")}</b> {pick("нагрузка на дороги, школы, воду до покупки земли", "жер сатып алмай тұрып жол, мектеп, су жүктемесін тексеру")}</div>
        <div><b>{pick("Страховым и банкам:", "Сақтандыру және банктерге:")}</b> {pick("риск подтопления и доезда скорой по адресу", "мекенжай бойынша су басу және жедел жәрдем жету тәуекелі")}</div>
        <a href="/register" className="pr-cta" style={{ width: "auto", padding: "0 22px" }}>{pick("Заказать →", "Тапсырыс беру →")}</a>
      </div>
      <div className="pr-fine">{pick("ЦЕНЫ ОРИЕНТИРОВОЧНЫЕ, БЕЗ НДС. ДЛЯ ГОСОРГАНОВ ЗАКУПКА ЧЕРЕЗ ПОРТАЛ ГОСЗАКУПОК.", "БАҒАЛАР ШАМАМЕН, ҚҚС-СЫЗ КӨРСЕТІЛГЕН. МЕМЛЕКЕТТІК ОРГАНДАР ҮШІН МЕМЛЕКЕТТІК САТЫП АЛУ ПОРТАЛЫ АРҚЫЛЫ.")}</div>
    </section>
  );
}

export function SiteFooter() {
  const { lang, setLang, pick } = useLang();
  const cols = lang === "kk"
    ? [
        ["ӨНІМ", [["Карта және жедел жәрдем", "/city"], ["Тұрғындар дауысы", "/voice"], ["Вердикт", "/verdict"], ["Тарифтер", "/pricing"]]],
        ["КІМГЕ АРНАЛҒАН", [["Әкімдіктерге", "/pricing"], ["Құрылыс салушыларға", "/pricing"], ["Жедел жәрдемге", "/city"], ["Тұрғындарға", "/voice"]]],
        ["АККАУНТ", [["Кіру", "/login"], ["Тұрғынды тіркеу", "/register"], ["Әкімдікке кіру", "/login"]]],
      ]
    : [
        ["ПРОДУКТ", [["Карта и скорая", "/city"], ["Голос жителей", "/voice"], ["Вердикт", "/verdict"], ["Тарифы", "/pricing"]]],
        ["ДЛЯ КОГО", [["Акиматам", "/pricing"], ["Застройщикам", "/pricing"], ["Службе скорой", "/city"], ["Жителям", "/voice"]]],
        ["АККАУНТ", [["Войти", "/login"], ["Регистрация жителя", "/register"], ["Вход для акимата", "/login"]]],
      ];
  return (
    <footer className="ft">
      <div className="ft-grid">
        <div>
          <LogoA size={30} color="#fff" />
          <p>{pick("Сырнама — «рассказ Сыра». Цифровой двойник Кызылорды для решений, которые можно проверить.", "Сырнама — «Сыр баяны». Тексеруге болатын шешімдерге арналған Қызылорданың цифрлық егізі.")}</p>
        </div>
        {cols.map(([t, ls]) => <div key={t}><div className="ft-h">{t}</div>{ls.map(([n, h]) => <a key={n} href={h}>{n}</a>)}</div>)}
      </div>
      <div className="ft-big">SYRNAMA<span>.</span></div>
      <div className="ft-bot">
        <span>© 2026 SYRNAMA · {pick("КЫЗЫЛОРДА", "ҚЫЗЫЛОРДА")}</span>
        <span>{pick("СИМУЛЯЦИЯ · К РЕАЛЬНЫМ СВЕТОФОРАМ НЕ ПОДКЛЮЧЕНО", "СИМУЛЯЦИЯ · НАҚТЫ БАҒДАРШАМДАРҒА ҚОСЫЛМАҒАН")}</span>
        <span style={{ cursor: "pointer" }} onClick={() => setLang(lang === "ru" ? "kk" : "ru")}>ҚАЗ · РУС</span>
      </div>
    </footer>
  );
}
