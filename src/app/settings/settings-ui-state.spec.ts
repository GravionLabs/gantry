// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";

import { UI_STATE_KEY, readSettingsUiState, writeSettingsUiState } from "./settings-ui-state";

const storing = (raw: string | null) => ({ getItem: () => raw });
const EMPTY = { page: "", collapsed: [] };

describe("settings UI state", () => {
  afterEach(() => localStorage.clear());

  it("keeps the page and the collapsed groups", () => {
    writeSettingsUiState(localStorage, { page: "engine", collapsed: ["docker"] });

    expect(JSON.parse(localStorage.getItem(UI_STATE_KEY) ?? "")).toEqual({
      settingsPage: "engine",
      settingsCollapsed: ["docker"],
    });
    expect(readSettingsUiState(localStorage)).toEqual({ page: "engine", collapsed: ["docker"] });
  });

  it("reads the category of the former list as the page", () => {
    expect(readSettingsUiState(storing('{"settingsCategory":"engine"}'))).toEqual({
      page: "engine",
      collapsed: [],
    });
    expect(
      readSettingsUiState(storing('{"settingsPage":"updates","settingsCategory":"engine"}')).page,
    ).toBe("updates");
  });

  it.each([null, "not json", "null", '{"settingsPage":1,"settingsCollapsed":"docker"}'])(
    "falls back to nothing for %s",
    (raw) => {
      expect(readSettingsUiState(storing(raw))).toEqual(EMPTY);
    },
  );

  it("ignores a storage that refuses to write", () => {
    const storage = {
      setItem: () => {
        throw new Error("quota");
      },
    };

    expect(() => writeSettingsUiState(storage, EMPTY)).not.toThrow();
  });
});
