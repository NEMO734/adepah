# Adepah

## Overview
Full-stack Persona 5-styled marketplace & multi-hub logistics web application built with **TanStack Start**, **Vite**, **React 19**, **Tailwind CSS v4**, **Firebase (Firestore + Auth)**, and **Cloudflare R2**.

## Guidelines
- Use standard Vite & TanStack Start conventions (`vite.config.ts`).
- Keep environment secrets in `.env` (untracked in git); document any new required environment variables in `.env.example`.
- Keep Firebase Firestore rules up to date in `firebase/firestore.rules` and Cloudflare R2 media worker in `cloudflare/r2-worker.js`.
- Always preserve graceful Local / Dummy Hub Demo Mode fallback when Firebase or Cloudflare R2 env vars are unset.
