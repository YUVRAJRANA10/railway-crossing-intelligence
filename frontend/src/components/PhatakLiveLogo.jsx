// Canonical PhatakLive geometric mark: location pin + railway X-cross + angled barrier arm.
// Supports "light", "dark", and "mono" variants for navbar, onboarding, and PWA modals.
function PhatakLiveLogo({ size = 20, variant = "auto", className = "" }) {
  // When variant="auto", CSS variables handle seamless Light <-> Dark transitions.
  const isMono = variant === "mono";
  const isDark = variant === "dark";
  const isLight = variant === "light";

  const pinFill = isMono
    ? "none"
    : isDark
    ? "#0C1220"
    : isLight
    ? "#FFFFFF"
    : "var(--logo-pin-fill)";
  const pinStroke = isMono ? "currentColor" : "none";
  const crossStroke = isMono
    ? "currentColor"
    : isDark
    ? "#FFB703"
    : isLight
    ? "#0F172A"
    : "var(--logo-cross-stroke)";
  const barStroke = isMono
    ? "currentColor"
    : isDark
    ? "#0C1220"
    : isLight
    ? "#0E9F6E"
    : "var(--logo-bar-stroke)";
  const dotFill = isMono
    ? "currentColor"
    : isDark
    ? "#EF4444"
    : isLight
    ? "#DC2626"
    : "var(--logo-dot-fill)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 29C16 29 6.5 20.5 6.5 13C6.5 7.75 10.75 3.5 16 3.5C21.25 3.5 25.5 7.75 25.5 13C25.5 20.5 16 29 16 29Z"
        fill={pinFill}
        stroke={pinStroke}
        strokeWidth={isMono ? 2.4 : 0}
      />
      <path
        d="M11.5 10.5L20.5 16.5M20.5 10.5L11.5 16.5"
        stroke={crossStroke}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {!isMono && (
        <path
          d="M9.5 19.5L22.5 14"
          stroke={barStroke}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.9"
        />
      )}
      <circle cx="16" cy="13.5" r="2.1" fill={dotFill} />
    </svg>
  );
}

export default PhatakLiveLogo;
