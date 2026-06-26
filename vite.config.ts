import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served from https://<user>.github.io/yentrans-rate-portal/ in production,
// so assets need that base path. Dev stays at root.
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/yentrans-rate-portal/" : "/",
  plugins: [react()],
  server: { port: 5180 },
  preview: { port: 5180 },
}));
