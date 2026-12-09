import { useId } from "react";

interface LogoMarkProps {
  size?: number;
  className?: string;
}

export function LogoMark({ size = 36, className = "" }: LogoMarkProps) {
  const gradId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="36" x2="36" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="#10182B" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" stroke={`url(#${gradId})`} strokeOpacity="0.45" strokeWidth="1.5" />
      {/* Ascending geometric peak / upward chevron */}
      <path d="M10 29L20 10L30 29H24.6L20 19.8L15.4 29H10Z" fill={`url(#${gradId})`} />
      {/* Inner luminous core peak */}
      <path d="M16.5 29L20 22.4L23.5 29H16.5Z" fill="#F8FAFC" fillOpacity="0.95" />
    </svg>
  );
}

interface BrandLogoProps {
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandLogo({ showTagline = false, size = "md", className = "" }: BrandLogoProps) {
  const iconSize = size === "sm" ? 30 : size === "lg" ? 42 : 36;
  const titleClass =
    size === "sm"
      ? "text-sm font-bold tracking-wider"
      : size === "lg"
        ? "text-xl font-bold tracking-wider"
        : "text-base font-bold tracking-wider";

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <LogoMark size={iconSize} className="shrink-0 shadow-lg shadow-indigo-500/15" />
      <div className="leading-tight text-left">
        <div className={`font-display text-slate-50 flex items-center gap-1 ${titleClass}`}>
          <span>ASCEND</span>
          <span className="bg-gradient-to-r from-indigo-400 via-sky-400 to-violet-400 bg-clip-text text-transparent">
            AI
          </span>
        </div>
        {showTagline && (
          <div className="text-[11px] font-medium text-slate-400 tracking-normal">
            Your Career. Your Next Chapter.
          </div>
        )}
      </div>
    </div>
  );
}
