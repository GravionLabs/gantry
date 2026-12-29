// Without it vitest would take the app's config of the repository root, whose setup the site does not
// install.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["tests/**/*.test.ts"] },
});
