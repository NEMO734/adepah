# Marketly (`bazaar-builder-friend`)

Full-stack e-commerce marketplace with live delivery tracking, seller dashboards, and admin console, powered by **TanStack Start**, **React 19**, **Vite**, **Tailwind CSS v4**, and **Supabase**.

## Prerequisites
- **Node.js** (v20+ LTS recommended) and **npm**
- A **Supabase** project (cloud or self-hosted)

## Local Setup

1. **Install dependencies:**
   ```sh
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your Supabase project credentials:
   ```sh
   cp .env.example .env
   ```

3. **Initialize Database Schema (New Supabase Project):**
   Open the **SQL Editor** in your Supabase dashboard and run [`supabase/full_schema.sql`](./supabase/full_schema.sql) (or apply the individual migrations in `supabase/migrations/`).

4. **Start the development server:**
   ```sh
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

## Production Build & SSR Server

```sh
npm run build
npm run start
```
