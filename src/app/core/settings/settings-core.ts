import {
  HX_COLOR_MODES,
  HX_DENSITIES,
  type HxColorMode,
  type HxDensity,
} from "@gravionlabs/helix-ui";

/** The theme choices of the Appearance page: the color modes of helix. */
export const THEMES = HX_COLOR_MODES;
export type Theme = HxColorMode;

/** The densities of the Appearance page. */
export const DENSITIES = HX_DENSITIES;
export type Density = HxDensity;

/** The range of the UI font size in px; helix applies it from 10 to 24. */
export const UI_FONT_SIZE_MIN = 10;
export const UI_FONT_SIZE_MAX = 24;

/** The refresh intervals of the lists in seconds; 0 is off (events and the Refresh button only). */
export const REFRESH_INTERVALS = [0, 2, 5, 10, 30] as const;
export type RefreshInterval = (typeof REFRESH_INTERVALS)[number];

/** The application settings as the views see them. The pages of #113 to #116 add their values here. */
export interface AppSettings {
  /** What the shared Appearance page of helix shows; an empty `uiFontFamily` is the font of the app. */
  readonly appearance: {
    readonly theme: Theme;
    readonly density: Density;
    readonly uiFontFamily: string;
    readonly uiFontSize: number;
  };
  readonly updates: { readonly autoCheck: boolean };
  /** What the containers view starts with; its toggles change the current view only. */
  readonly containers: { readonly showStats: boolean; readonly groupByStack: boolean };
  /** How Gantry talks to the engine; `refreshSeconds` is shared by all lists. */
  readonly engine: { readonly refreshSeconds: RefreshInterval };
}

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: { theme: "system", density: "comfortable", uiFontFamily: "", uiFontSize: 13 },
  updates: { autoCheck: true },
  containers: { showStats: false, groupByStack: false },
  engine: { refreshSeconds: 0 },
};

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function integerIn(value: unknown, min: number, max: number, fallback: number): number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max
    ? (value as number)
    : fallback;
}

function oneOf<T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * Turns whatever `settings.json` held into valid settings: every unknown or invalid value falls
 * back to its default, so a hand-edited or newer file never breaks the app.
 */
export function sanitizeSettings(raw: unknown): AppSettings {
  const appearance = record(record(raw)["appearance"]);
  const updates = record(record(raw)["updates"]);
  const containers = record(record(raw)["containers"]);
  const engine = record(record(raw)["engine"]);
  return {
    appearance: {
      theme: oneOf(appearance["theme"], THEMES, DEFAULT_SETTINGS.appearance.theme),
      density: oneOf(appearance["density"], DENSITIES, DEFAULT_SETTINGS.appearance.density),
      uiFontFamily: text(appearance["uiFontFamily"], DEFAULT_SETTINGS.appearance.uiFontFamily),
      uiFontSize: integerIn(
        appearance["uiFontSize"],
        UI_FONT_SIZE_MIN,
        UI_FONT_SIZE_MAX,
        DEFAULT_SETTINGS.appearance.uiFontSize,
      ),
    },
    updates: {
      autoCheck: flag(updates["autoCheck"], DEFAULT_SETTINGS.updates.autoCheck),
    },
    containers: {
      showStats: flag(containers["showStats"], DEFAULT_SETTINGS.containers.showStats),
      groupByStack: flag(containers["groupByStack"], DEFAULT_SETTINGS.containers.groupByStack),
    },
    engine: {
      refreshSeconds: oneOf(
        engine["refreshSeconds"],
        REFRESH_INTERVALS,
        DEFAULT_SETTINGS.engine.refreshSeconds,
      ),
    },
  };
}
