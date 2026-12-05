"use client";
import { useEffect, useRef } from "react";

/*
  Syrnama — scroll-driven 3D particle story (one canvas, ink dots on white).
  Every <section data-scene="..."> picks a sculpture. While the user scrolls,
  thousands of dots flow from one sculpture into the next.
  river  : living water surface; orange "voices" rise from it
  core   : voices gather into one sphere (AI) with a glowing orange heart
  city   : the sphere unfolds into Kyzylorda; orange towers = hotspots
  flood  : Syrdarya channel; water level rises with scroll, flooded land turns orange
  growth : bars from pilot to 20 regions
  pulse  : heartbeat line (the logo)
*/

const TAU = Math.PI * 2;
const INK = "17,17,17";
const ACC = "255,77,31";
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Kyzylorda districts in map space (-1..1) with hotspot weight
const DIST = [
  [-0.05, 0.12, 1.3, 0], [0.18, -0.12, 1, 0], [-0.12, -0.5, 1, 0.9], [0.3, -0.35, 1, 0], [-0.4, -0.3, 0.9, 0],
  [0.28, -0.65, 0.8, 0.5], [-0.32, -0.75, 0.8, 0], [-0.68, -0.22, 0.8, 0], [0.45, 0.05, 0.8, 0], [-0.4, 0.3, 0.8, 0],
  [0.55, -0.8, 0.7, 0], [0.75, -0.35, 0.8, 0.7], [0.35, 0.5, 0.9, 0.4], [-0.95, 0.45, 0.6, 0], [0.45, 0.95, 0.9, 1], [-1.0, 0.75, 0.6, 0],
];
// Syrdarya path in map space
const RIV = [[-1.7, 0.95], [-1.0, 0.72], [-0.45, 0.5], [0.05, 0.36], [0.5, 0.3], [0.95, 0.45], [1.7, 0.6]];
function riverZ(x) {
  for (let i = 0; i < RIV.length - 1; i++) {
    const a = RIV[i], b = RIV[i + 1];
    if (x >= a[0] && x <= b[0]) { const u = (x - a[0]) / (b[0] - a[0]); const k = u * u * (3 - 2 * u); return a[1] + (b[1] - a[1]) * k; }
  }
  return x < RIV[0][0] ? RIV[0][1] : RIV[RIV.length - 1][1];
}

