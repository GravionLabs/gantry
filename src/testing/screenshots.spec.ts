// `pnpm screenshots` (#247), without a browser: the views, the pictures and the failures.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

import { DEMO_NOW } from "../demo/data";

const root = resolve(__dirname, "../..");
const load = <T>(path: string) =>
  import(/* @vite-ignore */ pathToFileURL(resolve(root, path)).href) as Promise<T>;

interface View {
  name: string;
  run: (page: unknown) => Promise<void>;
}
type Capture = (
  page: unknown,
  view: View,
  theme: string,
  out: string,
  shots: string,
) => Promise<string>;

const temp = mkdtempSync(join(tmpdir(), "screenshots-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

/** A page that writes its screenshots to disk and has recorded `missing` commands. */
function fakePage(missing: string[] = []) {
  return {
    mouse: { move: async () => {} },
    waitForTimeout: async () => {},
    evaluate: async (fn: () => unknown) => (String(fn).includes("__demoFailures") ? missing : null),
    screenshot: async ({ path }: { path: string }) => writeFileSync(path, "png"),
  };
}

const view = (run: View["run"] = async () => {}): View => ({ name: "images", run });
const shoot = async (page: unknown, of: View) => {
  const { capture } = await load<{ capture: Capture }>("scripts/screenshots/capture.mjs");
  return capture(page, of, "dark", temp, join(temp, "shots"));
};
const failedShot = join(temp, "shots", "failed-images-dark.png");

describe("pnpm screenshots", () => {
  it("shoots the four views in light and dark, committed for the site", async () => {
    const { VIEWS } = await load<{ VIEWS: View[] }>("scripts/screenshots/views.mjs");
    expect(VIEWS.map((v) => v.name)).toEqual([
      "containers",
      "compose-stack",
      "images",
      "remote-hosts",
    ]);
    const files = VIEWS.flatMap((v) => [`${v.name}-light.png`, `${v.name}-dark.png`]);
    expect(files.filter((f) => !existsSync(join(root, "site/public/screenshots", f)))).toEqual([]);
  });

  it("fixes the clock to the instant of the demo data", async () => {
    const { TIME } = await load<{ TIME: string }>("scripts/screenshots/views.mjs");
    expect(Date.parse(TIME)).toBe(DEMO_NOW * 1000);
  });

  it("is the pnpm script", () => {
    const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
    expect(pkg.scripts.screenshots).toBe("node scripts/screenshots.mjs");
  });

  it("fails an unknown view name before it starts a browser", () => {
    const run = spawnSync("node", ["scripts/screenshots.mjs", "nope", "--out", temp], {
      cwd: root,
      encoding: "utf8",
    });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("unknown view: nope");
  });

  it("writes <name>-<theme>.png", async () => {
    const file = await shoot(fakePage(), view());
    expect(file).toBe(join(temp, "images-dark.png"));
    expect(existsSync(file)).toBe(true);
  });

  it("names a command the demo backend does not answer and keeps the picture", async () => {
    rmSync(failedShot, { force: true });
    const page = fakePage(["images_history", "images_history"]);
    await expect(shoot(page, view())).rejects.toThrow(/^no demo answer for images_history$/);
    expect(existsSync(failedShot)).toBe(true);
  });

  it("names the command also when a step times out on it", async () => {
    const timesOut = view(() => Promise.reject(new Error("Timeout exceeded")));
    await expect(shoot(fakePage(["images_history"]), timesOut)).rejects.toThrow(
      "no demo answer for images_history: Timeout exceeded",
    );
  });

  it("keeps a picture of a view whose step fails", async () => {
    rmSync(failedShot, { force: true });
    const broken = view(() => Promise.reject(new Error("no such button")));
    await expect(shoot(fakePage(), broken)).rejects.toThrow("no such button");
    expect(existsSync(failedShot)).toBe(true);
  });
});
