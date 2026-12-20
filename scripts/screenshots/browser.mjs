// Headless Chromium and the demo server of the screenshots (#247).
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

export const THEMES = ["light", "dark"];

/** A port of its own: `tauri dev` and `pnpm start:demo` use 1420 (`angular.json`). */
const PORT = 1425;
const URL_OF_APP = `http://localhost:${PORT}/`;

/**
 * Raster every frame as a whole, on one thread and without the GPU: else single anti-aliased pixels
 * differ from run to run.
 */
const RASTER_ARGS = [
  "--disable-gpu",
  "--disable-partial-raster",
  "--disable-skia-runtime-opts",
  "--num-raster-threads=1",
  "--force-color-profile=srgb",
];

async function reachable() {
  try {
    return (await fetch(URL_OF_APP)).ok;
  } catch {
    return false;
  }
}

/** Installs Chromium when this Playwright version has none. */
async function ensureBrowser() {
  if (existsSync(chromium.executablePath())) return;
  console.error("Installing Chromium for Playwright…");
  await new Promise((done, fail) => {
    const child = spawn("pnpm", ["exec", "playwright", "install", "chromium"], {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    child.on("exit", (code) =>
      code === 0 ? done() : fail(new Error(`playwright install: ${code}`)),
    );
  });
}

/** Ends `pnpm` and the `ng` it started (the process group; `taskkill` on Windows). */
function killTree(child) {
  if (!child.pid || child.exitCode !== null) return;
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  else process.kill(-child.pid, "SIGTERM");
}

/**
 * Starts the demo build; resolves with a stop function. A server already on the port is refused: it
 * may serve another checkout.
 */
async function startServer() {
  if (await reachable()) throw new Error(`port ${PORT} is in use, stop what serves ${URL_OF_APP}`);
  const child = spawn(
    "pnpm",
    ["exec", "ng", "serve", "--configuration", "demo", "--port", String(PORT), "--no-live-reload"],
    {
      stdio: ["ignore", "ignore", "inherit"],
      detached: process.platform !== "win32",
      shell: process.platform === "win32",
    },
  );
  const stop = () => killTree(child);
  process.once("SIGINT", () => (stop(), process.exit(130)));
  for (let i = 0; i < 600; i++) {
    if (await reachable()) return stop;
    if (child.exitCode !== null) throw new Error("ng serve exited");
    await new Promise((r) => setTimeout(r, 200));
  }
  stop();
  throw new Error(`ng serve did not answer on ${URL_OF_APP}`);
}

/**
 * Runs `fn(open)` with the server and the browser. `open(theme, viewport, time)` returns a page with
 * the app in that theme (`prefers-color-scheme`), a fixed `Date.now()` (timers stay real) and no
 * animation; close its context when done.
 */
export async function withDemoApp(fn) {
  await ensureBrowser();
  const stop = await startServer();
  let browser;
  try {
    browser = await chromium.launch({ args: RASTER_ARGS });
    return await fn(async (theme, viewport, time) => {
      const context = await browser.newContext({
        colorScheme: theme,
        viewport,
        deviceScaleFactor: 1,
        locale: "en-US",
        timezoneId: "UTC",
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15_000);
      await page.clock.setFixedTime(time);
      page.on("pageerror", (error) => console.error(`page error: ${error.message}`));
      // A server that was just started may drop the first connection while it optimizes.
      for (let attempt = 1; ; attempt++) {
        try {
          await page.goto(URL_OF_APP);
          return page;
        } catch (error) {
          if (attempt >= 5) throw error;
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    });
  } finally {
    await browser?.close();
    stop();
  }
}
