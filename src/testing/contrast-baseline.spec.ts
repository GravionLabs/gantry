// The baseline of the contrast check (#269), without a browser.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

interface Finding {
  key: string;
  screen: string;
  theme: string;
}
interface Baseline {
  compareWithBaseline: (baseline: object, findings: Finding[]) => string[];
  keyOf: (check: string, selector: string) => string;
}

const { compareWithBaseline, keyOf } = (await import(
  /* @vite-ignore */ pathToFileURL(resolve("e2e/baseline.mjs")).href
)) as Baseline;

const finding = (theme: string): Finding => ({ key: "k", screen: "images", theme });
const listed = { k: { reason: "Helix draws it", found: { images: [1, 0] } } };

describe("contrast baseline", () => {
  it("passes when the findings are the listed ones", () => {
    expect(compareWithBaseline(listed, [finding("light")])).toEqual([]);
    expect(compareWithBaseline({}, [])).toEqual([]);
  });

  it("fails on a finding that is not listed, also in the other theme", () => {
    expect(compareWithBaseline({}, [finding("dark")])).toEqual([
      "new: k on images (dark): 1, listed 0",
    ]);
    expect(compareWithBaseline(listed, [finding("light"), finding("light")])).toEqual([
      "new: k on images (light): 2, listed 1",
    ]);
  });

  it("fails on a stale entry", () => {
    expect(compareWithBaseline(listed, [])).toEqual(["stale: k on images (light): 0, listed 1"]);
    expect(compareWithBaseline({ k: { reason: "r", found: {} } }, [])).toEqual(["stale: k"]);
  });

  it("fails on an entry without a reason", () => {
    const bare = { k: { reason: " ", found: { images: [1, 0] } } };
    expect(compareWithBaseline(bare, [finding("light")])).toEqual(["no reason: k"]);
  });

  it("keys a finding by the last step of its selector, without positions and numbers", () => {
    expect(keyOf("helix/faint", "body > div:nth-of-type(2) > button.hx-button:nth-child(1)")).toBe(
      "helix/faint button.hx-button",
    );
    expect(keyOf("helix/faint", "#hx-field-control-8")).toBe("helix/faint #hx-field-control-*");
    expect(keyOf("axe/x", 'main div[comp-id="240"]')).toBe('axe/x div[comp-id="*"]');
    expect(keyOf("axe/x", 'button[title="Switch endpoint"]')).toBe(
      'axe/x button[title="Switch endpoint"]',
    );
  });
});
