"use client";
// Ссылка с переходом. Внутри Next.js (SPA) — runTransition + router.push.
// external — полная загрузка страницы (navigateWithTransition).
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { runTransition, navigateWithTransition, revealOnArrival } from "./pageTransition";

// Ждём, пока роутер реально сменит страницу (а не таймер)
function usePathWaiter() {
  const path = usePathname();
  const waiters = useRef([]);
  useEffect(() => { waiters.current.forEach((r) => r()); waiters.current = []; }, [path]);
  return () => new Promise((r) => waiters.current.push(r));
}

export function TransitionLink({ href, label, external, children, ...rest }) {
  const router = useRouter();
  const waitPath = usePathWaiter();
  function onClick(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (external) return navigateWithTransition(href, label);
    runTransition(label, async () => { const w = waitPath(); router.push(href); await Promise.race([w, new Promise((r) => setTimeout(r, 2500))]); });
  }
  return <a href={href} onClick={onClick} {...rest}>{children}</a>;
}

// Поставь один раз в корневой layout: снимает панель после полной загрузки страницы
export function TransitionArrival() {
  useEffect(() => { revealOnArrival(); }, []);
  return null;
}
