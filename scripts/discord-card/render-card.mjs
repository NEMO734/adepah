import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.join(__dirname, "fonts");

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanUpdateSummary(rawMsg) {
  const firstLine = String(rawMsg || "New update deployed")
    .split(/\r?\n/)[0]
    .trim();

  // Strip conventional commit prefixes like "feat(bot): " or "fix: " so it reads cleanly
  const cleaned = firstLine.replace(
    /^(feat|fix|chore|style|refactor|perf|docs|build|ci|test)(\([^)]+\))?!?:\s*/i,
    ""
  );

  if (!cleaned) return "Fresh update deployed to Coeur Logistics";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function wrapText(text, maxCharsPerLine = 50, maxLines = 2) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        // Fill remaining words into last line and truncate cleanly if needed
        const restIdx = words.indexOf(word);
        const remaining = words.slice(restIdx).join(" ");
        if (remaining.length > maxCharsPerLine) {
          lines.push(remaining.slice(0, maxCharsPerLine - 1).trimEnd() + "…");
        } else {
          lines.push(remaining);
        }
        return lines;
      }
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function formatUtcStamp(date = new Date()) {
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const m = months[date.getUTCMonth()];
  const d = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${m} ${d} • ${hh}:${mm} UTC`;
}

export function buildVampCardSvg({
  ok = true,
  isMain = true,
  branch = "main",
  actor = "team",
  message = "Fresh update deployed",
  timestamp = formatUtcStamp(),
} = {}) {
  const headline = !ok
    ? "BUILD FAILED"
    : isMain
      ? "NEW UPDATE IS LIVE"
      : "PREVIEW READY";

  const badgeText = !ok
    ? "LIVE SITE SAFE"
    : isMain
      ? "LIVE UPDATE"
      : "PREVIEW BUILD";

  const statusText = !ok
    ? "BLOCKED"
    : isMain
      ? "VERIFIED LIVE"
      : "STAGING";

  const accentPrimary = ok ? "#C8102E" : "#FF1E42";
  const accentBright = ok ? "#FF2A4B" : "#FF4764";
  const summary = cleanUpdateSummary(message);
  const summaryLines = wrapText(summary, 52, 2);

  const branchLabel = String(branch || "main").toUpperCase().slice(0, 22);
  const actorLabel = String(actor || "team").toUpperCase().slice(0, 18);

  const summaryTspans = summaryLines
    .map(
      (line, idx) =>
        `<tspan x="94" dy="${idx === 0 ? 0 : 42}">${escapeXml(line)}</tspan>`
    )
    .join("");

  const summaryY = summaryLines.length === 1 ? 356 : 336;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="560" viewBox="0 0 1120 560">
  <defs>
    <!-- Deep vamp obsidian base gradient -->
    <linearGradient id="vampBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090507"/>
      <stop offset="48%" stop-color="#060406"/>
      <stop offset="100%" stop-color="#110408"/>
    </linearGradient>

    <!-- Blood crimson atmospheric mist glows -->
    <radialGradient id="bloodMistTopRight" cx="84%" cy="14%" r="54%">
      <stop offset="0%" stop-color="${accentPrimary}" stop-opacity="0.46"/>
      <stop offset="42%" stop-color="#6E0416" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#060406" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="bloodMistBottomLeft" cx="12%" cy="94%" r="48%">
      <stop offset="0%" stop-color="#8C061C" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#33020A" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#060406" stop-opacity="0"/>
    </radialGradient>

    <linearGradient id="crimsonStroke" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${accentBright}"/>
      <stop offset="55%" stop-color="${accentPrimary}"/>
      <stop offset="100%" stop-color="#6E0416" stop-opacity="0.2"/>
    </linearGradient>

    <linearGradient id="notesPanelBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#14090D" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#0B0608" stop-opacity="0.96"/>
    </linearGradient>

    <!-- Gritty vamp grain overlay -->
    <filter id="vampGrain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="saturate" values="0" in="noise" result="grayNoise"/>
      <feComponentTransfer in="grayNoise" result="alphaNoise">
        <feFuncA type="linear" slope="0.065"/>
      </feComponentTransfer>
      <feBlend mode="screen" in="SourceGraphic" in2="alphaNoise"/>
    </filter>

    <filter id="redGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>

    <clipPath id="cardClip">
      <rect x="0" y="0" width="1120" height="560" rx="22" ry="22"/>
    </clipPath>
    <clipPath id="notesClip">
      <rect x="64" y="256" width="992" height="148" rx="12" ry="12"/>
    </clipPath>
  </defs>

  <g clip-path="url(#cardClip)">
    <!-- Base Obsidian + Blood Mist -->
    <rect x="0" y="0" width="1120" height="560" fill="url(#vampBg)"/>
    <rect x="0" y="0" width="1120" height="560" fill="url(#bloodMistTopRight)"/>
    <rect x="0" y="0" width="1120" height="560" fill="url(#bloodMistBottomLeft)"/>

    <!-- Subtle gothic diagonal felt-pen scratches across background -->
    <g opacity="0.11" stroke="${accentPrimary}" stroke-linecap="round">
      <path d="M 740 -20 L 1140 310" stroke-width="2.5"/>
      <path d="M 785 -20 L 1140 272" stroke-width="1.2"/>
      <path d="M 855 -20 L 1140 214" stroke-width="4"/>
      <path d="M -20 420 L 210 580" stroke-width="2"/>
      <path d="M -20 455 L 155 580" stroke-width="1.2"/>
    </g>

    <!-- Stylized subtle Vamp Bat-Wing Star Sigil watermark in upper-right -->
    <g transform="translate(945, 198) rotate(-8)" opacity="0.14" fill="${accentPrimary}">
      <path d="M 0 -72 L 16 -22 L 74 -34 L 30 6 L 86 38 L 22 26 L 0 78 L -22 26 L -86 38 L -30 6 L -74 -34 L -16 -22 Z"/>
      <circle cx="0" cy="0" r="10" fill="#060406"/>
    </g>

    <!-- Top raw crimson ink edge + subtle felt-pen blood drips -->
    <path d="M 0 0 L 1120 0 L 1120 11 C 940 16 740 7 540 12 C 340 16 160 8 0 13 Z" fill="${accentPrimary}"/>
    <path d="M 164 10 C 166 28 168 42 164 46 C 160 42 162 26 161 10 Z" fill="${accentPrimary}" opacity="0.9"/>
    <path d="M 182 11 C 184 21 185 28 182 30 C 179 28 180 20 180 11 Z" fill="${accentPrimary}" opacity="0.7"/>
    <path d="M 968 10 C 971 34 973 56 968 62 C 963 56 965 32 965 10 Z" fill="${accentPrimary}" opacity="0.88"/>
    <path d="M 988 10 C 990 24 991 34 988 37 C 985 34 986 22 986 10 Z" fill="${accentPrimary}" opacity="0.65"/>

    <!-- Gritty distressed vamp frame border -->
    <rect x="20" y="24" width="1080" height="514" rx="16" fill="none" stroke="#360D16" stroke-width="1.5"/>

    <!-- Corner fang/crosshair brackets -->
    <g stroke="${accentBright}" stroke-width="2.5" fill="none" stroke-linecap="square" opacity="0.85">
      <path d="M 32 54 L 32 36 L 54 36"/>
      <path d="M 1066 36 L 1088 36 L 1088 54"/>
      <path d="M 32 508 L 32 526 L 54 526"/>
      <path d="M 1066 526 L 1088 526 L 1088 508"/>
    </g>

    <!-- HEADER ROW: Brand Felt-Pen Wordmark (Left) + Skewed Vamp Stamp (Right) -->
    <g transform="translate(64, 84)">
      <!-- Subtle crimson shadow behind brand -->
      <text x="2" y="2" font-family="Permanent Marker" font-size="25" letter-spacing="3" fill="${accentPrimary}" opacity="0.85">COEUR LOGISTICS</text>
      <text x="0" y="0" font-family="Permanent Marker" font-size="25" letter-spacing="3" fill="#FAF4EE">COEUR LOGISTICS</text>
      <!-- Raw felt-pen underline swoosh -->
      <path d="M -2 12 Q 112 4 248 11 Q 268 12 284 9" fill="none" stroke="url(#crimsonStroke)" stroke-width="4" stroke-linecap="round"/>
    </g>

    <!-- Skewed Crimson Vamp Status Stamp -->
    <g transform="translate(806, 52) rotate(-2.2)">
      <rect x="4" y="4" width="250" height="46" rx="5" fill="#060406" stroke="${accentBright}" stroke-width="1.5" opacity="0.9"/>
      <rect x="0" y="0" width="250" height="46" rx="5" fill="${accentPrimary}"/>
      <circle cx="24" cy="23" r="5.5" fill="#FAF4EE"/>
      <text x="136" y="31" text-anchor="middle" font-family="Permanent Marker" font-size="21" letter-spacing="1.5" fill="#FAF4EE">${escapeXml(badgeText)}</text>
    </g>

    <!-- HERO HEADLINE: Heavy Felt-Pen Vamp Display -->
    <g transform="translate(64, 198)">
      <!-- Blood crimson drop ink glow -->
      <text x="5" y="6" font-family="Sedgwick Ave Display" font-size="72" letter-spacing="2" fill="${accentPrimary}" opacity="0.88" filter="url(#redGlow)">${escapeXml(headline)}</text>
      <!-- Offset dark blood outline -->
      <text x="4" y="4" font-family="Sedgwick Ave Display" font-size="72" letter-spacing="2" fill="#8C051B">${escapeXml(headline)}</text>
      <!-- Crisp bone-white felt pen strokes -->
      <text x="0" y="0" font-family="Sedgwick Ave Display" font-size="72" letter-spacing="2" fill="#FAF5F0">${escapeXml(headline)}</text>

      <!-- Jagged marker slash accent under headline -->
      <path d="M -4 20 C 175 11 415 24 670 15 C 760 12 830 16 910 13" fill="none" stroke="url(#crimsonStroke)" stroke-width="5" stroke-linecap="round"/>
      <path d="M 12 28 C 190 24 380 29 520 25" fill="none" stroke="${accentBright}" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
    </g>

    <!-- WHAT CHANGED PANEL -->
    <g>
      <g clip-path="url(#notesClip)">
        <rect x="64" y="256" width="992" height="148" fill="url(#notesPanelBg)"/>
        <!-- Razor-flush left felt-pen crimson accent bar -->
        <rect x="64" y="256" width="9" height="148" fill="${accentPrimary}"/>
      </g>
      <rect x="64" y="256" width="992" height="148" rx="12" fill="none" stroke="#4D111D" stroke-width="1.5"/>

      <!-- Section eyebrow -->
      <text x="94" y="290" font-family="Space Mono" font-size="13" font-weight="700" letter-spacing="3" fill="${accentBright}">// WHAT CHANGED</text>

      <!-- Handwritten Felt-Brush Summary -->
      <text x="94" y="${summaryY}" font-family="Caveat Brush" font-size="35" fill="#F5EDE6">${summaryTspans}</text>
    </g>

    <!-- BOTTOM METADATA STRIP (Clean Product Metadata — Zero GitHub Jargon) -->
    <line x1="64" y1="436" x2="1056" y2="436" stroke="#3B0E18" stroke-width="1.5"/>

    <!-- Column 1: BY -->
    <g transform="translate(64, 462)">
      <text x="0" y="0" font-family="Space Mono" font-size="12" font-weight="700" letter-spacing="2.5" fill="#9E7E85">PUSHED BY</text>
      <text x="0" y="34" font-family="Permanent Marker" font-size="25" letter-spacing="1" fill="#FAF4EE">${escapeXml(actorLabel)}</text>
    </g>

    <!-- Column 2: BRANCH -->
    <g transform="translate(330, 462)">
      <text x="0" y="0" font-family="Space Mono" font-size="12" font-weight="700" letter-spacing="2.5" fill="#9E7E85">BRANCH</text>
      <text x="0" y="34" font-family="Permanent Marker" font-size="25" letter-spacing="1" fill="${accentBright}">${escapeXml(branchLabel)}</text>
    </g>

    <!-- Column 3: STATUS -->
    <g transform="translate(590, 462)">
      <text x="0" y="0" font-family="Space Mono" font-size="12" font-weight="700" letter-spacing="2.5" fill="#9E7E85">STATUS</text>
      <text x="0" y="34" font-family="Permanent Marker" font-size="25" letter-spacing="1" fill="#FAF4EE">${escapeXml(statusText)}</text>
    </g>

    <!-- Right-aligned Timestamp + Vamp Star -->
    <g transform="translate(1056, 462)" text-anchor="end">
      <text x="0" y="0" font-family="Space Mono" font-size="12" font-weight="700" letter-spacing="2" fill="#9E7E85">CLOUDFLARE EDGE</text>
      <text x="0" y="31" font-family="Space Mono" font-size="15" font-weight="700" letter-spacing="1.2" fill="#D4BAC0">${escapeXml(timestamp)}</text>
    </g>

    <!-- Subtle grain texture pass over entire card -->
    <rect x="0" y="0" width="1120" height="560" fill="transparent" filter="url(#vampGrain)"/>
  </g>
</svg>`;
}

