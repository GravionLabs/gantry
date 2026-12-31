// `pnpm test:contrast` (#269). The test starts the demo app and the browser itself (`withDemoApp`).
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // One test walks all screens in both themes.
  timeout: 10 * 60_000,
  workers: 1,
  reporter: "list",
});
