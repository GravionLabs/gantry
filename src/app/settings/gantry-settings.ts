import {
  DestroyRef,
  type EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
} from "@angular/core";
import { HxSettingsRegistry, provideHxSettings } from "@gravionlabs/helix-desktop";

import { GantryAppearanceStore } from "../core/settings/appearance-store";
import {
  type AppSettings,
  REFRESH_INTERVALS,
  type RefreshInterval,
} from "../core/settings/settings-core";
import { SettingsService } from "../core/settings/settings.service";

/** The app group of the settings tree, between "Appearance & Behavior" (0) and "General" (1000). */
const GROUP = "docker";

const VIEW_ONLY = "The toggles of the Containers view change the current view only.";

/**
 * The settings of the app: the shared Appearance page of helix, which reads and writes `settings.json` through
 * `GantryAppearanceStore`, and the pages of Gantry. `provideHxSettings` reads `store` in its environment
 * initializer, an injection context.
 */
export function provideGantrySettings(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideHxSettings({
      appearance: {
        get store() {
          return inject(GantryAppearanceStore);
        },
      },
    }),
    provideEnvironmentInitializer(registerGantryPages),
  ]);
}

/** Registers the Containers and Engine pages as data; the page ids are the ids of the old categories. */
function registerGantryPages(): void {
  const registry = inject(HxSettingsRegistry);
  const settings = inject(SettingsService);

  /** Saves a change at once; a failed save throws what the settings view shows. */
  const save = async (change: (current: AppSettings) => AppSettings): Promise<void> => {
    const failure = await settings.update(change);
    if (failure) {
      throw new Error(
        `The setting was not saved: ${failure.message}. Check that Gantry can write its settings folder and try again.`,
      );
    }
  };

  const containerToggle = (id: keyof AppSettings["containers"], label: string) => ({
    id,
    kind: "toggle" as const,
    label,
    description: VIEW_ONLY,
    get: () => settings.containers()[id],
    set: (value: boolean) =>
      save((current) => ({ ...current, containers: { ...current.containers, [id]: value } })),
  });

  const unregister = [
    registry.registerGroup({ id: GROUP, title: "Docker", order: 100 }),
    registry.registerPage({
      id: "containers",
      group: GROUP,
      title: "Containers",
      sections: () => [
        {
          id: "view-defaults",
          title: "Containers view defaults",
          items: [
            containerToggle("showStats", "Show CPU and memory"),
            containerToggle("groupByStack", "Group by stack"),
          ],
        },
      ],
    }),
    registry.registerPage({
      id: "engine",
      group: GROUP,
      title: "Engine",
      sections: () => [
        {
          id: "refresh",
          title: "Refresh",
          items: [
            {
              id: "refreshSeconds",
              kind: "segmented",
              label: "Refresh interval of the lists",
              description: "Off refreshes on engine events and the Refresh button only.",
              options: REFRESH_INTERVALS.map((seconds) => ({
                value: String(seconds),
                label: seconds === 0 ? "Off" : `${seconds} s`,
              })),
              get: () => String(settings.engine().refreshSeconds),
              set: (value) =>
                save((current) => ({
                  ...current,
                  engine: { refreshSeconds: Number(value) as RefreshInterval },
                })),
            },
          ],
        },
      ],
    }),
  ];
  inject(DestroyRef).onDestroy(() => unregister.forEach((remove) => remove()));
}
