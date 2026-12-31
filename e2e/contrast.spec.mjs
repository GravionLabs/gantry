// axe-core (text contrast and the other WCAG A and AA rules) and the check of Helix (borders and
// backgrounds of controls, WCAG 2.2 1.4.11) over the demo app, light and dark (#269).
import { readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import { measureControlContrast } from "@gravionlabs/helix-lint/contrast";
import { expect, test } from "@playwright/test";

import { THEMES, withDemoApp } from "../scripts/screenshots/browser.mjs";
import { settle } from "../scripts/screenshots/capture.mjs";
import { TIME, VIEWPORT } from "../scripts/screenshots/views.mjs";
import { compareWithBaseline, countFindings, keyOf } from "./baseline.mjs";
import { SCREENS } from "./screens.mjs";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const NO_MOTION =
  "*, *::before, *::after { transition: none !important; animation: none !important }";

async function scan(page) {
  const axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const { failed, notMeasured } = await page.evaluate(measureControlContrast);
  return [
    ...axe.violations.flatMap((violation) =>
      violation.nodes.map((node) => ({
        check: `axe/${violation.id}`,
        selector: node.target.flat().join(" "),
        detail: node.failureSummary,
      })),
    ),
    ...failed.map((f) => ({
      check: "helix/faint",
      selector: f.selector,
      detail: `${f.ratio}:1, ${f.color} on ${f.surface}`,
    })),
    ...notMeasured.map((f) => ({
      check: "helix/not-measured",
      selector: f.selector,
      detail: f.reason,
    })),
  ];
}

test("the controls and texts of the demo app are seen in both themes", async () => {
  const findings = [];
  await withDemoApp(async (open) => {
    for (const screen of SCREENS) {
      for (const theme of THEMES) {
        await test.step(`${screen.name} (${theme})`, async () => {
          const page = await open(theme, VIEWPORT, Date.parse(TIME));
          try {
            await page.addStyleTag({ content: NO_MOTION });
            await settle(page, screen);
            for (const finding of await scan(page)) {
              const key = keyOf(finding.check, finding.selector);
              findings.push({ ...finding, key, screen: screen.name, theme });
            }
          } finally {
            await page.context().close();
          }
        });
      }
    }
  });

  const baseline = JSON.parse(readFileSync(new URL("contrast-baseline.json", import.meta.url)));
  const problems = compareWithBaseline(baseline, findings);
  if (problems.length) {
    const details = findings.map(
      (f) => `${f.screen} (${f.theme}) ${f.check} ${f.selector}: ${f.detail}`,
    );
    console.log(details.join("\n"));
    console.log(JSON.stringify(countFindings(findings)));
  }
  expect(problems).toEqual([]);
});
