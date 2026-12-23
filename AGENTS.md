# Coeur Logistics

## Overview
Multi-hub warehouse dispatch, live tracking, mid-transit rerouting, in-transit RTO, and driver mobile PWA built with **TanStack Start**, **Vite**, **React 19**, **Tailwind CSS v4**, **Firebase (Firestore + Auth)**, and **Cloudflare R2**.

## Guidelines
- Use standard Vite & TanStack Start conventions (`vite.config.ts`).
- Keep environment secrets in `.env` (untracked in git); document all required env vars in `.env.example`.
- Keep Firestore security rules up to date in `firebase/firestore.rules` (enforcing append-only `shipments/{id}/events`) and the Cloudflare R2 upload proxy in `cloudflare/r2-worker.js`.
- Always preserve graceful Local / Dummy Hub Demo Mode fallback when Firebase or Cloudflare R2 env vars are unset.
