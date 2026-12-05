// Syrnama brand: "S-river" mark. S = bend of the Syrdarya, dot = a resident's voice on the map.
export function SMark({ height = 24, color = "#111", dot = "#FF4D1F", className = "" }) {
  return (
    <svg className={"s-mark " + className} viewBox="13 6.5 44 48" style={{ overflow: "visible", display: "block", height, width: "auto" }} aria-hidden="true">
      <path d="M45 15.5C40 11 22 10 19 20.5c-3.2 11.2 26.5 9.8 26.5 22 0 11-18.5 13-27 7" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" />
      <circle className="s-dot" cx="50" cy="13" r="6" fill={dot} />
    </svg>
  );
}

// A — mark + full word (headers). size = font size of the word in px
export function LogoA({ size = 24, color = "#111", accent = "#FF4D1F" }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", fontFamily: '"Netflix","Oswald","Arial Narrow",sans-serif', fontSize: size, lineHeight: 1, letterSpacing: ".03em", color }}>
      <span style={{ alignSelf: "center" }}><SMark height="0.72em" color={color} dot={accent} /></span>
      <span style={{ marginLeft: "0.24em" }}>SYR<span style={{ color: accent }}>NAMA</span></span>
    </span>
  );
}

// B1 — the mark becomes the letter S (1.4x taller than the rest)
export function LogoB({ size = 100, color = "#111", accent = "#FF4D1F", dotColor }) {
  return (
    <span className="logo-b" style={{ display: "inline-flex", alignItems: "baseline", fontFamily: '"Netflix","Oswald","Arial Narrow",sans-serif', fontSize: size, lineHeight: 0.76, letterSpacing: ".03em", color }}>
      <SMark height="0.98em" color={color} dot={dotColor || accent} />
      <span style={{ marginLeft: "0.03em" }}>YR<span style={{ color: accent }}>NAMA</span></span>
    </span>
  );
}
