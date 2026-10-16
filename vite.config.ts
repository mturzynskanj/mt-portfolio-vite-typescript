/// <reference types="vitest" />
/// <reference types="vite/client" />

import { defineConfig } from "vite";
import { configDefaults } from "vitest/config";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    css: true,
    setupFiles: "./src/test/setup.ts",
    // The `functions/` workspace is Node-side and runs its own node-environment
    // suite (`npm --prefix functions test`). Without this, its tests would be
    // picked up here by the default glob and run under jsdom.
    exclude: [...configDefaults.exclude, "functions/**"],
  },
});
