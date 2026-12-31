// The `changes` and `ci` jobs of ci.yml (#251). Their scripts run here as CI runs them, with a stub `gh`
// that applies the `--jq` filter of the script to the file list of a pull request.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ci = readFileSync(".github/workflows/ci.yml", "utf8");

/** The text of a job, up to the next job or comment at job level. */
const job = (id: string) =>
  new RegExp(`^ {2}${id}:\\n(?:(?: {4}.*)?\\n)*`, "m").exec(ci)?.[0] ?? "";

/** The `run: |` block of a step. */
const script = (step: string) =>
  (/^ +run: \|\n((?:(?: {10}.*)?\n)*)/m.exec(step)?.[1] ?? "").replace(/^ {10}/gm, "");

const temp = mkdtempSync(join(tmpdir(), "ci-changes-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

interface PrFile {
  filename: string;
  previous_filename?: string;
}

/** The `rust` output of the filter step; `files: null` is a failing `gh`. */
function rust(files: (string | PrFile)[] | null, event = "pull_request"): string {
  const step = /^ {6}- id: filter\n(?:(?: {8}.*)?\n)*/m.exec(ci)?.[0] ?? "";
  const list = join(temp, "files.json");
  writeFileSync(
    list,
    JSON.stringify((files ?? []).map((f) => (typeof f === "string" ? { filename: f } : f))),
  );
  const gh = join(temp, "gh");
  writeFileSync(
    gh,
    [
      "#!/usr/bin/env bash",
      '[ "$1 $2 $3 $4" = "api --paginate repos/GravionLabs/gantry/pulls/251/files --jq" ] || exit 2',
      files ? `exec jq -r "$5" '${list}'` : "echo 'HTTP 502' >&2; exit 1",
    ].join("\n"),
  );
  chmodSync(gh, 0o755);
  const output = join(temp, "output");
  writeFileSync(output, "");
  const run = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", script(step)], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${temp}:${process.env["PATH"]}`,
      EVENT: event,
      REPO: "GravionLabs/gantry",
      PR: "251",
      GITHUB_OUTPUT: output,
    },
  });
  expect(run.status, run.stderr).toBe(0);
  return readFileSync(output, "utf8").trim().replace("rust=", "");
}

describe("ci changes filter", () => {
  it.each([
    ".agents/config.json",
    ".agents/skills/ratchet/SKILL.md",
    "docs/STYLEGUIDE.md",
    "src/app/app.ts",
    "src/app/core/containers.ts",
    ".github/workflows/issues.yml",
  ])("skips rust for %s", (file) => {
    expect(rust([file])).toBe("false");
  });

  it.each([
    "build.rs",
    "scripts/tool.rs",
    "Cargo.toml",
    "site/Cargo.toml",
    "Cargo.lock",
    "crates/gantry-core/README.md",
    "src-tauri/tauri.conf.json",
    "src/app/core/bindings.ts",
    "rust-toolchain.toml",
    "rust-toolchain",
    ".cargo/config.toml",
    ".github/workflows/ci.yml",
  ])("runs rust for %s, also among other files", (file) => {
    expect(rust(["docs/a.md", file, "src/app/app.ts"])).toBe("true");
  });

  it("runs rust for a file renamed out of a Rust path", () => {
    expect(rust([{ filename: "docs/old.md", previous_filename: "crates/x/old.md" }])).toBe("true");
  });

  it("runs rust when the file list cannot be read or is empty", () => {
    expect(rust(null)).toBe("true");
    expect(rust([])).toBe("true");
  });

  it("runs rust when the file list reaches the limit of the API", () => {
    expect(rust(Array.from({ length: 3000 }, (_, i) => `docs/${i}.md`))).toBe("true");
  });

  it("runs rust on a push, whatever changed", () => {
    expect(rust(["docs/a.md"], "push")).toBe("true");
  });

  it("decides whether the rust job runs, and leaves frontend unfiltered", () => {
    expect(job("changes")).toContain("      rust: ${{ steps.filter.outputs.rust }}\n");
    expect(job("rust")).toContain("    needs: changes\n");
    expect(job("rust")).toContain("    if: needs.changes.outputs.rust == 'true'\n");
    expect(job("frontend")).not.toMatch(/^ {4}(if|needs):/m);
  });
});

describe("ci aggregate job", () => {
  const check = (results: string) =>
    spawnSync("bash", ["-eo", "pipefail", "-c", script(job("ci"))], {
      env: { ...process.env, RESULTS: results },
    }).status;

  it("needs every job and always runs", () => {
    expect(job("ci")).toContain("    needs: [changes, frontend, contrast, rust]\n");
    expect(job("ci")).toContain("    if: ${{ always() }}\n");
    expect(job("ci")).toContain("          RESULTS: ${{ join(needs.*.result, ' ') }}\n");
  });

  it("accepts success and skipped", () => {
    expect(check("success success success")).toBe(0);
    expect(check("success success skipped")).toBe(0);
  });

  it.each([
    "success failure success",
    "success success failure",
    "success cancelled success",
    "success success cancelled",
    "failure success skipped",
    "success success unknown",
  ])("fails for %s", (results) => {
    expect(check(results)).toBe(1);
  });
});
