import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { playSelect } from "@/lib/p5-sfx";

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

const VARIANTS = ["crimson", "yellow", "white", "black"] as const;
type BadgeVariant = (typeof VARIANTS)[number];

const PALETTE_MAP: Record<BadgeVariant, string> = {
  crimson:
    "bg-[#e60012] text-white border-white shadow-[3px_3px_0_#080808] sm:shadow-[4px_4px_0_#080808] hover:bg-[#ffe600] hover:text-[#080808] hover:border-[#080808] hover:shadow-[5px_5px_0_#e60012]",
  yellow:
    "bg-[#ffe600] text-[#080808] border-[#080808] shadow-[3px_3px_0_#e60012] sm:shadow-[4px_4px_0_#e60012] hover:bg-[#e60012] hover:text-white hover:border-white hover:shadow-[5px_5px_0_#080808]",
  white:
    "bg-white text-[#080808] border-[#080808] shadow-[3px_3px_0_#e60012] sm:shadow-[4px_4px_0_#e60012] hover:bg-[#ffe600] hover:text-[#080808] hover:border-[#080808] hover:shadow-[5px_5px_0_#e60012]",
  black:
    "bg-[#080808] text-[#ffe600] border-white shadow-[3px_3px_0_#e60012] sm:shadow-[4px_4px_0_#e60012] hover:bg-[#e60012] hover:text-white hover:border-white hover:shadow-[5px_5px_0_#ffe600]",
};

/**
 * Unclipped, interactive Persona 5 callout & discount badge.
 * Uses skewed parallelogram geometry instead of clip-path so all 4 border edges stay 100% crisp.
 * Hovering and clicking triggers spring physics and cycles Persona 5 palette states without navigating away.
 */
export function P5BurstBadge({
  children,
  variant = "crimson",
  className = "",
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  const [cycle, setCycle] = useState(0);
  const startIdx = Math.max(0, VARIANTS.indexOf(variant));
  const activeVariant = VARIANTS[(startIdx + cycle) % VARIANTS.length] ?? variant;

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        playSelect();
        setCycle((c) => c + 1);
      }}
      whileHover={{ scale: 1.08, rotate: -6, y: -2 }}
      whileTap={{ scale: 0.92, rotate: 4 }}
      transition={{ type: "spring", stiffness: 520, damping: 22 }}
      className={`inline-flex max-w-full cursor-pointer select-none items-center gap-1 border-2 px-2 py-0.5 sm:px-2.5 sm:py-0.5 font-display text-[10px] sm:text-xs leading-tight uppercase tracking-wider -skew-x-12 -rotate-3 transition-colors duration-200 ${PALETTE_MAP[activeVariant]} ${className}`}
    >
      <span className="inline-flex flex-wrap items-center gap-1 skew-x-12 text-left">{children}</span>
    </motion.button>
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
