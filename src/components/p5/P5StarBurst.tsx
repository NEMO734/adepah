import type { ReactNode } from "react";

/**
 * Iconic Persona 5 4-point asymmetric star emblem.
 */
export function P5Star({
  className = "size-5",
  color = "#FFE600",
  stroke = "#080808",
  spin = false,
}: {
  className?: string;
  color?: string;
  stroke?: string;
  spin?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`${className} ${spin ? "animate-p5-star" : ""} shrink-0`}
      aria-hidden="true"
    >
      <polygon
        points="32,2 40,23 62,28 41,39 46,62 29,44 6,52 21,32 8,12 27,21"
        fill={color}
        stroke={stroke}
        strokeWidth="4"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/**
 * Jagged comic-book explosion badge for discounts (-25% OFF!) or callouts.
 */
export function P5BurstBadge({
  children,
  variant = "crimson",
  className = "",
}: {
  children: ReactNode;
  variant?: "crimson" | "yellow" | "white";
  className?: string;
}) {
  const palette =
    variant === "yellow"
      ? "bg-[#ffe600] text-[#080808] border-[#080808] shadow-[3px_3px_0_#e60012]"
      : variant === "white"
        ? "bg-white text-[#080808] border-[#080808] shadow-[3px_3px_0_#e60012]"
        : "bg-[#e60012] text-white border-white shadow-[3px_3px_0_#080808]";

  return (
    <span
      className={`inline-flex items-center gap-1 border-2 px-2.5 py-0.5 font-display text-xs uppercase tracking-wider -rotate-3 [clip-path:polygon(8%_0%,100%_4%,92%_100%,0%_96%)] ${palette} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Tilted rubber-stamp callout ("TAKE YOUR HEART" / "DEAL SEALED" / "ACQUIRED").
 */
export function P5Stamp({
  label = "TAKE YOUR HEART",
  sub = "ACQUIRED",
  className = "",
}: {
  label?: string;
  sub?: string;
  className?: string;
}) {
  return (
    <div
      className={`animate-p5-stamp pointer-events-none inline-flex flex-col items-center border-4 border-[#ffe600] bg-[#e60012] px-4 py-1.5 text-center shadow-[6px_6px_0_#080808] ${className}`}
    >
      <span className="font-comic text-xl tracking-widest text-[#ffe600] leading-none drop-shadow-[2px_2px_0_#080808]">
        ★ {label} ★
      </span>
      {sub && (
        <span className="mt-0.5 bg-[#080808] px-2 py-0.5 font-display text-[11px] tracking-widest text-white uppercase">
          {sub}
        </span>
      )}
    </div>
  );
}
