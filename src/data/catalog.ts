import catElectronics from "@/assets/cat-electronics.jpg";
import catHome from "@/assets/cat-home.jpg";
import catFashion from "@/assets/cat-fashion.jpg";
import catKitchen from "@/assets/cat-kitchen.jpg";
import monitorFront from "@/assets/monitor-front.jpg";
import monitorAngle from "@/assets/monitor-angle.jpg";
import monitorDesk from "@/assets/monitor-desk.jpg";

export type Review = {
  author: string;
  rating: number;
  title: string;
  body: string;
  date: string;
};

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: CategorySlug;
  price: number;
  was?: number;
  rating: number;
  reviews: number;
  images: string[];
  bullets: string[];
  description: string;
  stock: number;
  prime: boolean;
  reviewList?: Review[];
  /** Seller shop name for marketplace listings. */
  shop?: string;
  /** Seller owner user ID (for Patreon-style Creator Page link). */
  ownerId?: string;
  /** Region codes a seller ships to (empty/undefined = default rules). */
  regions?: string[];
  /** True for instant-delivery digital editing packs (unlocked only after payment is confirmed). */
  isDigital?: boolean | undefined;
  /** Format / software compatibility metadata (e.g. "After Effects .ffx / .aep + WAV SFX"). */
  fileFormat?: string | undefined;
  /** Human-readable pack size (e.g. "185 MB"). */
  fileSizeLabel?: string | undefined;
  /** Optional Patreon-style membership tier ID that includes this pack. */
  tierId?: string | null | undefined;
};

export type CategorySlug =
  | "digital-packs"
  | "electronics"
  | "monitors"
  | "home"
  | "fashion"
  | "kitchen"
  | "books"
  | "toys";

export const categories: { slug: CategorySlug; title: string; blurb: string; img: string }[] = [
  {
    slug: "digital-packs",
    title: "Digital Editing Packs",
    blurb: "AE presets, LUTs, SFX, FL Studio kits & project files (instant unlock)",
    img: catElectronics,
  },
  {
    slug: "electronics",
    title: "Electronics & tech",
    blurb: "Audio, wearables and everyday gadgets",
    img: catElectronics,
  },
  {
    slug: "monitors",
    title: "Computer monitors",
    blurb: "Displays for work, study and play",
    img: monitorFront,
  },
  { slug: "home", title: "Cozy home picks", blurb: "Textiles, lighting and decor", img: catHome },
  { slug: "fashion", title: "Everyday fashion", blurb: "Bags, basics and accessories", img: catFashion },
  { slug: "kitchen", title: "Kitchen essentials", blurb: "Cookware, prep and brewing", img: catKitchen },
  { slug: "books", title: "Books", blurb: "Paperbacks, notebooks and planners", img: catHome },
  { slug: "toys", title: "Toys & games", blurb: "Puzzles, blocks and board games", img: catFashion },
];

export const categoryTitle = (slug: string) =>
  categories.find((c) => c.slug === slug)?.title ?? "All products";

