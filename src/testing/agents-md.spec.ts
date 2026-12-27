// Keeps the rule files for agents small (#262): every `AGENTS.md` and every reference file in its
// `docs/agents-md-refs/` has at most BUDGET characters, and that `AGENTS.md` names each reference
// file with its reading condition. `pnpm test`, and so CI of a pull request, fails otherwise.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const BUDGET = 8000;
const REFS = "docs/agents-md-refs";

/** The Markdown files below `dir`, without dot, dependency and build folders. */
function markdown(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return /^(\..*|node_modules|target|dist)$/.test(entry.name) ? [] : markdown(path);
    }
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

/** One message per broken limit, each saying what to do. */
function problems(root: string): string[] {
  const files = markdown(root).map((f) => relative(root, f).split(sep).join("/"));
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  // Characters are code points, as `wc -m` counts them.
  const size = (file: string, fix: string) => {
    const characters = [...read(file)].length;
    return characters > BUDGET
      ? [`${file} has ${characters} characters, the limit is ${BUDGET}: ${fix}`]
      : [];
  };
  return files
    .filter((f) => /(^|\/)AGENTS\.md$/.test(f))
    .flatMap((agents) => {
      const dir = agents.slice(0, -"AGENTS.md".length);
      const lines = read(agents).split("\n");
      const found = size(agents, `move what only some tasks need to ${dir}${REFS}/<topic>.md`);
      for (const ref of files.filter((f) => f.startsWith(`${dir}${REFS}/`))) {
        found.push(...size(ref, "split it by topic or remove what the code already says"));
        const name = ref.slice(dir.length);
        if (!lines.some((l) => l.includes(name) && /\bbefore\b.+\bread\b/i.test(l))) {
          found.push(
            `${agents} does not name ${ref}: add "Before changing <topic>, read ${name}" to it, or delete the file`,
          );
        }
      }
      return found;
    });
}

const temp = mkdtempSync(join(tmpdir(), "agents-md-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

/** A repository with these files. */
function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(temp, "repo-"));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}

const named = "Before changing x, read `docs/agents-md-refs/x.md`.\n";

describe("AGENTS.md check", () => {
  it("passes for this repository", () => {
    expect(existsSync("AGENTS.md")).toBe(true);
    expect(problems(process.cwd())).toEqual([]);
  });

  it("accepts files of exactly the limit and skips dependency folders", () => {
    const root = repo({
      "AGENTS.md": named + "a".repeat(BUDGET - named.length),
      "docs/agents-md-refs/x.md": "é".repeat(BUDGET),
      "node_modules/p/AGENTS.md": "a".repeat(BUDGET + 1),
    });
    expect(problems(root)).toEqual([]);
  });

  it("fails for a file over the limit: AGENTS.md, a nested one and a reference file", () => {
    const long = "a".repeat(BUDGET + 1);
    const root = repo({
      "AGENTS.md": named + long,
      "sub/AGENTS.md": long,
      "docs/agents-md-refs/x.md": long,
    });
    expect(problems(root).sort()).toEqual([
      `AGENTS.md has ${named.length + BUDGET + 1} characters, the limit is 8000: move what only some tasks need to docs/agents-md-refs/<topic>.md`,
      "docs/agents-md-refs/x.md has 8001 characters, the limit is 8000: split it by topic or remove what the code already says",
      "sub/AGENTS.md has 8001 characters, the limit is 8000: move what only some tasks need to sub/docs/agents-md-refs/<topic>.md",
    ]);
  });

  it("fails for a reference file that AGENTS.md does not name with a condition", () => {
    const root = repo({
      "AGENTS.md": "See docs/agents-md-refs/bare.md.\n",
      "docs/agents-md-refs/bare.md": "",
      "docs/agents-md-refs/gone.md": "",
    });
    expect(problems(root).sort()).toEqual(
      ["bare", "gone"].map(
        (topic) =>
          `AGENTS.md does not name docs/agents-md-refs/${topic}.md: add "Before changing <topic>, read docs/agents-md-refs/${topic}.md" to it, or delete the file`,
      ),
    );
  });
});
