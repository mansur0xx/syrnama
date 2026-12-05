"use client";
// Orange-panel transition on every internal link click (header, buttons, footer).
import { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { runTransition, revealOnArrival } from "@/lib/client/pageTransition";

const LABELS = { "/": "Главная", "/city": "Карта", "/voice": "Голос", "/verdict": "Вердикт", "/pricing": "Тарифы", "/login": "Вход", "/register": "Регистрация", "/ops": "Админ-панель" };

export default function PageTransitions() {
  const router = useRouter(), path = usePathname(), waiters = useRef([]);
  useEffect(() => { revealOnArrival(); }, []);
  useEffect(() => { waiters.current.forEach((r) => r()); waiters.current = []; }, [path]);
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const a = e.target.closest?.("a[href]");
      if (!a || a.target || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
      if (u.pathname === location.pathname) return;
      e.preventDefault();
      const label = a.dataset.label || LABELS[u.pathname] || "Syrnama";
      // /ops and auth redirects depend on cookies, so they use a full load
      if (u.pathname.startsWith("/ops")) { import("@/lib/client/pageTransition").then((m) => m.navigateWithTransition(u.href, label)); return; }
      runTransition(label, async () => { const w = new Promise((r) => waiters.current.push(r)); router.push(u.pathname + u.search + u.hash); await Promise.race([w, new Promise((r) => setTimeout(r, 2500))]); });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [router]);
  return null;
}