export function renderVampCardPng(options = {}) {
  const svg = buildVampCardSvg(options);
  const fontFiles = [
    path.join(FONTS_DIR, "PermanentMarker-Regular.ttf"),
    path.join(FONTS_DIR, "SedgwickAveDisplay-Regular.ttf"),
    path.join(FONTS_DIR, "CaveatBrush-Regular.ttf"),
    path.join(FONTS_DIR, "SpaceMono-Bold.ttf"),
  ].filter((f) => fs.existsSync(f));

  const resvg = new Resvg(svg, {
    fitTo: {
      mode: "width",
      value: 1120,
    },
    font: {
      fontFiles,
      loadSystemFonts: false,
      defaultFontFamily: "Permanent Marker",
    },
  });

  return resvg.render().asPng();
}

// Allow direct CLI invocation for local previews
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outIdx = process.argv.indexOf("--out");
  const outPath =
    outIdx !== -1 && process.argv[outIdx + 1]
      ? process.argv[outIdx + 1]
      : path.join(__dirname, "preview.png");

  const png = renderVampCardPng({
    ok: (process.env.JOB_STATUS || "success") === "success",
    isMain: (process.env.REF_NAME || "main") === "main",
    branch: process.env.REF_NAME || "main",
    actor: process.env.ACTOR || "NEMO734",
    message:
      process.env.COMMIT_MSG ||
      "feat(bot): custom vamp felt-pen update card and clean Discord alerts",
  });

  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, png);
  console.log(`Rendered vamp card -> ${outPath} (${png.length} bytes)`);
}
