import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

export default defineConfig({
  server: {
    port: 3000,
    watch: {
      ignored: ["**/.output/**"],
    },
  },
  plugins: [
    tsConfigPaths({
      projects: ["./tsconfig.json"],
    }),
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
    }),
    viteReact(),
    nitro({
      preset: process.env["VERCEL"] ? "vercel" : "cloudflare_module",
      compatibilityDate: "2025-01-01",
      cloudflare: {
        deployConfig: true,
        nodeCompat: true,
      },
    }),
  ],
});
