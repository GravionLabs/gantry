// The findings of the contrast check that stay, each with a reason (`contrast-baseline.json`). An
// entry counts per screen how often it is found in the light and the dark theme: more fails, and so
// does less, so a fixed finding leaves the file.

/** The last step of a selector without positions and generated numbers, so it survives page changes. */
export function keyOf(check, selector) {
  const step = selector.split(/\s*>\s*|\s+(?![^([]*[)\]])/).at(-1);
  return `${check} ${step.replace(/:nth-(child|of-type)\(\d+\)/g, "").replace(/(?<=-|=")\d+/g, "*")}`;
}

/** Counts findings `{ key, screen, theme }` into `{ key: { screen: [light, dark] } }`. */
export function countFindings(findings) {
  const counts = {};
  for (const { key, screen, theme } of findings) {
    const screens = (counts[key] ??= {});
    (screens[screen] ??= [0, 0])[theme === "light" ? 0 : 1]++;
  }
  return counts;
}

/** What differs between the baseline and the findings, one line each; empty when they agree. */
export function compareWithBaseline(baseline, findings) {
  const counts = countFindings(findings);
  const problems = [];
  for (const [key, entry] of Object.entries(baseline)) {
    if (!entry.reason?.trim()) problems.push(`no reason: ${key}`);
  }
  for (const key of new Set([...Object.keys(baseline), ...Object.keys(counts)])) {
    const listed = baseline[key]?.found ?? {};
    const found = counts[key] ?? {};
    if (baseline[key] && Object.keys(listed).length === 0) problems.push(`stale: ${key}`);
    for (const screen of new Set([...Object.keys(listed), ...Object.keys(found)])) {
      for (const [index, theme] of ["light", "dark"].entries()) {
        const expected = listed[screen]?.[index] ?? 0;
        const actual = found[screen]?.[index] ?? 0;
        if (actual === expected) continue;
        const kind = actual > expected ? "new" : "stale";
        problems.push(`${kind}: ${key} on ${screen} (${theme}): ${actual}, listed ${expected}`);
      }
    }
  }
  return problems;
}
