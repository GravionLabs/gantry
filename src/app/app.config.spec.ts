// @vitest-environment happy-dom
import { readFileSync } from "node:fs";

import { ApplicationInitStatus } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { BrowserTestingModule, platformBrowserTesting } from "@angular/platform-browser/testing";
import { HX_APP_INFO, HX_UPDATE_BACKEND, noopUpdateBackend } from "@gravionlabs/helix-app";
import { afterEach, describe, expect, it, vi } from "vitest";

import { appConfig } from "./app.config";
import { SETTINGS_BACKEND } from "./core/settings/settings.service";
import { UpdateSettings } from "./core/settings/updates";

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

/** Pretends to run inside Tauri; returns the mock that answers every command. */
function insideTauri(identifier: string, version = "1.2.3") {
  const answers: Record<string, unknown> = {
    "plugin:app|version": version,
    "plugin:app|identifier": identifier,
    "plugin:helix|update_check": null,
  };
  const invoke = vi.fn(async (command: string) => answers[command]);
  vi.stubGlobal("__TAURI_INTERNALS__", { invoke, transformCallback: () => 0 });
  return invoke;
}

async function setup(stored: unknown = {}): Promise<void> {
  TestBed.configureTestingModule({
    providers: [
      ...appConfig.providers,
      { provide: SETTINGS_BACKEND, useValue: { load: async () => stored, save: async () => {} } },
    ],
  });
  await TestBed.inject(ApplicationInitStatus).donePromise;
}

const checks = (invoke: ReturnType<typeof insideTauri>) =>
  invoke.mock.calls.filter(([command]) => command === "plugin:helix|update_check").length;

describe("the providers of the app", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it("updates through Tauri inside Tauri", async () => {
    const invoke = insideTauri("dev.gravionlabs.gantry");
    await setup();
    const backend = TestBed.inject(HX_UPDATE_BACKEND);
    expect(backend).not.toBe(noopUpdateBackend);
    await backend.check();
    expect(checks(invoke)).toBe(1);
  });

  it("never finds an update outside Tauri", async () => {
    await setup();
    expect(TestBed.inject(HX_UPDATE_BACKEND)).toBe(noopUpdateBackend);
    expect(TestBed.inject(HX_APP_INFO)).toEqual({ version: "0.0.0", channel: "stable" });
  });

  it("reports the version and the stable channel", async () => {
    insideTauri("dev.gravionlabs.gantry");
    await setup();
    expect(TestBed.inject(HX_APP_INFO)).toEqual({ version: "1.2.3", channel: "stable" });
  });

  it("checks once at startup", async () => {
    const invoke = insideTauri("dev.gravionlabs.gantry");
    await setup();
    await TestBed.inject(UpdateSettings).startup();
    expect(checks(invoke)).toBe(1);
  });

  it("does not check at startup with the automatic check off", async () => {
    const invoke = insideTauri("dev.gravionlabs.gantry");
    await setup({ updates: { autoCheck: false } });
    await TestBed.inject(UpdateSettings).startup();
    expect(checks(invoke)).toBe(0);
  });

  it("gives an RC build the channel rc and does not check at startup", async () => {
    const invoke = insideTauri("dev.gravionlabs.gantry.rc", "0.0.7");
    await setup();
    expect(TestBed.inject(HX_APP_INFO)).toEqual({ version: "0.0.7", channel: "rc" });
    const updates = TestBed.inject(UpdateSettings);
    await updates.startup();
    expect(updates.isRc).toBe(true);
    expect(checks(invoke)).toBe(0);
  });
});

describe("the helix release", () => {
  it("has one version for the packages and the crate", () => {
    const read = (path: string) => readFileSync(path, "utf8");
    const manifest = JSON.parse(read("package.json")) as Record<string, Record<string, string>>;
    const packages = Object.keys({ ...manifest["dependencies"], ...manifest["devDependencies"] });
    const versions = packages
      .filter((name) => name.startsWith("@gravionlabs/helix-"))
      .map((name) => JSON.parse(read(`node_modules/${name}/package.json`)).version as string);
    const tag = /^tauri-plugin-helix = .*tag = "v([^"]+)"/m.exec(read("src-tauri/Cargo.toml"))?.[1];
    expect(versions).toHaveLength(5);
    expect(new Set([...versions, tag]).size).toBe(1);
  });
});
