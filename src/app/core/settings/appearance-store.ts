import { Injectable, computed, inject } from "@angular/core";
import { type HxAppearanceStore } from "@gravionlabs/helix-desktop";

import {
  type AppSettings,
  type Density,
  type Theme,
  UI_FONT_SIZE_MAX,
  UI_FONT_SIZE_MIN,
} from "./settings-core";
import { SettingsService } from "./settings.service";

type Appearance = AppSettings["appearance"];

/**
 * Keeps the values of the shared Appearance page of helix in `settings.json`. Helix applies them to `HxTheme` and
 * the font variables (`provideGantrySettings` in `settings/gantry-settings.ts`); each setter saves its field at once.
 */
@Injectable({ providedIn: "root" })
export class GantryAppearanceStore implements HxAppearanceStore {
  private readonly settings = inject(SettingsService);

  readonly mode = computed(() => this.settings.appearance().theme);
  readonly density = computed(() => this.settings.appearance().density);
  readonly uiFontFamily = computed(() => this.settings.appearance().uiFontFamily);
  readonly uiFontSize = computed(() => this.settings.appearance().uiFontSize);

  setMode(theme: Theme): Promise<void> {
    return this.save({ theme });
  }

  setDensity(density: Density): Promise<void> {
    return this.save({ density });
  }

  setUiFontFamily(uiFontFamily: string): Promise<void> {
    return this.save({ uiFontFamily });
  }

  /** Rounds and clamps the size to 10 to 24 px, as helix applies it; a size that is not a number is ignored. */
  setUiFontSize(size: number): Promise<void> {
    if (!Number.isFinite(size)) return Promise.resolve();
    const uiFontSize = Math.min(UI_FONT_SIZE_MAX, Math.max(UI_FONT_SIZE_MIN, Math.round(size)));
    return this.save({ uiFontSize });
  }

  private async save(change: Partial<Appearance>): Promise<void> {
    await this.settings.update((current) => ({
      ...current,
      appearance: { ...current.appearance, ...change },
    }));
  }
}
