import { defineConfig } from "vitest/config";

// The item view's Foundry-free code (the activity card, the behaviour model), on midi's test stand-ins
export default defineConfig({
  test: { include: ["tests/**/*.test.ts"], environment: "node", setupFiles: ["../midi-qol-next/test/setup.ts", "tests/setup.ts"] },
});
