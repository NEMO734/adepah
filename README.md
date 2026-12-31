# Coeur Logistics

Multi-hub warehouse dispatch, live parcel tracking, mid-transit rerouting, and in-transit cancellation (RTO) built with **TanStack Start**, **React 19**, **Tailwind CSS v4**, **Firebase (Firestore + Auth)**, and **Cloudflare (Workers + R2)**.

## Two Focused Pages
1. **Customer Home (`/`)**: Track a parcel live, ship a parcel (auto-matched to the closest open warehouse), get an instant GHS quote, change drop-off address mid-trip, or cancel safely.
2. **Staff & Warehouses (`/ops`)**: Update parcel progress step-by-step, attach delivery photo proofs to Cloudflare R2, manage starter/live hubs, and handle address changes & mid-trip returns.

## Hosting on Cloudflare Workers (Free Team + Auto-Deploy on Every Push)
1. Open **Cloudflare Dashboard → Workers & Pages → Create → Workers → Import a repository** and select **`NEMO734/adepah`**.
2. Set:
   - **Project name**: `coeur-logistics`
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
3. Add your Firebase & R2 environment variables (from `.env.example`) under **Settings → Variables and Secrets**.
4. Invite teammates for **$0** under **Cloudflare → Manage Account → Members** and **GitHub → Settings → Collaborators**. Every push to `main` from any teammate deploys live automatically, and every branch/PR gets an instant Cloudflare preview URL.

## Discord Server Deploy Alerts (Optional, Free)
In GitHub (**Settings → Secrets and variables → Actions**), add:
- `DISCORD_WEBHOOK_URL`: Your Discord channel webhook URL.
- `LIVE_SITE_URL`: Your live Cloudflare URL (e.g. `https://coeur-logistics.<your-subdomain>.workers.dev`).

Every push or PR automatically runs TypeScript + Cloudflare build checks via `.github/workflows/ci-discord.yml` and posts a status card to Discord.

## Local Development
```sh
npm install
npm run dev
```
