import type { ElementType } from "react";

interface RansomTextProps {
  text: string;
  as?: ElementType;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

const SIZE_MAP = {
  sm: "text-lg sm:text-xl",
  md: "text-2xl sm:text-3xl",
  lg: "text-3xl sm:text-4xl",
  xl: "text-4xl sm:text-6xl",
};

const STYLES = [
  // Stark White Cutout on Pitch Black
  "bg-[#080808] text-white border-2 border-white px-1.5 py-0.5 -rotate-3 shadow-[3px_3px_0_#e60012]",
  // Pitch Black on Stark White Cutout
  "bg-white text-[#080808] border-2 border-[#080808] px-1.5 py-0.5 rotate-2 shadow-[3px_3px_0_#080808]",
  // Phantom Crimson Cutout
  "bg-[#e60012] text-white border-2 border-white px-1.5 py-0.5 -rotate-2 shadow-[3px_3px_0_#080808]",
  // Raw Display Character with Hard Drop Shadow
  "text-white px-0.5 rotate-3 drop-shadow-[3px_3px_0_#e60012]",
  // Rebellion Yellow Cutout
  "bg-[#ffe600] text-[#080808] border-2 border-[#080808] px-1.5 py-0.5 -rotate-3 shadow-[3px_3px_0_#e60012]",
];

/**
 * Renders headings in Persona 5's signature magazine/ransom-note cutout aesthetic.
 * Word-aware so multi-word titles wrap cleanly without breaking words in half.
 */
export function RansomText({
  text,
  as: Tag = "h2",
  className = "",
  size = "md",
}: RansomTextProps) {
  const words = text.trim().split(/\s+/);
  let charCounter = 0;

  return (
    <Tag
      aria-label={text}
      className={`font-display uppercase tracking-wider select-none flex flex-wrap items-center gap-x-2.5 gap-y-1.5 leading-none ${SIZE_MAP[size]} ${className}`}
    >
      {words.map((word, wIdx) => (
        <span key={`${word}-${wIdx}`} className="inline-flex items-center gap-[2px]">
          {Array.from(word).map((ch, cIdx) => {
            const idx = charCounter++;
            // Highlight key letters (first letter of word, or every 3rd character) in cutout tiles
            const isBoxed = cIdx === 0 || idx % 3 === 1;
            const styleIdx = (idx * 7 + cIdx * 3) % STYLES.length;
            const tileClass = isBoxed
              ? STYLES[styleIdx]
              : "text-white px-[1px] drop-shadow-[2px_2px_0_#080808] -rotate-1";

            return (
              <span
                key={`${cIdx}-${ch}`}
                aria-hidden="true"
                className={`inline-block font-extrabold transition-transform duration-150 hover:scale-125 hover:-rotate-6 ${tileClass}`}
              >
                {ch}
              </span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}
