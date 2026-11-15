import { useLocation } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { playSlash } from "@/lib/p5-sfx";

/**
 * Renders:
 * 1) Persistent Persona 5 background atmosphere (concentric star rings, diagonal crimson slashes, halftone grid).
 * 2) Diagonal Guillotine / Chain-Slash Wipe whenever the route pathname changes.
 */
export function P5RouteTransition() {
  const location = useLocation();
  const [slashKey, setSlashKey] = useState<string | null>(null);

  useEffect(() => {
    setSlashKey(location.pathname + "-" + Date.now());
    playSlash();
  }, [location.pathname]);

  return (
    <>
      {/* Persistent Atmospheric Background Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#070607]"
      >
        {/* Subtle Ben-Day Halftone Field */}
        <div className="p5-halftone absolute inset-0 opacity-45" />

        {/* Giant Diagonal Crimson Background Slash */}
        <div
          className="absolute -top-32 -right-32 h-[140vh] w-[42vw] -rotate-12 bg-[#e60012]/12 border-l-4 border-r-4 border-[#e60012]/25"
        />

        {/* Rotating Persona 5 Concentric Target Star Rings */}
        <svg
          viewBox="0 0 600 600"
          className="animate-p5-star absolute -bottom-48 -left-48 size-[560px] opacity-15"
        >
          <circle
            cx="300"
            cy="300"
            r="260"
            fill="none"
            stroke="#e60012"
            strokeWidth="8"
            strokeDasharray="36 18"
          />
          <circle
            cx="300"
            cy="300"
            r="200"
            fill="none"
            stroke="#ffffff"
            strokeWidth="4"
            strokeDasharray="16 24"
          />
          <circle
            cx="300"
            cy="300"
            r="140"
            fill="none"
            stroke="#ffe600"
            strokeWidth="6"
            strokeDasharray="50 20"
          />
          <polygon
            points="300,30 345,220 540,245 365,335 410,530 280,380 100,450 220,295 110,120 265,205"
            fill="none"
            stroke="#e60012"
            strokeWidth="6"
          />
        </svg>
      </div>

      {/* Route Navigation Diagonal Guillotine Slash Overlay */}
      <AnimatePresence mode="wait">
        {slashKey && (
          <motion.div
            key={slashKey}
            aria-hidden="true"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
          >
            {/* Crimson Upper Guillotine Blade */}
            <motion.div
              initial={{ x: "-110%", skewX: -18 }}
              animate={{ x: "115%", skewX: -18 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 -left-1/4 w-[150vw] bg-[#e60012] border-y-8 border-white shadow-[0_0_40px_#000]"
            />
            {/* Stark White / Yellow Razor Flash */}
            <motion.div
              initial={{ x: "110%", skewX: -24 }}
              animate={{ x: "-115%", skewX: -24 }}
              transition={{ duration: 0.34, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
              className="absolute top-1/3 -left-1/4 h-24 w-[150vw] bg-[#ffe600] border-y-4 border-[#080808]"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
