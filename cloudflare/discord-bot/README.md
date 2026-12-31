# Coeur Logistics Discord Bot (Cloudflare Workers — $0/mo)

Serverless Discord slash-command bot running 24/7 on Cloudflare Workers with zero dependencies and zero home server needed.

## Commands
- `/ping` — Confirm the bot is online
- `/site` — Get live Customer Home & Staff Portal links (with clickable buttons)
- `/status` — Check latest GitHub Actions build status & last commit
- `/deploys` — List active branches, latest commits, and clickable preview links
- `/track <id>` — Direct deep-link (`/?track=<id>`) that opens live tracking immediately

## 3-Minute Setup

### 1. Deploy the Bot Worker on Cloudflare
1. Open **Cloudflare Dashboard → Workers & Pages → Create → Create Worker** (name it `coeur-discord-bot`).
2. Paste the contents of [`worker.js`](./worker.js) and click **Deploy**.
3. Go to **Settings → Variables and Secrets** and add:
   - `DISCORD_PUBLIC_KEY` (Secret) — copy from **Discord Developer Portal → Your App → General Information → Public Key**
   - `LIVE_SITE_URL` — your live site URL (e.g. `https://coeur-logistics.<subdomain>.workers.dev`)
   - `CF_PREVIEW_BASE` *(optional)* — `<worker>.<subdomain>.workers.dev` for automatic per-branch preview URLs
4. Copy your bot Worker URL (e.g. `https://coeur-discord-bot.<subdomain>.workers.dev`).

### 2. Connect Discord Developer Portal
1. Open **Discord Developer Portal → Your App → General Information**.
2. Paste your Worker URL into **Interactions Endpoint URL** and click **Save Changes** (Discord will automatically verify the Ed25519 signature!).

### 3. Register Slash Commands Once
Run from the project root in PowerShell:
```powershell
$env:DISCORD_APP_ID="YOUR_APPLICATION_ID"
$env:DISCORD_BOT_TOKEN="YOUR_BOT_TOKEN"
$env:DISCORD_GUILD_ID="YOUR_SERVER_ID"
node cloudflare/discord-bot/register-commands.mjs
```
