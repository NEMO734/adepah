# Adepah

Full-stack Persona 5-styled marketplace & multi-hub logistics platform powered by **TanStack Start**, **React 19**, **Vite**, **Tailwind CSS v4**, **Firebase (Firestore + Auth)**, and **Cloudflare R2**.

## Architecture
- **Customer Portal (`/`, `/checkout`, `/orders`, `/order/$id`)**: Storefront, Ghana Mobile Money checkout, GPS delivery zone selector with auto-assigned nearest warehouse, live tracking radar, self-service mid-transit rerouting, and smart pre-dispatch cancel / in-transit Return-to-Origin (`CANCELLED_RTO`).
- **Operations, Warehouse & Driver Portal (`/admin`, `/courier`)**: Multi-warehouse manager (pre-seeded with 4 Ghana dummy hubs), Haversine proximity dispatch, append-only `shipmentEvents` chain-of-custody ledger, live driver reroute & RTO alerts, and Proof-of-Delivery photo uploads to Cloudflare R2.
- **Database & Auth**: **Firebase Firestore + Firebase Auth** (`src/integrations/firebase/`, Security Rules in [`firebase/firestore.rules`](./firebase/firestore.rules)). Runs automatically in **Local / Dummy Hub Demo Mode** when `VITE_FIREBASE_*` keys are empty so you can test immediately and drop in credentials later.
- **Media & File Storage**: **Cloudflare R2** (`src/integrations/r2/client.server.ts`, ready-to-deploy Worker in [`cloudflare/r2-worker.js`](./cloudflare/r2-worker.js)) for product images, Proof-of-Delivery photos, and digital packs (10 GB free, $0 egress).

## Local Setup

1. **Install dependencies:**
   ```sh
   npm install
   ```

2. **Configure environment variables (optional for Demo Mode):**
   Copy `.env.example` to `.env` and fill in your Firebase (`VITE_FIREBASE_*`) and Cloudflare R2 (`R2_WORKER_URL` / `R2_*`) keys when ready:
   ```sh
   cp .env.example .env
   ```

3. **Start the development server:**
   ```sh
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

## Production Build & SSR Server

```sh
npm run build
npm run start
```
