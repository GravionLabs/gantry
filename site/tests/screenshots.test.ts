// A missing picture would show as a broken image in the README or on the site (#247).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "../..");
const pages = [
  "README.md",
  ...readdirSync(join(root, "site"), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(md|mdx|astro|html)$/.test(f))
    // Also the folder `.astro` of a build itself, which ends like a page.
    .filter((f) => !/(^|[\\/])(node_modules|dist|\.astro)([\\/]|$)/.test(f))
    .map((f) => `site/${f}`),
];

/** The file names of every screenshot a page names, as a path or as the `src`/`light` of a component. */
function pictures(page: string): string[] {
  const text = readFileSync(join(root, page), "utf8");
  return [...text.matchAll(/[\w./-]*\w-(?:light|dark)\.png/g)].map((m) => m[0].split("/").at(-1)!);
}

describe("screenshots of the pages", () => {
  it("the README shows a screenshot in both themes", () => {
    const names = pictures("README.md");
    expect(names.some((n) => n.endsWith("-light.png"))).toBe(true);
    expect(names.some((n) => n.endsWith("-dark.png"))).toBe(true);
  });

  it.each(pages)("%s names only pictures that `pnpm screenshots` wrote", (page) => {
    const missing = pictures(page).filter(
      (f) => !existsSync(join(root, "site/public/screenshots", f)),
    );
    expect(missing).toEqual([]);
  });
});
