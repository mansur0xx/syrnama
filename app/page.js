"use client";
import { useEffect, useRef, useState } from "react";
import Particles from "@/components/landing/Particles";
import { LogoA, LogoB } from "@/components/Brand";
import Backdrop from "@/components/landing/Backdrop";
import dynamic from "next/dynamic";
const ScrollStory = dynamic(() => import("@/components/landing/ScrollStory"), { ssr: false, loading: () => <section className="ss" style={{ height: "100vh" }} /> });
import "@fontsource/oswald/cyrillic-ext-500.css"; // only Kazakh letters (Ә Ғ Қ Ң Ө Ұ Ү Һ) that Bebas does not have
import "./landing.css";

const L = {
  ru: {
    nav: [["story", "Видео"], ["s3", "Сырдарья"]],
    login: "Открыть платформу",
    h0: ["Город, который", "думает наперёд"],
    p0: "Syrnama — цифровой двойник Кызылорды на настоящей карте. Скорая без красного света, стройка сначала в модели, решения с цифрами и законами.",
    more: "Смотреть видео",
    start: "Открыть платформу",
    h1: ["Один голос.", "Одно решение."],
    steps: ["Слышит", "Понимает", "Действует"],
    p1: "Казахский и русский, текст, голос и фото. AI понимает суть, срочность и адрес за секунды.",
    h2: ["Вся Кызылорда", "на одной карте"],
    p2: "Похожие жалобы собираются в горячие точки. Акимат видит, где болит город, раньше, чем там станет хуже.",
    h3: ["Сырдарья", "под контролем"],
    p3: "Уровень реки",
    p3b: "жителей под угрозой",
    h4: ["От одного города", "до 20 регионов"],
    p4: "Одна остановленная повторная закупка окупает подписку акимата на десятки лет. ≈1 ₸ за обращение.",
    end: "Открыть платформу",
    meaning: "Сыр — наш край и река. Нама — послание.",
    facts: [["16", "районов на карте"], ["2", "языка: KZ и RU"], ["5", "направлений города"], ["24/7", "приём обращений"]],
  },
  kk: {
    nav: [["story", "Видео"], ["s3", "Сырдария"]],
    login: "Платформаны ашу",
    h0: ["Алдын ала", "ойлайтын қала"],
    p0: "Syrnama — нақты картадағы Қызылорданың цифрлық егізі. Қызыл шамсыз жедел жәрдем, алдымен модельде құрылыс, цифр мен заңға сүйенген шешім.",
    more: "Бейнені көру",
    start: "Платформаны ашу",
    h1: ["Бір дауыс.", "Бір шешім."],
    steps: ["Естиді", "Түсінеді", "Әрекет етеді"],
    p1: "Қазақша және орысша, мәтін, дауыс және фото. AI мәнін, шұғылдығын және мекенжайын бірнеше секундта түсінеді.",
    h2: ["Бүкіл Қызылорда", "бір картада"],
    p2: "Ұқсас өтініштер ыстық нүктелерге жиналады. Әкімдік қаланың ауырған жерін жағдай нашарламай тұрып көреді.",
    h3: ["Сырдария", "бақылауда"],
    p3: "Өзен деңгейі",
    p3b: "тұрғынға қауіп төнген",
    h4: ["Бір қаладан", "20 өңірге дейін"],
    p4: "Бір тоқтатылған қайта сатып алу әкімдік жазылымын ондаған жылға ақтайды. Бір өтініш ≈1 ₸.",
    end: "Платформаны ашу",
    meaning: "Сыр — біздің өңір мен өзен. Нама — жолдау.",
    facts: [["16", "аудан картада"], ["2", "тіл: KZ және RU"], ["5", "қала бағыты"], ["24/7", "өтініш қабылдау"]],
  },
};

export default function Landing() {
  const [lang, setLang] = useState("ru");
  const t = L[lang];

  useEffect(() => {
    const saved = localStorage.getItem("qp-lang");
    if (saved === "kk" || saved === "ru") setLang(saved);
  }, []);
  useEffect(() => { localStorage.setItem("qp-lang", lang); document.documentElement.lang = lang; }, [lang]);

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("in", e.isIntersecting)), { threshold: 0.25 });
    document.querySelectorAll(".rv").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [lang]);

  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="lp">
      <Backdrop />
      <Particles />

      <header className="lp-nav">
        <a href="/" className="lp-logo" aria-label="Syrnama"><Logo /></a>
        <nav className="lp-links" style={{ visibility: "hidden" }} />
        <div className="lp-right">
          <button className="lp-pill" onClick={() => setLang(lang === "ru" ? "kk" : "ru")} title={lang === "ru" ? "Тілді ауыстыру: қазақша" : "Сменить язык: русский"}>{lang === "ru" ? "РУС" : "ҚАЗ"}</button>
          <a className="lp-pill" href="/city" style={{ background: "#111", color: "#fff", borderColor: "#111" }}>{t.login} →</a>
        </div>
      </header>

      <section id="s0" className="lp-s hero" data-scene="river">
        <div className="lp-hero rv">
          <h1 className="lp-h"><span>{t.h0[0]}</span><span className="acc">{t.h0[1]}</span></h1>
          <p className="lp-p">{t.p0}</p>
          <div className="lp-ctas">
            <button className="lp-btn ghost" onClick={() => go("story")}>{t.more}</button>
            <a className="lp-btn dark" href="/city">{t.start}<i>→</i></a>
          </div>
        </div>
      </section>

      <div id="story"><ScrollStory /></div>

      <section id="s3" className="lp-s tall" data-scene="flood">
        <div className="lp-sticky">
          <div className="lp-block rv">
            <h2 className="lp-h"><span>{t.h3[0]}</span><span className="acc">{t.h3[1]}</span></h2>
          </div>
          <Level t={t} />
        </div>
      </section>

      <section id="s5" className="lp-s end" data-scene="pulse">
        <div className="lp-end rv">
          <div className="lp-word">SYR<span>NAMA</span></div>
          <p className="lp-mean">{t.meaning}</p>
          <a className="lp-btn dark" href="/city">{t.end}<i>→</i></a>
        </div>
      </section>
    </div>
  );
}

function Logo() {
  return <LogoA size={26} />;
}

// river level: scrubbed by scroll inside the tall section
function Level({ t }) {
  const ref = useRef(null);
  const [v, setV] = useState({ cm: -20, ppl: 0 });
  useEffect(() => {
    let raf;
    const loop = () => {
      const sec = ref.current?.closest("section");
      if (sec) {
        const r = sec.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight)));
        const cm = Math.round(-20 + p * 100);
        const ppl = [[0, 4200], [20, 1800], [35, 3100], [50, 2400], [70, 2900]].filter(([th]) => cm >= th).reduce((s, z) => s + z[1], 0);
        setV((o) => (o.cm === cm && o.ppl === ppl ? o : { cm, ppl }));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="lp-level rv" ref={ref}>
      <div><span>{t.p3}</span><b className={v.cm >= 0 ? "acc" : ""}>{v.cm > 0 ? <span className="sign">+</span> : v.cm < 0 ? <span className="sign">−</span> : ""}{Math.abs(v.cm)} СМ</b></div>
      <div><span>{t.p3b}</span><b className={v.ppl ? "acc" : ""}>{v.ppl.toLocaleString("ru-RU")}</b></div>
    </div>
  );
}
