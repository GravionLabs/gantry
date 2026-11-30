import {
  ApplicationConfig,
  type EnvironmentProviders,
  inject,
  provideBrowserGlobalErrorListeners,
} from "@angular/core";
import { provideHxSettings } from "@gravionlabs/helix-desktop";
import { provideHxTheme } from "@gravionlabs/helix-ui";

import { GantryAppearanceStore } from "./core/settings/appearance-store";

/**
 * The shared settings of helix; the Appearance page reads and writes `settings.json` through
 * `GantryAppearanceStore`. `provideHxSettings` reads `store` in its environment initializer, an injection context.
 */
export function provideGantrySettings(): EnvironmentProviders {
  return provideHxSettings({
    appearance: {
      get store() {
        return inject(GantryAppearanceStore);
      },
    },
  });
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // settings.json keeps the theme (System by default), so HxTheme remembers nothing; the primary scale is amber,
    // the Gantry tokens refine it in styles.scss.
    provideHxTheme({ storageKey: null, primary: "amber" }),
    provideGantrySettings(),
  ],
};
