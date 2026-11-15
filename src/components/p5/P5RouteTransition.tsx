/**
 * Persistent Persona 5 background atmosphere (concentric star rings, diagonal crimson slashes, halftone grid).
 * Route/tab switching is instant with no full-screen wipe overlay.
 */
export function P5RouteTransition() {
  return (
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
  );
}
