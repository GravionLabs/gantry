// @vitest-environment happy-dom
import { TestBed } from "@angular/core/testing";
import { BrowserTestingModule, platformBrowserTesting } from "@angular/platform-browser/testing";
import {
  HX_SETTINGS_GROUP_APPEARANCE,
  HX_SETTINGS_GROUP_GENERAL,
  HX_SETTINGS_PAGE_APPEARANCE,
  HxSettingsRegistry,
} from "@gravionlabs/helix-desktop";
import { HxTheme, provideHxTheme } from "@gravionlabs/helix-ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { provideGantrySettings } from "../../settings/gantry-settings";
import { GantryAppearanceStore } from "./appearance-store";
import { DEFAULT_SETTINGS } from "./settings-core";
import { SETTINGS_BACKEND, SettingsService, type SettingsBackend } from "./settings.service";

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

const STORAGE_KEY = "gantry-theme-probe";

/** The real `provideHxTheme`/`provideHxSettings` over a fake `settings.json`. */
async function setup(stored: unknown) {
  const save = vi.fn<SettingsBackend["save"]>(async () => {});
  TestBed.configureTestingModule({
    providers: [
      { provide: SETTINGS_BACKEND, useValue: { load: async () => stored, save } },
      // A key, so a write by HxTheme would show; the app itself passes null.
      provideHxTheme({ storageKey: STORAGE_KEY, primary: "amber" }),
      provideGantrySettings(),
    ],
  });
  await TestBed.inject(SettingsService).load();
  TestBed.tick();
  return {
    save,
    store: TestBed.inject(GantryAppearanceStore),
    theme: TestBed.inject(HxTheme),
    registry: TestBed.inject(HxSettingsRegistry),
  };
}

describe("GantryAppearanceStore", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    TestBed.resetTestingModule();
    document.documentElement.removeAttribute("style");
  });

  it("reflects the loaded settings.json in every getter", async () => {
    const { store } = await setup({
      appearance: { theme: "dark", density: "compact", uiFontFamily: "Inter", uiFontSize: 15 },
    });
    expect(store.mode()).toBe("dark");
    expect(store.density()).toBe("compact");
    expect(store.uiFontFamily()).toBe("Inter");
    expect(store.uiFontSize()).toBe(15);
  });

  it("shows the defaults for an old file with only a theme", async () => {
    const { store } = await setup({ appearance: { theme: "light" } });
    expect(store.mode()).toBe("light");
    expect(store.density()).toBe("comfortable");
    expect(store.uiFontFamily()).toBe("");
    expect(store.uiFontSize()).toBe(13);
  });

  it.each([
    ["setMode", "dark", { theme: "dark" }],
    ["setDensity", "compact", { density: "compact" }],
    ["setUiFontFamily", "Inter", { uiFontFamily: "Inter" }],
    ["setUiFontSize", 16, { uiFontSize: 16 }],
  ] as const)("%s saves exactly its field", async (setter, value, change) => {
    const { store, save } = await setup({});
    await (store[setter] as (value: unknown) => Promise<void>)(value);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({
      ...DEFAULT_SETTINGS,
      appearance: { ...DEFAULT_SETTINGS.appearance, ...change },
    });
  });

  it("rounds and clamps the font size to 10 to 24 px and ignores a size that is not a number", async () => {
    const { store, save } = await setup({});
    await store.setUiFontSize(30);
    expect(store.uiFontSize()).toBe(24);
    await store.setUiFontSize(14.6);
    expect(store.uiFontSize()).toBe(15);
    await store.setUiFontSize(Number.NaN);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("applies the mode to HxTheme and leaves its storage key untouched", async () => {
    const { store, theme } = await setup({ appearance: { theme: "light" } });
    expect(theme.dark()).toBe(false);
    await store.setMode("dark");
    TestBed.tick();
    expect(theme.mode()).toBe("dark");
    expect(theme.dark()).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("applies the density and the fonts", async () => {
    const { store, theme } = await setup({});
    await store.setDensity("compact");
    await store.setUiFontFamily("Inter");
    await store.setUiFontSize(16);
    TestBed.tick();
    const style = document.documentElement.style;
    expect(theme.density()).toBe("compact");
    expect(style.getPropertyValue("--hx-font-family")).toBe("Inter");
    expect(style.fontSize).toBe("16px");
  });

  it("registers the shared groups and the Appearance page", async () => {
    const { registry } = await setup({});
    const groups = registry.groups().map((group) => group.id);
    expect(groups).toEqual(
      expect.arrayContaining([HX_SETTINGS_GROUP_APPEARANCE, HX_SETTINGS_GROUP_GENERAL]),
    );
    expect(groups).toContain("appearance-behavior");
    expect(groups).toContain("general");
    const appearance = registry.groups().find((group) => group.id === HX_SETTINGS_GROUP_APPEARANCE);
    expect(appearance?.pages.map((page) => page.id)).toContain(HX_SETTINGS_PAGE_APPEARANCE);
  });
});
