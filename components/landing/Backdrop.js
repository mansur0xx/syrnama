"use client";
import { useEffect, useRef } from "react";

/*
  Living colour backdrop: three soft blurred light spots + fine grain.
  Palette follows the story while scrolling (Kyzylorda colours):
  river  — morning over the Syrdarya: peach sun + pale sky
  core   — AI: lilac + cool blue
  city   — steppe & sand: warm sand + terracotta (qyzyl = red)
  flood  — water: teal + river blue
  pulse  — evening: deep sunset orange
*/
const PAL = {
  river: ["#FFD3B8", "#CFE3FF", "#FFF1E0"],
  core:  ["#DCD3FF", "#BFD8FF", "#FFE2D3"],
  city:  ["#F7DDB3", "#FFC2A6", "#FDEBD3"],
  flood: ["#BDE8EE", "#B9D3FF", "#E2F6F2"],
  pulse: ["#FFB79A", "#FFD7A8", "#FFE6DA"],
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`; };
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export default function Backdrop() {
  const ref = useRef(null);
  useEffect(() => {
    let raf;
    const loop = () => {
      const el = ref.current;
      const secs = document.querySelectorAll("[data-scene]");
      if (el && secs.length) {
        const H = window.innerHeight, y = window.scrollY, line = y + H * 0.4;
        let i = 0;
        for (let j = 0; j < secs.length; j++) if (secs[j].offsetTop <= line) i = j;
        const cur = secs[i], nxt = secs[Math.min(i + 1, secs.length - 1)];
        const k = nxt === cur ? 0 : smooth(1 - (nxt.offsetTop - y - H * 0.4) / (H * 0.7));
        const a = PAL[cur.dataset.scene] || PAL.river, b = PAL[nxt.dataset.scene] || PAL.river;
        el.style.setProperty("--c1", mix(a[0], b[0], k));
        el.style.setProperty("--c2", mix(a[1], b[1], k));
        el.style.setProperty("--c3", mix(a[2], b[2], k));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div ref={ref} className="lp-bg" aria-hidden="true">
      <i className="b1" /><i className="b2" /><i className="b3" /><i className="grain" />
    </div>
  );
}
