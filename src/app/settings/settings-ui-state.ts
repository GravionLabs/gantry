/** Where the UI keeps its state, apart from `settings.json`. */
export const UI_STATE_KEY = "gantry.ui-state";

/** The selection of the Settings view. */
export interface SettingsUiState {
  /** The id of the page; empty for the first one. Unknown ids are resolved by `HxSettingsRegistry`. */
  readonly page: string;
  /** The ids of the collapsed groups. */
  readonly collapsed: readonly string[];
}

/** Reads the stored state; the `settingsCategory` of the former category list is read as the page. */
export function readSettingsUiState(storage: Pick<Storage, "getItem">): SettingsUiState {
  try {
    const stored = JSON.parse(storage.getItem(UI_STATE_KEY) ?? "null") as {
      settingsPage?: unknown;
      settingsCollapsed?: unknown;
      settingsCategory?: unknown;
    } | null;
    const page = stored?.settingsPage ?? stored?.settingsCategory;
    const collapsed = stored?.settingsCollapsed;
    return {
      page: typeof page === "string" ? page : "",
      collapsed: Array.isArray(collapsed) ? collapsed.filter((id) => typeof id === "string") : [],
    };
  } catch {
    return { page: "", collapsed: [] };
  }
}

export function writeSettingsUiState(
  storage: Pick<Storage, "setItem">,
  { page, collapsed }: SettingsUiState,
): void {
  try {
    storage.setItem(
      UI_STATE_KEY,
      JSON.stringify({ settingsPage: page, settingsCollapsed: collapsed }),
    );
  } catch {
    // The selection is only a convenience.
  }
}
