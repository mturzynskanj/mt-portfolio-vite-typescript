import { defineConfig } from "vitest/config";

// The root runner is globally jsdom (see ../vite.config.ts). Everything here is
// Node-side, so this workspace runs its own node-environment suite.
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
