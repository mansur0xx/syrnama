import { LogoA } from "@/components/Brand";
import AuthNav from "@/components/AuthNav";
import { PLATFORM_NAV } from "@/lib/nav";
export default function SiteTop({ active }) {
  return (
    <header className="st-top">
      <a href="/" style={{ color: "#111", textDecoration: "none", justifySelf: "start" }}><LogoA size={24} /></a>
      <nav>{PLATFORM_NAV.map(([h, l]) => <a key={h} href={h} className={active === h ? "on" : ""}>{l}</a>)}</nav>
      <div className="r"><AuthNav /></div>
    </header>
  );
}
