// @vitest-environment happy-dom
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { BrowserTestingModule, platformBrowserTesting } from "@angular/platform-browser/testing";
import { HxSettingsRegistry } from "@gravionlabs/helix-app";
import { provideHxTheme } from "@gravionlabs/helix-ui";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SETTINGS_BACKEND, SettingsService } from "../core/settings/settings.service";
import { HxUpdateService } from "../core/shell/shell.service";
import { renderTemplateOf } from "../../../testing/render-template";
import { provideGantrySettings } from "./gantry-settings";
import { SettingsView } from "./settings-view";
import { UI_STATE_KEY } from "./settings-ui-state";

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

interface Options {
  readonly channel?: "stable" | "rc";
  readonly load?: () => Promise<unknown>;
}

/** The real registry and view over a fake `settings.json` and update service. */
async function open({ channel = "stable", load = async () => ({}) }: Options = {}) {
  const save = vi.fn(async () => {});
  const state = signal<{ status: string }>({ status: "idle" });
  const check = vi.fn(async () => state.set({ status: "checking" }));
  renderTemplateOf(SettingsView, "settings/settings-view.html");
  TestBed.configureTestingModule({
    providers: [
      { provide: SETTINGS_BACKEND, useValue: { load, save } },
      { provide: HxUpdateService, useValue: { channel, state, check } },
      provideHxTheme({ storageKey: null }),
      provideGantrySettings(),
    ],
  });
  const settings = TestBed.inject(SettingsService);
  await settings.load();
  const fixture = TestBed.createComponent(SettingsView);
  const element = fixture.nativeElement as HTMLElement;
  const refresh = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await refresh();
  const heading = () => element.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim();
  const button = (text: string) =>
    [...element.querySelectorAll("button")].find((b) => b.textContent?.trim() === text);
  return { fixture, element, settings, save, state, check, refresh, heading, button };
}

const stored = (state: unknown) => localStorage.setItem(UI_STATE_KEY, JSON.stringify(state));
const storedState = () => JSON.parse(localStorage.getItem(UI_STATE_KEY) ?? "null") as unknown;

describe("settings view", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    document.documentElement.removeAttribute("style");
  });

  it("shows the search, the group tree and the breadcrumb", async () => {
    const { element, heading } = await open();

    expect(element.querySelector("input[type=search]")).not.toBeNull();
    const tree = element.querySelector(".hx-settings-tree")?.textContent?.replace(/\s+/g, " ");
    expect(tree).toMatch(
      /Appearance & Behavior.*Appearance.*Docker.*Containers.*Engine.*General.*Updates/,
    );
    expect(heading()).toBe("Appearance & Behavior › Appearance");
  });

  it("opens the page of the former category selection", async () => {
    stored({ settingsCategory: "engine" });

    const { heading } = await open();

    expect(heading()).toBe("Docker › Engine");
    expect(storedState()).toEqual({ settingsPage: "engine", settingsCollapsed: [] });
  });

  it("opens the first page for an unknown id", async () => {
    stored({ settingsPage: "gone" });

    const { heading } = await open();

    expect(heading()).toBe("Appearance & Behavior › Appearance");
  });

  it("keeps the selected page and the collapsed groups over a reload", async () => {
    stored({ settingsPage: "containers", settingsCollapsed: ["docker"] });
    const first = await open();
    const view = first.element.querySelector(".hx-settings-tree")?.textContent;
    expect(first.heading()).toBe("Docker › Containers");
    expect(view).not.toContain("Engine");

    const updates = [...first.element.querySelectorAll<HTMLElement>(".hx-tree-node-label")].find(
      (node) => node.textContent?.trim() === "Updates",
    );
    updates?.click();
    await first.refresh();

    expect(storedState()).toEqual({ settingsPage: "updates", settingsCollapsed: ["docker"] });
  });

  it("registers the Updates page and removes it when destroyed", async () => {
    const { fixture } = await open();
    const registry = TestBed.inject(HxSettingsRegistry);
    const page = registry.resolve("updates");
    expect(page?.id).toBe("updates");
    expect(page?.group).toBe("general");
    expect(page?.sections().map((s) => [s.title, s.items.map((i) => [i.kind, i.label])])).toEqual([
      [
        "Updates",
        [
          ["toggle", "Check for updates automatically"],
          ["action", "Check now"],
          ["custom", "Last check"],
        ],
      ],
    ]);

    fixture.destroy();

    expect(registry.resolve("updates")?.id).not.toBe("updates");
  });

  it("saves the automatic check on change", async () => {
    stored({ settingsPage: "updates" });
    const { element, settings, save, refresh } = await open();

    element.querySelector<HTMLInputElement>("input[hx-switch]")?.click();
    await refresh();

    expect(settings.updates().autoCheck).toBe(false);
    expect(save).toHaveBeenCalledOnce();
  });

  it("checks now and disables the button while checking", async () => {
    stored({ settingsPage: "updates" });
    const { element, state, check, refresh, button } = await open();
    expect(element.querySelector("[role=status]:not(.hx-settings-empty)")?.textContent).toContain(
      "Not checked yet.",
    );

    button("Check now")?.click();
    await refresh();

    expect(check).toHaveBeenCalledOnce();
    expect(button("Check now")?.disabled).toBe(true);

    state.set({ status: "current" });
    await refresh();

    expect(button("Check now")?.disabled).toBe(false);
    expect(element.textContent).toContain("Gantry is up to date.");
  });

  it("says that the update check failed and what to do", async () => {
    stored({ settingsPage: "updates" });
    const { element, state, refresh } = await open();
    expect(element.querySelector("hx-message")).toBeNull();

    state.set({ status: "error" });
    await refresh();

    expect(element.querySelector("hx-message[severity=error]")?.textContent?.trim()).toBe(
      "The update check failed. Check your connection and try again.",
    );
  });

  it("shows the readonly note instead of the toggle in an RC build", async () => {
    stored({ settingsPage: "updates" });
    const { element } = await open({ channel: "rc" });

    expect(element.querySelector("input[hx-switch]")).toBeNull();
    expect(element.textContent).toContain("Automatic check");
    expect(element.textContent).toContain("This is a release candidate build.");
  });

  it("says that a setting was not saved and retries the save", async () => {
    stored({ settingsPage: "updates" });
    const { element, settings, save, refresh, button } = await open();
    save.mockRejectedValueOnce(new Error("disk full"));

    element.querySelector<HTMLInputElement>("input[hx-switch]")?.click();
    await refresh();

    const message = element.querySelector("hx-message[severity=error][role=alert]");
    expect(message?.textContent).toContain("The setting was not saved.");

    button("Retry")?.click();
    await refresh();

    expect(save).toHaveBeenLastCalledWith(settings.settings());
    expect(element.querySelector("hx-message")).toBeNull();
  });

  it("says that the settings could not be loaded and what to do", async () => {
    const { element } = await open({
      load: async () => {
        throw new Error("bad file");
      },
    });

    const message = element.querySelector("hx-message[severity=error][role=alert]");
    expect(message?.textContent).toContain("could not be loaded, so the defaults apply");
    expect(message?.querySelector("button")).toBeNull();
  });
});