export const products: Product[] = [
  {
    id: "phantom-vfx-editing-pack",
    name: "Phantom VFX & Drift Phonk Editing Pack Vol. 1 — After Effects Presets, Twixtor, Shakes & 808 SFX",
    brand: "Team Ator Studio",
    shop: "Team Ator Studio",
    category: "digital-packs",
    price: 4.99,
    was: 9.99,
    rating: 4.9,
    reviews: 128,
    images: [catElectronics],
    bullets: [
      "⚡ Instant digital download unlocked immediately after Mobile Money confirmation",
      "45+ After Effects (.ffx) shakes, zooms, Sapphire & RGU glow presets",
      "120+ Drift Phonk risers, impacts, cowbells & transition WAV SFX",
      "Commercial & YouTube/TikTok creator license included",
    ],
    description:
      "Built for fast-paced edits: drop-in After Effects presets, color-grade LUTs, and punchy audio transitions delivered instantly once your MoMo payment is verified.",
    stock: 9999,
    prime: true,
    isDigital: true,
    fileFormat: "After Effects (.ffx / .aep) + WAV SFX (.zip)",
    fileSizeLabel: "240 MB",
  },
  {
    id: "lumen-27-qhd-monitor",
    name: 'Lumen Basics 27" QHD Computer Monitor, 100Hz IPS, HDMI & USB-C, Height Adjustable Stand',
    brand: "Lumen Basics",
    category: "monitors",
    price: 179.99,
    was: 229.99,
    rating: 4.6,
    reviews: 8412,
    images: [monitorFront, monitorAngle, monitorDesk],
    bullets: [
      '27" QHD (2560 x 1440) IPS panel with 178° viewing angles',
      "100Hz refresh rate and 4ms response for smooth scrolling and casual gaming",
      "USB-C with 65W laptop charging, plus 2x HDMI and 1x DisplayPort",
      "Height, tilt and swivel adjustable stand; 100x100mm wall mount compatible",
      "Low blue light mode and flicker-free backlight for long work sessions",
    ],
    description:
      "A do-everything 27-inch desktop display. The QHD IPS panel gives you noticeably more room than a 1080p screen, colours stay consistent off-axis, and a single USB-C cable carries video while charging your laptop. The stand moves the way you need it to, so you can set it at eye level without a stack of books.",
    stock: 12,
    prime: true,
    reviewList: [
      {
        author: "Dana R.",
        rating: 5,
        title: "Exactly what my desk needed",
        body: "Sharp text, easy setup, and one cable to my laptop. The height adjustment alone is worth it.",
        date: "August 2, 2026",
      },
      {
        author: "Marcus T.",
        rating: 4,
        title: "Great value, average speakers",
        body: "Panel is lovely and 100Hz feels smooth. The built-in speakers are thin, but I use headphones anyway.",
        date: "July 19, 2026",
      },
      {
        author: "Priya S.",
        rating: 5,
        title: "Replaced two old screens with one",
        body: "The extra vertical space means I can keep a document and a browser side by side comfortably.",
        date: "June 30, 2026",
      },
    ],
  },
  {
    id: "lumen-24-fhd-monitor",
    name: 'Lumen Basics 24" FHD Monitor, 75Hz, HDMI + VGA, Tilt Stand',
    brand: "Lumen Basics",
    category: "monitors",
    price: 99.0,
    was: 129.0,
    rating: 4.4,
    reviews: 5210,
    images: [monitorFront, monitorAngle],
    bullets: ['24" Full HD IPS panel', "75Hz refresh, 5ms response", "HDMI and VGA inputs"],
    description: "A compact everyday display for study desks and home offices.",
    stock: 30,
    prime: true,
  },
  {
    id: "arcline-34-ultrawide",
    name: 'Arcline 34" Curved Ultrawide Monitor, 144Hz, USB-C Hub',
    brand: "Arcline",
    category: "monitors",
    price: 429.0,
    was: 549.0,
    rating: 4.7,
    reviews: 2190,
    images: [monitorAngle, monitorFront],
    bullets: ["3440x1440 curved VA panel", "144Hz with adaptive sync", "Built-in 4-port USB hub"],
    description: "A wide canvas for timelines, spreadsheets and immersive games.",
    stock: 5,
    prime: false,
  },
  {
    id: "pulse-over-ear-headphones",
    name: "Pulse Wireless Over-Ear Headphones, Active Noise Cancelling, 40h Battery",
    brand: "Pulse",
    category: "electronics",
    price: 89.99,
    was: 149.99,
    rating: 4.6,
    reviews: 12874,
    images: [catElectronics],
    bullets: ["Hybrid ANC", "40 hour battery", "Memory foam earcups"],
    description: "Comfortable noise cancelling headphones for commutes and focus time.",
    stock: 40,
    prime: true,
  },
  {
    id: "pulse-fit-smartwatch",
    name: "Pulse Fit Smartwatch, Heart Rate & Sleep Tracking, 7-Day Battery",
    brand: "Pulse",
    category: "electronics",
    price: 119.0,
    was: 179.0,
    rating: 4.3,
    reviews: 22140,
    images: [catElectronics],
    bullets: ["AMOLED display", "Sleep and heart rate tracking", "5ATM water resistant"],
    description: "A lightweight tracker that keeps up with training and everyday wear.",
    stock: 22,
    prime: true,
  },
  {
    id: "pulse-desk-speaker",
    name: "Pulse Compact Desk Speaker, Bluetooth 5.3, 12h Playtime",
    brand: "Pulse",
    category: "electronics",
    price: 44.5,
    was: 59.0,
    rating: 4.2,
    reviews: 3310,
    images: [catElectronics],
    bullets: ["Room-filling sound", "12 hour playtime", "USB-C charging"],
    description: "A small speaker with a surprisingly full low end.",
    stock: 60,
    prime: true,
  },
  {
    id: "clayware-mug-set",
    name: "Clayware Speckled Ceramic Mug Set, 4 Pack, 12oz",
    brand: "Clayware",
    category: "home",
    price: 24.5,
    was: 34.0,
    rating: 4.8,
    reviews: 3401,
    images: [catHome],
    bullets: ["Stoneware, dishwasher safe", "Set of 4", "12oz capacity"],
    description: "Hand-finished speckled mugs that survive daily use.",
    stock: 80,
    prime: true,
  },
  {
    id: "hearth-knit-throw",
    name: "Hearth Chunky Knit Throw Blanket, 50 x 60 in",
    brand: "Hearth",
    category: "home",
    price: 39.99,
    was: 59.99,
    rating: 4.9,
    reviews: 1755,
    images: [catHome],
    bullets: ["Chunky hand-knit texture", "Machine washable", "Three colourways"],
    description: "A weighty, soft throw for the end of the sofa.",
    stock: 18,
    prime: true,
  },
  {
    id: "hearth-table-lamp",
    name: "Hearth Ribbed Glass Table Lamp with Linen Shade",
    brand: "Hearth",
    category: "home",
    price: 58.0,
    rating: 4.5,
    reviews: 640,
    images: [catHome],
    bullets: ["Warm dimmable bulb included", "Ribbed glass base", "Fabric shade"],
    description: "Soft bedside lighting with a gentle glow.",
    stock: 26,
    prime: false,
  },
  {
    id: "northbound-canvas-tote",
    name: "Northbound Canvas Everyday Tote with Inner Pocket",
    brand: "Northbound",
    category: "fashion",
    price: 18.0,
    was: 29.0,
    rating: 4.4,
    reviews: 908,
    images: [catFashion],
    bullets: ["16oz cotton canvas", "Reinforced straps", "Zip inner pocket"],
    description: "A sturdy tote that folds flat when you don't need it.",
    stock: 120,
    prime: true,
  },
  {
    id: "northbound-crew-sweatshirt",
    name: "Northbound Heavyweight Crew Sweatshirt, Unisex",
    brand: "Northbound",
    category: "fashion",
    price: 42.0,
    was: 58.0,
    rating: 4.6,
    reviews: 2210,
    images: [catFashion],
    bullets: ["400gsm brushed fleece", "Ribbed cuffs", "Pre-shrunk"],
    description: "A thick, structured crewneck that keeps its shape.",
    stock: 44,
    prime: true,
  },
  {
    id: "northbound-wool-socks",
    name: "Northbound Merino Wool Crew Socks, 3 Pack",
    brand: "Northbound",
    category: "fashion",
    price: 21.0,
    rating: 4.7,
    reviews: 1480,
    images: [catFashion],
    bullets: ["Merino blend", "Cushioned sole", "3 pairs"],
    description: "Warm in winter, breathable the rest of the year.",
    stock: 200,
    prime: true,
  },
  {
    id: "coppertop-stock-pot",
    name: "Coppertop Non-Stick 6qt Stock Pot with Glass Lid",
    brand: "Coppertop",
    category: "kitchen",
    price: 54.95,
    was: 79.95,
    rating: 4.7,
    reviews: 5620,
    images: [catKitchen],
    bullets: ["6 quart capacity", "Ceramic non-stick", "Oven safe to 400°F"],
    description: "A workhorse pot for stocks, pasta and big-batch cooking.",
    stock: 15,
    prime: true,
  },
  {
    id: "coppertop-chef-knife",
    name: 'Coppertop 8" Chef Knife, High Carbon Stainless Steel',
    brand: "Coppertop",
    category: "kitchen",
    price: 36.0,
    was: 49.0,
    rating: 4.8,
    reviews: 7320,
    images: [catKitchen],
    bullets: ["Full tang", "Balanced pakkawood handle", "Hand wash"],
    description: "The one knife most home kitchens actually need.",
    stock: 33,
    prime: true,
  },
  {
    id: "coppertop-pour-over",
    name: "Coppertop Glass Pour-Over Coffee Set with Reusable Filter",
    brand: "Coppertop",
    category: "kitchen",
    price: 28.0,
    rating: 4.5,
    reviews: 1902,
    images: [catKitchen],
    bullets: ["600ml borosilicate carafe", "Stainless reusable filter", "Cork collar"],
    description: "Clean, bright filter coffee without paper filters.",
    stock: 52,
    prime: false,
  },
  {
    id: "margin-notes-planner",
    name: "Margin Notes Undated Weekly Planner, Hardcover",
    brand: "Margin Notes",
    category: "books",
    price: 22.0,
    was: 30.0,
    rating: 4.6,
    reviews: 860,
    images: [catHome],
    bullets: ["Undated, start any week", "120gsm paper", "Lay-flat binding"],
    description: "A calm weekly layout with room for actual notes.",
    stock: 90,
    prime: true,
  },
  {
    id: "margin-notes-dot-grid",
    name: "Margin Notes A5 Dot Grid Notebook, 2 Pack",
    brand: "Margin Notes",
    category: "books",
    price: 16.5,
    rating: 4.7,
    reviews: 2400,
    images: [catHome],
    bullets: ["A5 size", "Dot grid", "Elastic closure"],
    description: "Bleed-resistant paper for pens that actually flow.",
    stock: 140,
    prime: true,
  },
  {
    id: "tinker-block-set",
    name: "Tinker 240-Piece Wooden Building Block Set",
    brand: "Tinker",
    category: "toys",
    price: 34.99,
    was: 44.99,
    rating: 4.8,
    reviews: 1520,
    images: [catFashion],
    bullets: ["240 solid beech pieces", "Water-based paint", "Storage bag included"],
    description: "Open-ended blocks that survive more than one childhood.",
    stock: 40,
    prime: true,
  },
  {
    id: "tinker-family-board-game",
    name: "Tinker Harbour Trade Family Board Game, 2-5 Players",
    brand: "Tinker",
    category: "toys",
    price: 29.0,
    rating: 4.4,
    reviews: 705,
    images: [catFashion],
    bullets: ["45 minute play time", "Ages 8+", "2-5 players"],
    description: "A light trading game that finishes before bedtime.",
    stock: 24,
    prime: false,
  },
];

export const getProduct = (id: string) => products.find((p) => p.id === id);

export const productsByCategory = (slug: string) => {
  if (slug === "deals") return products.filter((p) => p.was);
  return products.filter((p) => p.category === slug);
};

export const searchProducts = (q: string) => {
  const t = q.trim().toLowerCase();
  if (!t) return products;
  return products.filter((p) =>
    [p.name, p.brand, p.category, p.description, ...p.bullets].join(" ").toLowerCase().includes(t),
  );
};

export const formatUSD = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
