// The pages stay in `site/`, outside `src/content/docs`: a `glob` loader reads them in place.
import { docsSchema } from "@astrojs/starlight/schema";
import { helixSchema } from "@gravionlabs/helix-starlight/schema";
import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { PAGES } from "./lib/remark.ts";

export const collections = {
  docs: defineCollection({
    loader: glob({
      base: ".",
      pattern: PAGES,
      generateId: ({ entry }) => entry.replace(/\.mdx?$/, ""),
    }),
    schema: docsSchema({ extend: helixSchema }),
  }),
};
