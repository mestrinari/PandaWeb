import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  build: {
    manifest: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "vendor-faker",
              test: /node_modules[\\/]@faker-js[\\/]faker/,
              maxSize: 400_000,
            },
            {
              name: "vendor-msw",
              test: /node_modules[\\/]msw/,
              maxSize: 400_000,
            },
            {
              name: "vendor-validadores",
              test: /node_modules[\\/](zod|valibot|validonce|ky)/,
            },
            {
              name: "kubb-gerados-base",
              test: /src[\\/]api[\\/]kubb[\\/]/,
              maxSize: 400_000,
            },
            {
              name: "kubb-gerados-extras",
              test: /src[\\/]api[\\/]kubb-(ky|mcp|validonce)[\\/]/,
              maxSize: 400_000,
            },
            {
              name: "vendor-maestro-partitura",
              test: /node_modules[\\/]maestro-partitura/,
            },
          ],
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
