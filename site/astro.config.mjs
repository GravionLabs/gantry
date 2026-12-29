// The public site (#248): Astro Starlight with the Helix theme, reading the pages of `site/` in place.
// `docs/` is not published.
import { fileURLToPath } from "node:url";
import { unified } from "@astrojs/markdown-remark";
import starlight from "@astrojs/starlight";
import helixStarlight from "@gravionlabs/helix-starlight";
import { defineConfig } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";
import { remarkGantry } from "./src/lib/remark.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
// `/<repository>/` on GitHub Pages; the workflow sets SITE_BASE.
const base = process.env["SITE_BASE"] ?? "/";
const prefix = base.replace(/\/$/, "");
const REPO_URL = "https://github.com/GravionLabs/gantry";

export default defineConfig({
  // The host of GitHub Pages; the path is `base`. With it Starlight writes the sitemap.
  site: "https://gravionlabs.github.io",
  base,
  // `features.mdx` is built as `features.html` and published as `/features`.
  build: { format: "preserve" },
  trailingSlash: "never",
  // Astro 7 needs the unified processor for remark plugins.
  markdown: { processor: unified({ remarkPlugins: [[remarkGantry, { root, base }]] }) },
  integrations: [
    starlight({
      title: "Gantry",
      description:
        "A native desktop client for Docker engines: containers, Compose stacks, images, volumes and networks, local or over SSH.",
      favicon: "/logo.svg",
      social: [{ icon: "github", label: "GitHub", href: REPO_URL }],
      editLink: { baseUrl: `${REPO_URL}/edit/main/site/` },
      sidebar: [
        { label: "Getting started", slug: "getting-started" },
        { label: "Features", slug: "features" },
      ],
      markdown: { processedDirs: ["."] },
      components: { Hero: "./src/components/Hero.astro" },
      plugins: [
        helixStarlight({
          // The amber of the app (`--gantry-accent`); a darker step on light ground.
          brand: { light: "#8a6100", dark: "#f2a900" },
          logo: "./public/logo.svg",
          nav: [
            { text: "Getting started", link: "/getting-started" },
            { text: "Features", link: "/features" },
            { text: "Download", link: `${REPO_URL}/releases/latest` },
            { text: "GitHub", link: REPO_URL },
          ],
        }),
        // A link that leads nowhere fails the build. The home link is not checked: the check knows
        // the page by its id only.
        starlightLinksValidator({ exclude: ({ link }) => link === `${prefix}/` }),
      ],
    }),
  ],
});
