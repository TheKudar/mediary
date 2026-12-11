import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  root: path.resolve(import.meta.dirname, "studio"),
  envDir: import.meta.dirname,
  publicDir: false,
  plugins: [react()],
  build: { outDir: "dist" },
  server: {
    host: "0.0.0.0",
    port: Number(process.env.STUDIO_DEV_PORT || 8450),
    strictPort: true,
    fs: { allow: [import.meta.dirname] },
    proxy: { "/api": process.env.MEDIARY_GATEWAY || "http://127.0.0.1:8098" },
  },
});
