import { renderVampCardPng } from "./render-card.mjs";

const botToken = (process.env.DISCORD_BOT_TOKEN || "").trim();
const channelId = (process.env.DISCORD_CHANNEL_ID || "").trim();
const webhookUrl = (process.env.DISCORD_WEBHOOK_URL || "").trim();

if ((!botToken || !channelId) && !webhookUrl) {
  console.log("No Discord credentials configured; skipping alert.");
  process.exit(0);
}

const ok = process.env.JOB_STATUS === "success";
const refName = process.env.REF_NAME || "main";
const isMain = process.env.EVENT_NAME === "push" && refName === "main";
const liveUrl = (process.env.LIVE_SITE_URL || "").trim().replace(/\/+$/, "");
const runUrl = (process.env.RUN_URL || "").trim();

const pngBuffer = renderVampCardPng({
  ok,
  isMain,
  branch: refName,
  actor: process.env.ACTOR || "team",
  message: process.env.COMMIT_MSG || "Fresh update deployed",
});

// Clean product-only action buttons (no GitHub commit link on successful deploys)
const buttons = [];
if (ok && liveUrl) {
  buttons.push({ type: 2, style: 5, label: "Open Live Site", url: liveUrl });
  buttons.push({ type: 2, style: 5, label: "Staff & Warehouses", url: `${liveUrl}/ops` });
} else if (!ok && runUrl) {
  buttons.push({ type: 2, style: 5, label: "View Build Error", url: runUrl });
}

const useBot = Boolean(botToken && channelId);
const targetUrl = useBot
  ? `https://discord.com/api/v10/channels/${channelId}/messages`
  : webhookUrl;

const payload = useBot
  ? {
      ...(buttons.length > 0 ? { components: [{ type: 1, components: buttons }] } : {}),
    }
  : {
      username: "Coeur Logistics",
    };

const form = new FormData();
form.append("payload_json", JSON.stringify(payload));
form.append(
  "files[0]",
  new Blob([pngBuffer], { type: "image/png" }),
  "coeur-update.png"
);

const res = await fetch(targetUrl, {
  method: "POST",
  headers: useBot ? { Authorization: `Bot ${botToken}` } : {},
  body: form,
});

if (!res.ok) {
  console.error("Discord API error:", res.status, await res.text());
  process.exit(1);
}

console.log(
  "Posted vamp update card to Discord via",
  useBot ? "Bot API (image card + action buttons)" : "Webhook (image card)"
);
