import { ApplicationConfig, provideBrowserGlobalErrorListeners } from "@angular/core";
import { provideHxTheme } from "@gravionlabs/helix-ui";

import { provideGantrySettings } from "./settings/gantry-settings";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // settings.json keeps the theme (System by default), so HxTheme remembers nothing; the primary scale is amber,
    // the Gantry tokens refine it in styles.scss.
    provideHxTheme({ storageKey: null, primary: "amber" }),
    provideGantrySettings(),
  ],
};
