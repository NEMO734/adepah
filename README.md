# Coeur Logistics

Clean, multi-hub warehouse dispatch, live parcel tracking, mid-transit rerouting, and driver mobile custody platform powered by **TanStack Start**, **React 19**, **Tailwind CSS v4**, **Firebase (Firestore + Auth)**, and **Cloudflare R2**.

## Three Focused Surfaces
1. **Customer Portal (`/`, `/ship`, `/track/$id`)**: Live tracking ID lookup, book deliveries with real-time nearest-warehouse proximity preview & Cloudflare R2 package photos, self-service mid-transit rerouting, and smart pre-dispatch cancel / in-transit Return-to-Origin (`CANCEL_REQUESTED_RTO`).
2. **Operations & Warehouse Dashboard (`/ops`)**: Manage dummy & live warehouse hubs (GPS coordinates, shelf capacity, online/offline toggles), master dispatch & append-only chain-of-custody ledger, inline hub/driver assignment, and dedicated Reroute/RTO exceptions queue.
3. **Driver Mobile App / PWA (`/driver`)**: Installable mobile-first PWA (`public/manifest.webmanifest`) with driver ID logging, hub filtering, urgent RTO & Reroute alert cards, one-tap custody scans, and camera Proof-of-Delivery photo uploads to Cloudflare R2.

## Backend Stack (Shared by Web + Future Native Mobile App)
- **Database & Auth**: **Firebase Firestore + Firebase Auth** (`src/integrations/firebase/`, Security Rules in [`firebase/firestore.rules`](./firebase/firestore.rules)). Runs immediately in **Local / Dummy Hub Demo Mode** when `VITE_FIREBASE_*` keys are unset.
- **Media Storage**: **Cloudflare R2** (`src/integrations/r2/client.server.ts`, Worker template in [`cloudflare/r2-worker.js`](./cloudflare/r2-worker.js)) for package intake & Proof-of-Delivery photos (10 GB free, $0 egress).

## Quick Start

```sh
npm install
cp .env.example .env   # optional — works immediately in Local Demo Mode without keys
npm run dev
```

## Production Build

```sh
npm run build
npm run start
```
