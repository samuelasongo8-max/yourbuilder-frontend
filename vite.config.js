import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const legacyAssetDirectories = ["assets", "css", "js", "templates"];

export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: process.env.YOURBUILDER_API_PROXY_TARGET || "http://127.0.0.1:3001"
      }
    }
  },
  plugins: [
    react(),
    {
      name: "copy-builder-assets",
      apply: "build",
      closeBundle() {
        const outputDirectory = resolve(process.cwd(), "dist");
        for (const directory of legacyAssetDirectories) {
          const source = resolve(process.cwd(), directory);
          if (!existsSync(source)) {
            throw new Error(`Required builder assets are missing: ${directory}`);
          }
          cpSync(source, resolve(outputDirectory, directory), { recursive: true });
        }
      }
    }
  ]
});
