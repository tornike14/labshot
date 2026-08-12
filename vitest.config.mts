import { defineConfig } from "vitest/config";

export default defineConfig({
  // The @/ alias comes from tsconfig rather than being restated here, so the
  // tests resolve imports the same way the app does.
  resolve: { tsconfigPaths: true },
  test: {
    // The tests worth having are over pure functions, which want no DOM at
    // all. The two hook files opt in with their own @vitest-environment line.
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
