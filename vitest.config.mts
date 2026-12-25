import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.spec.ts", "site/tests/**/*.test.ts"],
    environment: "node",
    // Node 25+ defines a `localStorage` global that is undefined without `--localstorage-file`, and a
    // happy-dom spec does not replace an existing global. Without Node's one, happy-dom provides it.
    execArgv: ["--no-experimental-webstorage"],
    setupFiles: ["./vitest.setup.ts"],
  },
});
