import { LogoA } from "@/components/Brand";
import { PLATFORM_NAV } from "@/lib/nav";
export default function TopBar({ active, right, items = PLATFORM_NAV }) {
  return (
    <header className="tw-top">
      <a href="/" className="tw-logo" aria-label="Syrnama"><LogoA size={24} color="#F3F2EE" /></a>
      <nav className="tw-nav">{items.map(([h, l]) => <a key={h} href={h} className={active === h ? "on" : ""}>{l}</a>)}</nav>
      <div className="tw-right">{right}</div>
    </header>
  );
}
