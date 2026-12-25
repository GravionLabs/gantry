/** The pages of the site, relative to `site/`. */
export const PAGES = ["index.md", "getting-started.md", "features.mdx"];

/** The parts of the Markdown tree (mdast) that the plugin reads and changes. */
export interface MarkdownNode {
  type: string;
  url?: string;
  children?: MarkdownNode[];
}

/** The parts of the file (vfile) that the plugin reads and changes. */
export interface MarkdownFile {
  path?: string;
  data?: { astro?: { frontmatter?: Record<string, unknown> } };
}

/** A link from the site root (`/features`) gets the `base`; every other link stays as it is. */
export function withBase(link: string, base: string): string {
  const prefix = base.replace(/\/$/, "");
  if (!link.startsWith("/") || link.startsWith("//") || link.startsWith(`${prefix}/`)) return link;
  return `${prefix}${link}`;
}

/**
 * The remark plugin: pages write `/features`, the built site needs `/<repository>/features`.
 *
 * It also prepares what starlight-links-validator reads from the front matter (the page itself is made
 * from the data of the content collection, which this does not change): `slug`, because it takes the
 * address of a page from its place below `src/content/docs` and these pages are elsewhere, and the
 * links of the home page. It checks the links of the hero only, so the ones of the feature cards are
 * listed with them.
 */
export function remarkGantry({ root, base }: { root: string; base: string }) {
  const walk = (node: MarkdownNode) => {
    if ((node.type === "link" || node.type === "definition") && node.url) {
      node.url = withBase(node.url, base);
    }
    node.children?.forEach(walk);
  };
  return (tree: MarkdownNode, file: MarkdownFile) => {
    const entry = file.path?.replaceAll("\\", "/").slice(root.length);
    if (!entry || !PAGES.includes(entry)) return;
    walk(tree);
    const frontmatter = file.data?.astro?.frontmatter;
    if (!frontmatter) return;
    const id = entry.replace(/\.mdx?$/, "");
    frontmatter["slug"] = id === "index" ? "/" : id;
    const hero = frontmatter["hero"] as { actions?: { link: string }[] } | undefined;
    if (!hero?.actions) return;
    const features = (frontmatter["features"] ?? []) as { link?: string }[];
    const links = [...hero.actions, ...features].flatMap(({ link }) => (link ? [link] : []));
    frontmatter["hero"] = { ...hero, actions: links.map((l) => ({ link: withBase(l, base) })) };
  };
}
