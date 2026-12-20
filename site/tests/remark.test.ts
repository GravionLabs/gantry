// The site is served below `/gantry/`: a link without the base leads nowhere (#248).
import { describe, expect, it } from "vitest";
import { remarkGantry, withBase, type MarkdownNode } from "../src/lib/remark";

const root = "/repo/site/";

function run(entry: string, frontmatter: Record<string, unknown>, url = "/features") {
  const tree: MarkdownNode = {
    type: "root",
    children: [{ type: "paragraph", children: [{ type: "link", url }] }],
  };
  remarkGantry({ root, base: "/gantry/" })(tree, {
    path: `${root}${entry}`,
    data: { astro: { frontmatter } },
  });
  return { link: tree.children![0]!.children![0]!.url, frontmatter };
}

describe("withBase", () => {
  it("adds the base to a link from the site root only", () => {
    expect(withBase("/features", "/gantry/")).toBe("/gantry/features");
    expect(withBase("/", "/gantry/")).toBe("/gantry/");
    expect(withBase("/gantry/features", "/gantry/")).toBe("/gantry/features");
    expect(withBase("https://example.org/x", "/gantry/")).toBe("https://example.org/x");
    expect(withBase("//example.org/x", "/gantry/")).toBe("//example.org/x");
    expect(withBase("#containers", "/gantry/")).toBe("#containers");
    expect(withBase("/features", "/")).toBe("/features");
  });
});

describe("the remark plugin", () => {
  it("adds the base to the links of a page and names its address for the link check", () => {
    const page = run("getting-started.md", {});
    expect(page.link).toBe("/gantry/features");
    expect(page.frontmatter["slug"]).toBe("getting-started");
  });

  it("lists the links of the hero and of the feature cards for the link check", () => {
    const home = run("index.md", {
      hero: { actions: [{ link: "/getting-started" }] },
      features: [{ link: "/features#containers" }, { title: "no link" }],
    });
    expect(home.frontmatter["slug"]).toBe("/");
    expect(home.frontmatter["hero"]).toEqual({
      actions: [{ link: "/gantry/getting-started" }, { link: "/gantry/features#containers" }],
    });
  });

  it("leaves a file that is no page of the site alone", () => {
    const other = run("node_modules/pkg/README.md", {});
    expect(other.link).toBe("/features");
    expect(other.frontmatter).toEqual({});
  });
});
