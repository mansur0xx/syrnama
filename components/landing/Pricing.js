"use client";
import { useState } from "react";
import { LogoA } from "@/components/Brand";

const PLANS = [
  { who: "РАЙОН · СТАРТ", name: "ПИЛОТ", m: "0 тг", y: "0 тг", um: "3 месяца", uy: "3 месяца", nm: "Потом переход на «Город» или отказ", ny: "Потом переход на «Город» или отказ", feats: ["Один район города", "Двойник трафика и скорая", "Симуляция стройки на 3 участках", "5 пользователей", "Поддержка в чате"], cta: "Посмотреть демо", href: "/city" },
  { who: "АКИМАТ ГОРОДА", name: "ГОРОД", m: "1,9 млн тг", y: "18,2 млн тг", um: "в месяц", uy: "в год", nm: "22,8 млн тг в год. При оплате сразу за год: 18,2 млн", ny: "Это 1,52 млн в месяц. Экономия 4,6 млн тг за год", feats: ["Весь город в двойнике", "Админ-панель: объекты, расчёты, тендер", "AI-объяснения на KZ и RU", "Правовая основа в каждом вердикте", "50 пользователей, роли и журнал", "Выгрузка вердиктов в PDF"], cta: "Посмотреть демо", href: "/city", hot: true },
  { who: "ОБЛАСТЬ · ВЕДОМСТВА", name: "ОБЛАСТЬ", m: "По запросу", y: "По запросу", um: "", uy: "", nm: "Договор и SLA", ny: "Договор и SLA", feats: ["Несколько городов и районов", "API и выгрузки для ведомств", "Размещение на серверах заказчика", "Подключение к АСУДД через партнёров", "SLA 99,9% и выделенная команда"], cta: "Посмотреть демо", href: "/city" },
];

export function Pricing() {
  const [year, setYear] = useState(false);
  return (
    <section id="pricing" className="lp-s pr">
      <div className="pr-head">
        <div><div className="pr-eye">ТАРИФЫ · B2G И B2B</div><h2 className="lp-h"><span>Для городов</span><span className="acc">и бизнеса</span></h2></div>
        <div className="pr-sw"><button className={!year ? "on" : ""} onClick={() => setYear(false)}>Помесячно</button><button className={year ? "on" : ""} onClick={() => setYear(true)}>За год <b>−20%</b></button></div>
      </div>
      <div className="pr-grid">
        {PLANS.map((p) => (
          <div key={p.name} className={"pr-card" + (p.hot ? " hot" : "")}>
            {p.hot && <i className="pr-badge">ВЫБОР АКИМАТОВ</i>}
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
        <div><div className="pr-who" style={{ color: "#FF4D1F" }}>РАЗОВО · B2B</div><div className="pr-name" style={{ fontSize: 34, marginTop: 8 }}>ПРОВЕРКА УЧАСТКА</div></div>
        <div><b className="pr-price" style={{ fontSize: 30 }}>{year ? "360 000 тг" : "450 000 тг"}</b><div className="pr-note">за участок, отчёт за 24 часа</div></div>
        <div><b>Застройщикам:</b> нагрузка на дороги, школы, воду до покупки земли</div>
        <div><b>Страховым и банкам:</b> риск подтопления и доезда скорой по адресу</div>
        <a href="/register" className="pr-cta" style={{ width: "auto", padding: "0 22px" }}>Заказать →</a>
      </div>
      <div className="pr-fine">ЦЕНЫ ОРИЕНТИРОВОЧНЫЕ, БЕЗ НДС. ДЛЯ ГОСОРГАНОВ ЗАКУПКА ЧЕРЕЗ ПОРТАЛ ГОСЗАКУПОК.</div>
    </section>
  );
}

export function SiteFooter() {
  const cols = [
    ["ПРОДУКТ", [["Карта и скорая", "/city"], ["Голос жителей", "/voice"], ["Вердикт", "/verdict"], ["Тарифы", "/pricing"]]],
    ["ДЛЯ КОГО", [["Акиматам", "/pricing"], ["Застройщикам", "/pricing"], ["Службе скорой", "/city"], ["Жителям", "/voice"]]],
    ["АККАУНТ", [["Войти", "/login"], ["Регистрация жителя", "/register"], ["Вход для акимата", "/login"]]],
  ];
  return (
    <footer className="ft">
      <div className="ft-grid">
        <div>
          <LogoA size={30} color="#fff" />
          <p>Сырнама — «рассказ Сыра». Цифровой двойник Кызылорды для решений, которые можно проверить.</p>
        </div>
        {cols.map(([t, ls]) => <div key={t}><div className="ft-h">{t}</div>{ls.map(([n, h]) => <a key={n} href={h}>{n}</a>)}</div>)}
      </div>
      <div className="ft-big">SYRNAMA<span>.</span></div>
      <div className="ft-bot"><span>© 2026 SYRNAMA · КЫЗЫЛОРДА</span><span>СИМУЛЯЦИЯ · К РЕАЛЬНЫМ СВЕТОФОРАМ НЕ ПОДКЛЮЧЕНО</span><span>ҚАЗ · РУС</span></div>
    </footer>
  );
}
