// The pictures of the README and the site (#247): `pnpm screenshots [name...] [--out <dir>]` writes
// `<name>-<theme>.png` for the light and the dark theme (default folder `site/public/screenshots`).
// The app runs in headless Chromium with the demo backend instead of Tauri, a fixed clock, no
// animation and a fixed window, so two runs give the same images.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { THEMES, withDemoApp } from "./screenshots/browser.mjs";
import { capture } from "./screenshots/capture.mjs";
import { TIME, VIEWPORT, VIEWS } from "./screenshots/views.mjs";

async function main() {
  const { values, positionals: wanted } = parseArgs({
    options: { out: { type: "string", default: "site/public/screenshots" } },
    allowPositionals: true,
  });
  const unknown = wanted.filter((name) => !VIEWS.some((v) => v.name === name));
  if (unknown.length) {
    console.error(`unknown view: ${unknown.join(", ")} (${VIEWS.map((v) => v.name).join(", ")})`);
    return 2;
  }
  const views = wanted.length ? VIEWS.filter((v) => wanted.includes(v.name)) : VIEWS;
  const out = resolve(values.out);
  mkdirSync(out, { recursive: true });
  const failures = [];
  await withDemoApp(async (open) => {
    for (const view of views) {
      for (const theme of THEMES) {
        const page = await open(theme, VIEWPORT, Date.parse(TIME));
        try {
          console.log(await capture(page, view, theme, out));
        } catch (error) {
          const reason = error.message.split("\n").slice(0, 3).join(" ");
          failures.push(`${view.name} (${theme}): ${reason}`);
        } finally {
          await page.context().close();
        }
      }
    }
  });
  if (failures.length) {
    console.error(`\n${failures.length} failed:\n- ${failures.join("\n- ")}`);
    return 1;
  }
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error.message);
    process.exit(1);
  },
);
