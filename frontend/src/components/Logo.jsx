// Brand mark — placeholder recreation of the Vincit Pathfinders logo:
// gold "V" with a compass-spark above, inside a broken compass ring.
// Swap for the real asset anytime by replacing LogoMark's SVG.
export function LogoMark({ size = 36, id = "vp" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="8" y1="6" x2="40" y2="44">
          <stop stopColor="#E9C767" />
          <stop offset="0.5" stopColor="#C9A227" />
          <stop offset="1" stopColor="#A07E1C" />
        </linearGradient>
      </defs>
      {/* broken compass ring */}
      <g stroke={`url(#${id}-gold)`} strokeWidth="2.6" strokeLinecap="round">
        <path d="M10.5 14.5A18 18 0 0 1 20 7.5" />
        <path d="M28 7.5a18 18 0 0 1 9.5 7" />
        <path d="M42 24a18 18 0 0 1-4.5 11.5" />
        <path d="M10.5 35.5A18 18 0 0 1 6 24" />
      </g>
      {/* compass side ticks */}
      <g fill={`url(#${id}-gold)`}>
        <path d="M3.5 24l4-1.4v2.8L3.5 24z" />
        <path d="M44.5 24l-4-1.4v2.8l4-1.4z" />
      </g>
      {/* spark / north needle */}
      <path
        d="M24 4l3 8.2-3 3-3-3L24 4z"
        fill={`url(#${id}-gold)`}
      />
      {/* the V */}
      <path
        d="M11 16h8.5l4.5 12 4.5-12H37l-9.5 24h-7L11 16z"
        fill={`url(#${id}-gold)`}
      />
    </svg>
  );
}

export default function Logo({
  size = 36,
  withText = true,
  className = "",
  textClassName = "text-white",
  subtitle,
}) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      {withText && (
        <div className="leading-tight">
          <div
            className={`font-semibold tracking-wide uppercase ${textClassName}`}
            style={{ letterSpacing: "0.08em" }}
          >
            Vincit
          </div>
          <div className="text-[10px] tracking-[0.18em] uppercase text-[#C9A227]">
            Pathfinders LLP
          </div>
          {subtitle && (
            <div className="text-[11px] text-slate-500 normal-case tracking-normal">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
