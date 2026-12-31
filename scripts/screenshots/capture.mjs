// One picture (#247): runs the steps of a view on a page and saves it. A command the demo backend
// does not answer fails the view with its name; a failed view leaves a picture in `shots`.
import { mkdirSync } from "node:fs";
import { join } from "node:path";

/** Runs the steps of a view and waits until it is painted; rejects when the demo backend lacks an answer. */
export async function settle(page, view) {
  await view.run(page);
  // The pointer rests in a corner, so no row or button shows its hover state or a tooltip.
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  // Let the signals, the grid and the first paint settle.
  await page.waitForTimeout(500);
  const missing = await page.evaluate(() => window.__demoFailures ?? []);
  if (missing.length) {
    throw new Error(`no demo answer for ${[...new Set(missing)].join(", ")}`);
  }
}

/** Resolves with the file; rejects when a step fails or the demo backend lacks an answer. */
export async function capture(page, view, theme, out, shots = "tmp/shots") {
  try {
    await settle(page, view);
    const file = join(out, `${view.name}-${theme}.png`);
    await page.screenshot({ path: file, animations: "disabled", caret: "hide" });
    return file;
  } catch (error) {
    mkdirSync(shots, { recursive: true });
    await page
      .screenshot({ path: join(shots, `failed-${view.name}-${theme}.png`) })
      .catch(() => {});
    // A step that waits for something a missing answer never shows: name the command, too.
    const missing = await page.evaluate(() => window.__demoFailures ?? []).catch(() => []);
    if (missing.length && !error.message.startsWith("no demo answer")) {
      throw new Error(`no demo answer for ${[...new Set(missing)].join(", ")}: ${error.message}`, {
        cause: error,
      });
    }
    throw error;
  }
}
