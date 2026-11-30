import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import {
  HxButton,
  HxField,
  HxFieldset,
  HxList,
  HxListRow,
  HxMessage,
  HxRadio,
  HxSwitch,
} from "@gravionlabs/helix-ui";

import {
  REFRESH_INTERVALS,
  THEMES,
  type RefreshInterval,
  type Theme,
} from "../core/settings/settings-core";
import { SettingsService } from "../core/settings/settings.service";
import { GantryAppearanceStore } from "../core/settings/appearance-store";
import { UpdateSettings } from "../core/settings/updates";
import {
  SETTINGS_CATEGORIES,
  readSelectedCategory,
  resolveCategory,
  writeSelectedCategory,
} from "./settings-categories";

/** The Settings view: a category list with one page per category. */
@Component({
  selector: "app-settings-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HxButton, HxField, HxFieldset, HxList, HxListRow, HxMessage, HxRadio, HxSwitch],
  templateUrl: "./settings-view.html",
  styleUrl: "./settings-view.css",
})
export class SettingsView {
  protected readonly settings = inject(SettingsService);
  protected readonly updates = inject(UpdateSettings);
  private readonly appearance = inject(GantryAppearanceStore);
  protected readonly themeChoices = THEMES.map((id) => ({
    id,
    label: id[0].toUpperCase() + id.slice(1),
  }));
  protected readonly refreshChoices = REFRESH_INTERVALS.map((seconds) => ({
    seconds,
    label: seconds === 0 ? "Off" : `${seconds} s`,
  }));
  protected readonly categories = SETTINGS_CATEGORIES;
  protected readonly selectedId = signal(readSelectedCategory(localStorage));
  protected readonly selected = computed(
    () => this.categories.find((c) => c.id === this.selectedId()) ?? this.categories[0],
  );

  protected select(id: string): void {
    const resolved = resolveCategory(id);
    this.selectedId.set(resolved);
    writeSelectedCategory(localStorage, resolved);
  }

  /** Writes the settings as they are shown once more. */
  protected retrySave(): void {
    void this.settings.update((current) => current);
  }

  protected setAutoCheck(event: Event): void {
    void this.updates.setAutoCheck((event.target as HTMLInputElement).checked);
  }

  protected setContainerDefault(key: "showStats" | "groupByStack", event: Event): void {
    const value = (event.target as HTMLInputElement).checked;
    void this.settings.update((current) => ({
      ...current,
      containers: { ...current.containers, [key]: value },
    }));
  }

  protected chooseRefresh(refreshSeconds: RefreshInterval): void {
    void this.settings.update((current) => ({ ...current, engine: { refreshSeconds } }));
  }

  protected chooseTheme(theme: Theme): void {
    void this.appearance.setMode(theme);
  }
}
