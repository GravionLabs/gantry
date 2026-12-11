import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type TemplateRef,
  ViewChild,
  effect,
  inject,
  signal,
} from "@angular/core";
import {
  HX_SETTINGS_GROUP_GENERAL,
  type HxSettingItem,
  HxSettingsRegistry,
  HxSettingsView,
} from "@gravionlabs/helix-app";
import { HxButton, HxMessage } from "@gravionlabs/helix-ui";

import { SettingsService } from "../core/settings/settings.service";
import { UpdateSettings } from "../core/settings/updates";
import { readSettingsUiState, writeSettingsUiState } from "./settings-ui-state";

const RC_NOTE = "This is a release candidate build. It does not check for updates automatically.";

/**
 * The Settings view: hosts `hx-settings-view` and registers the Updates page, whose "Last check" it renders. The
 * other pages are registered by `provideGantrySettings`.
 */
@Component({
  selector: "app-settings-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HxButton, HxMessage, HxSettingsView],
  templateUrl: "./settings-view.html",
  styleUrl: "./settings-view.css",
})
export class SettingsView {
  protected readonly settings = inject(SettingsService);
  protected readonly updates = inject(UpdateSettings);
  /** Static: `hx-settings-view` reads the sections in the first render. */
  @ViewChild("lastCheck", { static: true }) private readonly lastCheck!: TemplateRef<unknown>;

  private readonly stored = readSettingsUiState(localStorage);
  protected readonly page = signal(this.stored.page);
  protected readonly collapsed = signal(this.stored.collapsed);

  constructor() {
    const unregister = inject(HxSettingsRegistry).registerPage({
      id: "updates",
      group: HX_SETTINGS_GROUP_GENERAL,
      title: "Updates",
      sections: () => [
        {
          id: "updates",
          title: "Updates",
          items: [this.automaticCheck(), this.checkNow(), this.lastCheckItem()],
        },
      ],
    });
    inject(DestroyRef).onDestroy(unregister);

    effect(() =>
      writeSettingsUiState(localStorage, { page: this.page(), collapsed: this.collapsed() }),
    );
  }

  /** Writes the settings as they are shown once more. */
  protected retrySave(): void {
    void this.settings.update((current) => current);
  }

  private automaticCheck(): HxSettingItem {
    if (this.updates.isRc) {
      return {
        id: "autoCheck",
        kind: "readonly",
        label: "Automatic check",
        description: RC_NOTE,
        value: () => "Off",
      };
    }
    return {
      id: "autoCheck",
      kind: "toggle",
      label: "Check for updates automatically",
      get: () => this.settings.updates().autoCheck,
      set: (value) => this.updates.setAutoCheck(value),
    };
  }

  private checkNow(): HxSettingItem {
    return {
      id: "checkNow",
      kind: "action",
      label: "Check now",
      buttonLabel: "Check now",
      disabled: () => this.updates.result().kind === "checking",
      run: () => this.updates.checkNow(),
    };
  }

  private lastCheckItem(): HxSettingItem {
    return {
      id: "lastCheck",
      kind: "custom",
      label: "Last check",
      keywords: ["update", "version", "check"],
      template: this.lastCheck,
    };
  }
}
