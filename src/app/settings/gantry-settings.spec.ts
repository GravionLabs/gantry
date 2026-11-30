// @vitest-environment happy-dom
import { TestBed } from "@angular/core/testing";
import { BrowserTestingModule, platformBrowserTesting } from "@angular/platform-browser/testing";
import {
  type HxSettingItem,
  HxSettingsRegistry,
  hxFilterSettings,
} from "@gravionlabs/helix-desktop";
import { provideHxTheme } from "@gravionlabs/helix-ui";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS } from "../core/settings/settings-core";
import {
  SETTINGS_BACKEND,
  SettingsService,
  type SettingsBackend,
} from "../core/settings/settings.service";
import { provideGantrySettings } from "./gantry-settings";

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

/** The real registry over a fake `settings.json`. */
async function setup(stored: unknown = {}) {
  const save = vi.fn<SettingsBackend["save"]>(async () => {});
  TestBed.configureTestingModule({
    providers: [
      { provide: SETTINGS_BACKEND, useValue: { load: async () => stored, save } },
      provideHxTheme({ storageKey: null }),
      provideGantrySettings(),
    ],
  });
  const settings = TestBed.inject(SettingsService);
  await settings.load();
  const registry = TestBed.inject(HxSettingsRegistry);
  const sections = (page: string) => registry.resolve(page)?.sections() ?? [];
  const item = <K extends HxSettingItem["kind"]>(page: string, kind: K, id: string) => {
    const found = sections(page)
      .flatMap((section) => section.items)
      .find((i) => i.id === id);
    expect(found?.kind).toBe(kind);
    return found as Extract<HxSettingItem, { kind: K }>;
  };
  return { settings, save, registry, sections, item };
}

describe("gantry settings", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    document.documentElement.removeAttribute("style");
  });

  it("lists the Docker group between the shared groups", async () => {
    const { registry } = await setup();

    expect(
      registry.groups().map((group) => [group.id, group.title, group.pages.map((p) => p.id)]),
    ).toEqual([
      ["appearance-behavior", "Appearance & Behavior", ["appearance"]],
      ["docker", "Docker", ["containers", "engine"]],
      ["general", "General", []],
    ]);
  });

  it("describes the Containers and Engine pages", async () => {
    const { sections, item } = await setup();

    expect(sections("containers").map((s) => s.title)).toEqual(["Containers view defaults"]);
    expect(sections("containers")[0]?.items.map((i) => [i.label, i.description])).toEqual([
      ["Show CPU and memory", "The toggles of the Containers view change the current view only."],
      ["Group by stack", "The toggles of the Containers view change the current view only."],
    ]);
    expect(sections("engine").map((s) => s.title)).toEqual(["Refresh"]);
    const refresh = item("engine", "segmented", "refreshSeconds");
    expect(refresh.label).toBe("Refresh interval of the lists");
    expect(refresh.description).toBe("Off refreshes on engine events and the Refresh button only.");
    expect(refresh.options.map((o) => o.label)).toEqual(["Off", "2 s", "5 s", "10 s", "30 s"]);
    expect(refresh.options.map((o) => o.value)).toEqual(["0", "2", "5", "10", "30"]);
  });

  it.each(["showStats", "groupByStack"] as const)(
    "%s reflects the settings and saves its value",
    async (key) => {
      const { settings, save, item } = await setup({ containers: { [key]: true } });
      const toggle = item("containers", "toggle", key);
      expect(toggle.get()).toBe(true);

      await toggle.set(false);

      expect(toggle.get()).toBe(false);
      expect(settings.containers()[key]).toBe(false);
      expect(save).toHaveBeenCalledExactlyOnceWith(DEFAULT_SETTINGS);
    },
  );

  it("reflects the refresh interval and saves it as a number", async () => {
    const { save, item } = await setup({ engine: { refreshSeconds: 10 } });
    const refresh = item("engine", "segmented", "refreshSeconds");
    expect(refresh.get()).toBe("10");

    await refresh.set("30");

    expect(refresh.get()).toBe("30");
    expect(save).toHaveBeenCalledExactlyOnceWith({
      ...DEFAULT_SETTINGS,
      engine: { refreshSeconds: 30 },
    });
  });

  it("rejects with what to do when the save fails", async () => {
    const { save, item } = await setup();
    save.mockRejectedValue(new Error("disk full"));
    const message =
      "The setting was not saved: disk full. Check that Gantry can write its settings folder and try again.";

    await expect(item("containers", "toggle", "showStats").set(true)).rejects.toThrow(
      new Error(message),
    );
    await expect(item("engine", "segmented", "refreshSeconds").set("5")).rejects.toThrow(
      new Error(message),
    );
  });

  it("rejects only the save that failed when two overlap", async () => {
    const { save, item } = await setup();
    save.mockRejectedValueOnce(new Error("disk full"));

    const [first, second] = await Promise.allSettled([
      item("containers", "toggle", "showStats").set(true),
      item("containers", "toggle", "groupByStack").set(true),
    ]);

    expect(first.status).toBe("rejected");
    expect(second.status).toBe("fulfilled");
  });

  it("is found by the search", async () => {
    const { registry } = await setup();

    const labels = hxFilterSettings(registry.groups(), "stack").flatMap((group) =>
      group.pages.flatMap((page) => page.sections().flatMap((s) => s.items.map((i) => i.label))),
    );

    expect(labels).toContain("Group by stack");
  });
});