export default function Particles() {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, mobile = false, N = 0, raf = 0;
    let P, S;
    const t0 = performance.now();
    const cam = { rx: -0.42, sc: 1, cx: 0.5, cy: 0.7 };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight; mobile = W < 760;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = mobile ? 5200 : 11000;
      if (n !== N) {
        N = n; const r = rng(11);
        P = new Float32Array(N * 3); S = new Float32Array(N * 4);
        for (let i = 0; i < N; i++) {
          P[i * 3] = W / 2; P[i * 3 + 1] = H * 0.7; P[i * 3 + 2] = 1;
          for (let k = 0; k < 4; k++) S[i * 4 + k] = r();
        }
      }
    }

    const SC = {
      river: {
        cam: () => ({ rx: -0.38, sc: mobile ? 0.95 : 1.05, cx: 0.5, cy: mobile ? 0.72 : 0.74, spin: 0 }),
        f(s, t, lp, o) {
          if (s[3] < 0.03) { // voices rising from the surface
            const life = (t * 0.08 + s[0] * 7) % 1;
            o[0] = (s[1] - 0.5) * 2.6; o[2] = (s[2] - 0.5) * 1.6;
            o[1] = 0.05 + life * 0.9; o[3] = life < 0.92 ? 1 : 0; return;
          }
          const x = (s[0] - 0.5) * 3.2, z = (Math.floor(s[1] * 34) / 33 - 0.5) * 1.6;
          o[0] = x; o[2] = z;
          o[1] = Math.sin(x * 2.2 + t * 0.7) * 0.07 + Math.cos(z * 3.1 - t * 0.5) * 0.05 + Math.sin((x + z) * 4 + t) * 0.02;
          o[3] = 0;
        },
      },
      core: {
        cam: () => ({ rx: -0.2, sc: mobile ? 0.85 : 0.8, cx: 0.5, cy: mobile ? 0.6 : 0.64, spin: 0.16 }),
        f(s, t, lp, o) {
          const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 2.1)), 14) * 0.05;
          let r;
          if (s[3] < 0.09) { r = Math.pow(s[2], 2) * 0.2; o[3] = 1; }
          else if (s[3] < 0.13) { // voices streaming into the AI core
            const life = (t * 0.12 + s[0] * 5) % 1, rr = 0.2 + (1 - life) * 1.3, an = s[1] * TAU + life * 3.2;
            o[0] = Math.cos(an) * rr; o[2] = Math.sin(an) * rr; o[1] = (s[2] - 0.5) * 0.5 * (1 - life); o[3] = 1; return;
          }
          else { r = 0.62 + (s[2] - 0.5) * 0.08 * (s[3] < 0.25 ? 4 : 1); o[3] = 0; }
          const th = Math.acos(2 * s[0] - 1), ph = s[1] * TAU;
          o[0] = Math.sin(th) * Math.cos(ph) * r * beat; o[1] = Math.cos(th) * r * beat; o[2] = Math.sin(th) * Math.sin(ph) * r * beat;
        },
      },
      city: {
        cam: () => ({ rx: -0.72, sc: mobile ? 0.85 : 0.95, cx: 0.5, cy: mobile ? 0.6 : 0.62, spin: 0.05 }),
        f(s, t, lp, o) {
          o[3] = 0;
          if (s[3] < 0.2) { const x = (s[0] - 0.5) * 3.2; o[0] = x; o[2] = riverZ(x) + (s[1] - 0.5) * 0.07; o[1] = 0; return; }
          if (s[3] < 0.3) { const along = (s[0] - 0.5) * 2.4, line = (Math.floor(s[1] * 9) / 8 - 0.5) * 2.2; if (s[2] < 0.5) { o[0] = along; o[2] = line; } else { o[0] = line; o[2] = along; } o[1] = 0; return; }
          const d = DIST[Math.floor(s[2] * DIST.length)];
          const m = Math.sqrt(-2 * Math.log(s[0] + 1e-6)), g1 = m * Math.cos(TAU * s[1]), g2 = m * Math.sin(TAU * s[1]);
          if (d[3] > 0 && s[3] > 0.82) {
            const grow = smooth(0, 0.5, lp);
            o[0] = d[0] + g1 * 0.018; o[2] = d[1] + g2 * 0.018; o[1] = ((s[3] - 0.82) / 0.18) * 0.65 * d[3] * (0.15 + 0.85 * grow); o[3] = 1; return;
          }
          const sp = 0.075 * d[2];
          o[0] = d[0] + g1 * sp; o[2] = d[1] + g2 * sp * 0.8; o[1] = 0;
        },
      },
      flood: {
        cam: () => ({ rx: -0.55, sc: mobile ? 0.95 : 1.05, cx: 0.5, cy: mobile ? 0.68 : 0.66, spin: 0 }),
        f(s, t, lp, o) {
          const lvl = smooth(0.05, 0.85, lp);
          let x, z;
          const inBand = s[3] < 0.45;
          if (inBand) { x = (s[0] - 0.5) * 3.4; }
          else { x = Math.round((s[0] - 0.5) * 3.4 * 14) / 14; }
          const rz = riverZ(x * 0.9) * 0.9 - 0.25;
          if (inBand) z = rz + (s[1] - 0.5) * 0.75;
          else z = Math.round((s[1] - 0.5) * 1.9 * 14) / 14 + (s[2] - 0.5) * 0.02;
          const dist = Math.abs(z - rz);
          const width = 0.11 + lvl * 0.32 + Math.sin(x * 3 + 1) * 0.04 * lvl;
          o[0] = x; o[2] = z;
          if (dist < width) { o[1] = lvl * 0.05 + Math.sin(x * 6 + t * 1.6 + z * 4) * 0.012; o[3] = dist > 0.11 ? 1 : 0; }
          else { o[1] = 0.012 * Math.sin(x * 9) * Math.cos(z * 7); o[3] = 0; }
        },
      },
      growth: {
        cam: () => ({ rx: -0.16, sc: mobile ? 1.0 : 1.15, cx: mobile ? 0.5 : 0.6, cy: mobile ? 0.84 : 0.86, spin: 0.07, ab: 1.6 }),
        f(s, t, lp, o) {
          const n = 7, k = Math.floor(s[3] * n);
          const g = 0.25 + 0.75 * smooth(0, 0.35, lp);
          const h = 0.06 + Math.pow((k + 1) / n, 1.7) * 0.82 * g;
          const w = 0.07, u = s[0], v = s[1];
          let bx, by, bz;
          if (s[2] < 0.45) { // 12 edges -> crisp wireframe
            const e = Math.floor((s[2] / 0.45) * 12);
            const sx = e & 1 ? w : -w, sz = e & 2 ? w : -w;
            if (e < 4) { bx = sx; bz = sz; by = u * h; }
            else if (e < 8) { bx = (u - 0.5) * 2 * w; bz = sz; by = e & 4 ? h : 0; by = (e - 4) & 1 ? h : 0; }
            else { bx = sx; bz = (u - 0.5) * 2 * w; by = (e - 8) & 2 ? h : 0; }
          } else { // faces
            const f = Math.floor(((s[2] - 0.45) / 0.55) * 5);
            if (f === 4) { bx = (u - 0.5) * 2 * w; bz = (v - 0.5) * 2 * w; by = h; }
            else if (f < 2) { bx = (u - 0.5) * 2 * w; bz = f ? w : -w; by = v * h; }
            else { bx = f === 2 ? w : -w; bz = (u - 0.5) * 2 * w; by = v * h; }
          }
          o[0] = (k - (n - 1) / 2) * (mobile ? 0.22 : 0.26) + bx; o[1] = by; o[2] = bz; o[3] = k === n - 1 ? 1 : 0;
        },
      },
      pulse: {
        cam: () => ({ rx: 0, sc: 1, cx: 0.5, cy: mobile ? 0.4 : 0.38, spin: 0 }),
        f(s, t, lp, o) {
          const u = s[0], ph = (u * 3) % 1;
          let v = 0;
          if (ph > 0.42 && ph < 0.47) v = -0.25 * Math.sin(((ph - 0.42) / 0.05) * Math.PI);
          else if (ph > 0.5 && ph < 0.53) v = (ph - 0.5) / 0.03;
          else if (ph >= 0.53 && ph < 0.57) v = 1 - ((ph - 0.53) / 0.04) * 1.6;
          else if (ph >= 0.57 && ph < 0.6) v = -0.6 + ((ph - 0.57) / 0.03) * 0.6;
          else if (ph > 0.68 && ph < 0.78) v = -0.18 * Math.sin(((ph - 0.68) / 0.1) * Math.PI);
          o[0] = (u - 0.5) * (mobile ? 2.4 : 4.4); o[1] = v * 0.3 + (s[1] - 0.5) * 0.02; o[2] = (s[2] - 0.5) * 0.06;
          o[3] = Math.abs(ph - ((t * 0.3) % 1)) < 0.035 ? 1 : 0;
        },
      },
    };

    function state() {
      const secs = document.querySelectorAll("[data-scene]");
      if (!secs.length) return { a: "river", b: "river", k: 0, lp: 0 };
      const y = window.scrollY, line = y + H * 0.4;
      let idx = 0;
      for (let i = 0; i < secs.length; i++) if (secs[i].offsetTop <= line) idx = i;
      const cur = secs[idx], nxt = secs[Math.min(idx + 1, secs.length - 1)];
      const lp = Math.max(0, Math.min(1, (line - cur.offsetTop) / cur.offsetHeight));
      const k = nxt === cur ? 0 : smooth(0, 1, 1 - (nxt.offsetTop - y - H * 0.4) / (H * 0.6));
      return { a: cur.dataset.scene, b: nxt.dataset.scene, k, lp };
    }

    const oa = [0, 0, 0, 0], ob = [0, 0, 0, 0], s = [0, 0, 0, 0];
    let ry = 0, last = performance.now();
    const ACCF = new Uint8Array(12000);

    function frame(now) {
      const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      const st = state();
      const A = SC[st.a] || SC.river, B = SC[st.b] || SC.river;
      const ca = A.cam(), cb = B.cam(), k = st.k;
      const e = reduce ? 1 : 0.06;
      cam.rx += (lerp(ca.rx, cb.rx, k) - cam.rx) * e; cam.ab = (cam.ab || 1) + (lerp(ca.ab || 1, cb.ab || 1, k) - (cam.ab || 1)) * e; cam.sc += (lerp(ca.sc, cb.sc, k) - cam.sc) * e;
      cam.cx += (lerp(ca.cx, cb.cx, k) - cam.cx) * e; cam.cy += (lerp(ca.cy, cb.cy, k) - cam.cy) * e;
      const spin = lerp(ca.spin, cb.spin, k);
      if (spin > 0.01) ry += spin * dt; else ry += (Math.round(ry / TAU) * TAU - ry) * 0.03;
      const cY = Math.cos(ry), sY = Math.sin(ry), cX = Math.cos(cam.rx), sX = Math.sin(cam.rx);
      const F = Math.min(W * (mobile ? 0.5 : 0.36), H * 0.62) * cam.sc;
      const ox = W * cam.cx, oy = H * cam.cy, D = 3.2;
      const pe = reduce ? 1 : 0.085;

      for (let i = 0; i < N; i++) {
        s[0] = S[i * 4]; s[1] = S[i * 4 + 1]; s[2] = S[i * 4 + 2]; s[3] = S[i * 4 + 3];
        A.f(s, t, st.lp, oa);
        let x = oa[0], y = oa[1], z = oa[2], acc = oa[3];
        if (k > 0) {
          B.f(s, t, 0, ob);
          const kk = smooth(s[1] * 0.4, s[1] * 0.4 + 0.6, k);
          const lift = Math.sin(kk * Math.PI) * 0.25 * (s[2] - 0.3);
          x = lerp(x, ob[0], kk); y = lerp(y, ob[1], kk) + lift; z = lerp(z, ob[2], kk);
          acc = kk > 0.5 ? ob[3] : acc;
        }
        const x1 = x * cY - z * sY, z1 = x * sY + z * cY;
        const y2 = y * cX - z1 * sX, z2 = y * sX + z1 * cX;
        const p = D / (D + z2);
        const sp = pe * (0.7 + s[2] * 0.6);
        P[i * 3] += (ox + x1 * F * p - P[i * 3]) * sp;
        P[i * 3 + 1] += (oy - y2 * F * p - P[i * 3 + 1]) * sp;
        P[i * 3 + 2] = p;
        ACCF[i] = acc;
      }

      ctx.clearRect(0, 0, W, H);
      // ink dots (fine, depth-shaded, slight twinkle)
      ctx.fillStyle = `rgb(${INK})`;
      for (let i = 0; i < N; i++) {
        if (ACCF[i] === 1) continue;
        const p = P[i * 3 + 2], s1 = S[i * 4 + 1], s2 = S[i * 4 + 2];
        const tw = 0.8 + 0.2 * Math.sin(t * 1.7 + S[i * 4] * 60);
        ctx.globalAlpha = Math.max(0.16, Math.min(0.92, (p - 0.55) * 1.7 * cam.ab * (0.55 + s1 * 0.45) * tw));
        const sz = (0.75 + s2 * 0.9) * p;
        ctx.fillRect(P[i * 3] - sz / 2, P[i * 3 + 1] - sz / 2, sz, sz);
      }
      // accent: soft glow + bright core
      ctx.fillStyle = `rgb(${ACC})`;
      for (let i = 0; i < N; i++) {
        if (ACCF[i] !== 1) continue;
        const p = P[i * 3 + 2], x = P[i * 3], y = P[i * 3 + 1];
        const g = 5 * p;
        ctx.globalAlpha = 0.07;
        ctx.fillRect(x - g / 2, y - g / 2, g, g);
        ctx.globalAlpha = 0.95;
        const sz = (1.3 + S[i * 4 + 2] * 0.9) * p;
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);

  return <canvas ref={ref} className="lp-canvas" aria-hidden="true" />;
}
