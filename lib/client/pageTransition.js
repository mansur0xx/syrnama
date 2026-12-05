// Syrnama · фирменный переход «оранжевая панель».
// Один модуль для ссылок, SPA-роутера и переходов между страницами.
// Анимируется только transform (Web Animations API). Цвет, шрифт и тайминги в TRANSITION.

export const TRANSITION = {
  color: "#FF4D1F",          // фон панели
  textColor: "#111111",      // цвет слов
  font: '"Netflix","Oswald","Arial Narrow",sans-serif', // Bebas Neue
  fontSize: "15vw",
  easing: "cubic-bezier(.65,0,.35,1)",
  inMs: 650,                 // въезд слева направо
  holdMs: 650,               // панель стоит, за ней меняется контент
  outMs: 700,                // уезд вправо
  wordMs: 750, wordDelay: 250, wordStep: 110, wordShift: -70,
  headerZ: 10000,            // шапка выше панели (дай шапке z-index: 10000)
  panelZ: 9999,
  storageKey: "syr-transition",
  safetyMs: 3000,            // предохранитель на новой странице
};

let busy = false;
let panel = null;
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const raf2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function ensurePanel() {
  if (panel && document.body.contains(panel)) return panel;
  panel = document.createElement("div");
  panel.setAttribute("aria-hidden", "true");
  Object.assign(panel.style, {
    position: "fixed", inset: "0", zIndex: String(TRANSITION.panelZ), background: TRANSITION.color,
    display: "flex", alignItems: "center", justifyContent: "center", gap: "0.18em", flexWrap: "wrap",
    padding: "0 4vw", boxSizing: "border-box", pointerEvents: "none",
    transform: "translate3d(-100%,0,0)", willChange: "transform", backfaceVisibility: "hidden",
    font: `400 ${TRANSITION.fontSize}/0.9 ${TRANSITION.font}`, color: TRANSITION.textColor,
    letterSpacing: ".02em", textTransform: "uppercase",
  });
  document.body.appendChild(panel);
  return panel;
}

function setWords(label, animate) {
  const p = ensurePanel();
  p.textContent = "";
  String(label || "").split(/\s+/).filter(Boolean).forEach((w, i) => {
    const s = document.createElement("span");
    s.textContent = w;
    s.style.display = "inline-block";
    s.style.willChange = "transform, opacity";
    p.appendChild(s);
    if (animate) {
      s.animate(
        [{ transform: `translate3d(${TRANSITION.wordShift}px,0,0)`, opacity: 0 }, { transform: "translate3d(0,0,0)", opacity: 1 }],
        { duration: TRANSITION.wordMs, delay: TRANSITION.wordDelay + i * TRANSITION.wordStep, easing: TRANSITION.easing, fill: "both" }
      );
    }
  });
}

function cover(label) {
  const p = ensurePanel();
  setWords(label, true);
  return p.animate([{ transform: "translate3d(-100%,0,0)" }, { transform: "translate3d(0,0,0)" }],
    { duration: TRANSITION.inMs, easing: TRANSITION.easing, fill: "forwards" }).finished;
}

async function reveal() {
  const p = ensurePanel();
  await raf2();
  await p.animate([{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(100%,0,0)" }],
    { duration: TRANSITION.outMs, easing: TRANSITION.easing, fill: "forwards" }).finished;
  p.style.transform = "translate3d(-100%,0,0)";
  p.getAnimations().forEach((a) => a.cancel());
  document.documentElement.style.background = "";
}

// 1) Внутри страницы / SPA: закрыть → work() (смена контента, router.push) → открыть.
export async function runTransition(label, work) {
  if (busy) return;
  if (reduced()) { await work?.(); return; }
  busy = true;
  try {
    await cover(label);
    const started = performance.now();
    await work?.();                                   // тяжёлая работа за неподвижной панелью
    const left = TRANSITION.holdMs - (performance.now() - started);
    if (left > 0) await sleep(left);
    await reveal();
  } finally { busy = false; }
}

// 2) Переход на другую страницу (полная загрузка): въезд → animation.finished → уход.
export async function navigateWithTransition(href, label) {
  if (busy) return;
  if (reduced()) { window.location.assign(href); return; }
  busy = true;
  document.querySelectorAll("video").forEach((v) => v.pause());
  window.dispatchEvent(new CustomEvent("syr:transition-leave"));   // слушай это, чтобы остановить WebGL
  await cover(label);
  document.documentElement.style.background = TRANSITION.color;
  try { sessionStorage.setItem(TRANSITION.storageKey, JSON.stringify({ label, t: Date.now() })); } catch {}
  window.location.assign(href);
}

// 3) На новой странице: вызови один раз на клиенте (например, в корневом провайдере).
export function revealOnArrival() {
  if (typeof window === "undefined") return;
  let flag = null;
  try { flag = JSON.parse(sessionStorage.getItem(TRANSITION.storageKey) || "null"); sessionStorage.removeItem(TRANSITION.storageKey); } catch {}
  const root = document.documentElement;
  const covered = root.classList.contains("syr-tr-cover");
  if (!flag && !covered) return;
  const p = ensurePanel();
  setWords(flag?.label || root.dataset.syrTrLabel || "", false);
  p.style.transform = "translate3d(0,0,0)";
  root.classList.remove("syr-tr-cover");               // заменяем CSS-заглушку настоящей панелью
  let done = false;
  const go = async () => { if (done) return; done = true; await sleep(150); await reveal(); busy = false; };
  if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
  setTimeout(go, TRANSITION.safetyMs);                  // предохранитель
}

// Кнопка «Назад» (bfcache): если страница вернулась закрытой, панель уезжает.
if (typeof window !== "undefined") {
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted || !panel) return;
    const m = new DOMMatrixReadOnly(getComputedStyle(panel).transform);
    if (Math.abs(m.m41) < 2) { busy = false; reveal(); }
  });
}

// Первый скрипт в <head>: красит страницу в цвет панели с первого кадра, без белой вспышки.
export const INLINE_HEAD_SCRIPT = `(function(){try{var k=${JSON.stringify("syr-transition")};var f=JSON.parse(sessionStorage.getItem(k)||"null");if(!f||Date.now()-f.t>10000||matchMedia("(prefers-reduced-motion: reduce)").matches)return;var d=document.documentElement;d.classList.add("syr-tr-cover");d.dataset.syrTrLabel=f.label||"";d.style.background="${"#FF4D1F"}";var s=document.createElement("style");s.textContent="html.syr-tr-cover body::before{content:'';position:fixed;inset:0;z-index:9999;background:${"#FF4D1F"}}html.syr-tr-cover body::after{content:"+JSON.stringify((f.label||"").toUpperCase())+";position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;font:400 15vw/0.9 Netflix,Oswald,sans-serif;color:#111}";document.head.appendChild(s);}catch(e){}})();`;
