// Canonical PhatakLive "Vande Nose & Gate" brand mark (Light, Dark, Favicon, Monochrome).
// Exact angular high-speed locomotive nose with slit LED headlights above a red gate bar.
function PhatakLiveLogo({ size = 28, variant = "auto", className = "" }) {
  const isMono = variant === "mono";
  const isDark = variant === "dark";
  const isLight = variant === "light";

  const bgFill = isMono
    ? "none"
    : isDark
    ? "#141D30"
    : isLight
    ? "#FFFFFF"
    : "var(--vande-bg)";
  const bgStroke = isMono
    ? "currentColor"
    : isDark
    ? "#24314D"
    : isLight
    ? "#E2E7EE"
    : "var(--vande-border)";
  const noseFill = isMono
    ? "none"
    : isDark
    ? "#F1F5F9"
    : isLight
    ? "#0F172A"
    : "var(--vande-nose)";
  const visorFill = isMono
    ? "currentColor"
    : isDark
    ? "#141D30"
    : isLight
    ? "#FFFFFF"
    : "var(--vande-bg)";
  const lightFill = isMono ? "currentColor" : "#FFB703";
  const gateFill = isMono
    ? "currentColor"
    : isDark
    ? "#EF4444"
    : isLight
    ? "#DC2626"
    : "var(--vande-gate)";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="124"
        height="124"
        rx="28"
        fill={bgFill}
        stroke={bgStroke}
        strokeWidth={isMono ? 4 : 2.5}
      />
      <path
        d="M46 22 H82 L98 66 L84 92 H44 L30 66 L46 22 Z"
        fill={noseFill}
        stroke={isMono ? "currentColor" : "none"}
        strokeWidth={isMono ? 4.5 : 0}
        strokeLinejoin="round"
      />
      <path d="M46 36 H82 L88 56 H40 L46 36 Z" fill={visorFill} />
      <path d="M40 70 L52 74 L49 80 L37 75 Z" fill={lightFill} />
      <path d="M88 70 L76 74 L79 80 L91 75 Z" fill={lightFill} />
      <rect x="26" y="100" width="76" height="9" rx="4.5" fill={gateFill} />
    </svg>
  );
}

export default PhatakLiveLogo;
