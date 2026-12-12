import { readFileSync } from "node:fs";
import { helixAllow } from "@gravionlabs/helix-lint/stylelint";

/**
 * Stylelint runs the helix-lint preset over the stylesheets, `src/styles.scss` included, and the inline `styles` of
 * the components (#159, #195): no literal colors, font sizes only from the type scale, no unknown custom property.
 * Exceptions go in `scripts/lint/helix-allow.json`, each with a reason.
 */
const allow = JSON.parse(
  readFileSync(new URL("./scripts/lint/helix-allow.json", import.meta.url), "utf8"),
);

/**
 * The stylesheets that declare the custom properties a style may read: the Helix tokens and the Gantry tokens, in the
 * order of `angular.json`. A `var(--h-nope)` without a fallback that none of them declares is reported.
 */
const TOKEN_FILES = [
  "node_modules/@gravionlabs/helix-ui/styles.css",
  "node_modules/@gravionlabs/helix-ui/tokens.css",
  "node_modules/@gravionlabs/helix-app/styles.css",
  "node_modules/@gravionlabs/helix-app/frame.css",
  "src/tokens.css",
];

export default {
  extends: ["@gravionlabs/helix-lint/stylelint"],
  referenceFiles: [{ files: TOKEN_FILES }],
  // Next to the preset: component CSS styles no native control (the Helix directive owns its
  // look), and the `font` shorthand must not carry a px or rem size (the preset checks only
  // `font-size`).
  rules: {
    // The preset's list plus the other color functions, so no literal color passes as hwb() or oklch().
    "function-disallowed-list": [
      "rgb",
      "rgba",
      "hsl",
      "hsla",
      "hwb",
      "lab",
      "lch",
      "oklab",
      "oklch",
    ],
    // A typo in a token name (`var(--h-spcae-2)`) would silently drop the declaration.
    "no-unknown-custom-properties": true,
    // A type selector only (not `.button`, `#input`, `hx-select` or an attribute value), and no
    // `.btn*` class, also as part of a compound selector (`a.btn-x`, `.x.btn`).
    "selector-disallowed-list": [
      /(^|[\s>+~(,])(button|input|select|textarea|progress)(?![\w-])|\.btn(?![a-z0-9])[\w-]*/i,
    ],
    "declaration-property-value-disallowed-list": { font: [/\d(px|rem)\b/i] },
  },
  ignoreFiles: [
    "dist/**",
    "node_modules/**",
    ".angular/**",
    "src-tauri/**",
    "crates/**",
    "target/**",
    "**/*.spec.ts",
  ],
  overrides: [
    { files: ["src/**/*.scss"], customSyntax: "postcss-scss" },
    // Some components keep their styles inline in the `.ts` files.
    { files: ["src/**/*.ts"], customSyntax: "postcss-angular" },
    ...allow.stylelint.map((entry) => helixAllow(entry)),
  ],
};
