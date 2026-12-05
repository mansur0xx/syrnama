"use client";
import { LogoA } from "@/components/Brand";
import { PLATFORM_NAV } from "@/lib/nav";
import { LangSwitch, useLang } from "@/lib/lang";

export default function TopBar({ active, right, items = PLATFORM_NAV }) {
  const { lang } = useLang();
  return (
    <header className="tw-top">
      <a href="/" className="tw-logo" aria-label="Syrnama"><LogoA size={24} color="#F3F2EE" /></a>
      <nav className="tw-nav">
        {items.map(([h, ru, kk]) => (
          <a key={h} href={h} className={active === h ? "on" : ""}>
            {lang === "kk" && kk ? kk : ru}
          </a>
        ))}
      </nav>
      <div className="tw-right">
        <LangSwitch cls="tw-pill" />
        {right}
      </div>
    </header>
  );
}
