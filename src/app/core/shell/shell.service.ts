import {
  EnvironmentProviders,
  Injectable,
  computed,
  inject,
  makeEnvironmentProviders,
  signal,
} from "@angular/core";
import { HX_APP_INFO } from "@gravionlabs/helix-app";
import type { HxActivityBarItem } from "@gravionlabs/helix-app/frame";
import {
  providePlatform,
  provideTauriAppInfo,
  provideTauriUpdater,
} from "@gravionlabs/helix-tauri";

import { containerPath } from "../containers";
import { GantryView, VIEWS, findView, resolveView } from "./views";

/**
 * Sets `data-platform` on the root element, lets `HxUpdateService` update the app and provides the app
 * version and channel (`rc` for the identifier of the RC build, `dev.gravionlabs.gantry.rc`). This is the
 * only place that imports `@gravionlabs/helix-tauri`; outside Tauri the platform is `web`, the version a
 * fallback and no update is ever found.
 *
 * The version and channel are read in an app initializer. The check at startup runs when `App` starts,
 * which Angular does after the initializers, so an RC build is never taken for a stable one.
 */
export function provideShell(): EnvironmentProviders {
  return makeEnvironmentProviders([
    providePlatform(),
    provideTauriUpdater(),
    provideTauriAppInfo({ fallbackVersion: "0.0.0" }),
  ]);
}

/**
 * The activity bar: one active view. The shell has no sidebar while no view has content for it, so the
 * activity bar switches the content directly.
 */
@Injectable({ providedIn: "root" })
export class ShellService {
  readonly appInfo = inject(HX_APP_INFO);

  readonly views: readonly GantryView[] = VIEWS;
  readonly items: HxActivityBarItem[] = VIEWS.map(({ id, label, icon, position }) => ({
    id,
    label,
    icon,
    position,
  }));

  readonly activeId = signal(resolveView(null));
  readonly activeView = computed(() => findView(this.activeId()) ?? VIEWS[0]);

  /**
   * The route `/containers/:id`: the container whose details the Containers view shows, or null for
   * the list. It lives here, not in the view, so that it survives a reload of the endpoint.
   */
  readonly containerId = signal<string | null>(null);
  readonly path = computed(() => {
    const id = this.containerId();
    return this.activeId() === "containers" && id !== null
      ? containerPath(id)
      : `/${this.activeId()}`;
  });

  /** Shows the details of a container. */
  openContainer(id: string): void {
    this.activeId.set("containers");
    this.containerId.set(id);
  }

  /** Back to the list of containers. */
  closeContainer(): void {
    this.containerId.set(null);
  }

  /** Shows a view; selecting the active view again returns from the details to the list. */
  select(id: string): void {
    this.containerId.set(null);
    this.activeId.set(resolveView(id));
  }
}

// Re-exported so that the rest of the app takes the update symbols from one place.
export { HxUpdateService } from "@gravionlabs/helix-app";
export { HxStatusAppVersion, HxStatusUpdate } from "@gravionlabs/helix-app/frame";
