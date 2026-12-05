"use client";
import { LogoA } from "@/components/Brand";
import AuthNav from "@/components/AuthNav";
import { PLATFORM_NAV } from "@/lib/nav";
import { LangSwitch, useLang } from "@/lib/lang";

export default function SiteTop({ active }) {
  const { lang } = useLang();
  return (
    <header className="st-top">
      <a href="/" style={{ color: "#111", textDecoration: "none", justifySelf: "start" }}><LogoA size={24} /></a>
      <nav>
        {PLATFORM_NAV.map(([h, ru, kk]) => (
          <a key={h} href={h} className={active === h ? "on" : ""}>
            {lang === "kk" ? kk : ru}
          </a>
        ))}
      </nav>
      <div className="r">
        <LangSwitch cls="st-pill" />
        <AuthNav />
      </div>
    </header>
  );
}
