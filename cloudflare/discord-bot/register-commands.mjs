/**
 * One-time script to register Coeur Logistics slash commands on your Discord bot.
 *
 * Run in PowerShell:
 *   $env:DISCORD_APP_ID="your-application-id"
 *   $env:DISCORD_BOT_TOKEN="your-bot-token"
 *   $env:DISCORD_GUILD_ID="your-server-id"   # optional: instant registration in your server!
 *   node cloudflare/discord-bot/register-commands.mjs
 */

const appId = (process.env.DISCORD_APP_ID || "").trim();
const botToken = (process.env.DISCORD_BOT_TOKEN || "").trim();
const guildId = (process.env.DISCORD_GUILD_ID || "").trim();

if (!appId || !botToken) {
  console.error("Set DISCORD_APP_ID and DISCORD_BOT_TOKEN environment variables first.");
  process.exit(1);
}

const commands = [
  { name: "ping", description: "Check if the Coeur Logistics bot is online" },
  { name: "site", description: "Get the live Coeur Logistics Customer & Staff links" },
  { name: "status", description: "Check the latest GitHub build status and last commit" },
  { name: "deploys", description: "List active branches, recent commits, and preview links" },
  {
    name: "track",
    description: "Get a direct tracking link for a Coeur parcel ID",
    options: [
      {
        name: "id",
        description: "Tracking number (e.g. CR-842KLP)",
        type: 3,
        required: true,
      },
    ],
  },
];

const endpoint = guildId
  ? `https://discord.com/api/v10/applications/${appId}/guilds/${guildId}/commands`
  : `https://discord.com/api/v10/applications/${appId}/commands`;

const res = await fetch(endpoint, {
  method: "PUT",
  headers: {
    Authorization: `Bot ${botToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(commands),
});

if (!res.ok) {
  console.error("Failed to register commands:", res.status, await res.text());
  process.exit(1);
}

const data = await res.json();
console.log(
  `Registered ${data.length} slash commands (${guildId ? `guild ${guildId} — instant` : "global — up to 1 hr"}):`,
  data.map((c) => `/${c.name}`).join(", "),
);
