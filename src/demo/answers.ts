// The demo answers per command (#246): what the views read, plus the streams they keep open.
// Commands that change the engine have none, see `NOT_IN_DEMO`.
import type {
  CleanupCategory,
  ContainerWatchEvent,
  Endpoint,
  ExecEvent,
  ExecOptions,
  LogEvent,
  LogOptions,
  StatsEvent,
} from "../app/core/bindings";
import { type Answer, DemoBackend, type DemoChannel } from "./backend";
import * as data from "./data";

/** The commands of `src-tauri` without a demo answer: they change the engine. */
export const NOT_IN_DEMO: readonly string[] = [
  "compose_run",
  "containers_action",
  "images_prune",
  "images_pull",
  "images_remove",
  "networks_connect",
  "networks_create",
  "networks_disconnect",
  "networks_prune",
  "networks_remove",
  "system_cleanup",
  "volumes_create",
  "volumes_prune",
  "volumes_remove",
];

/** Pairs a value of `T` with the argument `name`; the shapes are those of `src/app/core`. */
function arg<T>(args: Record<string, unknown>, name: string): T {
  return args[name] as T;
}

function missing(what: string): never {
  // The shape of `gantry_core::ErrorPayload`, not an `Error`.
  throw { kind: "notFound", message: `No such container: ${what}` };
}

function containerOf(args: Record<string, unknown>) {
  const ref = arg<string>(args, "id");
  return data.details(ref) ?? missing(ref);
}

function addressKind(address: string): Endpoint["kind"] {
  if (address.startsWith("unix:")) return "unix";
  if (address.startsWith("npipe:")) return "namedPipe";
  if (address.startsWith("ssh:")) return "ssh";
  return "tcp";
}

/** A backend with its own settings and open streams. */
export function createDemoBackend(): DemoBackend {
  let settings: unknown = {};
  /** Ends the open stream with this watch or session id. */
  const open = new Map<string, () => void>();
  const terminals = new Map<string, DemoChannel<ExecEvent>>();
  /** Stays pending until the app stops the stream, like a followed engine stream. */
  const keepOpen = (key: string) => new Promise<void>((resolve) => open.set(key, resolve));
  const close = (key: string) => {
    open.get(key)?.();
    open.delete(key);
    terminals.delete(key);
  };

  const answers: Record<string, Answer> = {
    load_settings: () => settings,
    save_settings: (args) => void (settings = structuredClone(args["settings"])),

    endpoints_detect: () => data.DETECTED,
    endpoints_contexts: () => data.CONTEXTS,
    endpoint_test: () => data.ENGINE,
    endpoint_activate: () => data.ENGINE,
    endpoint_build: (args) => {
      const address = arg<string>(args, "address").trim();
      return {
        name: arg<string>(args, "name").trim(),
        kind: addressKind(address),
        address,
        tls: args["tls"] ?? null,
        skipTlsVerify: false,
        readOnly: false,
      };
    },

    containers_list: () => data.CONTAINERS,
    containers_inspect: containerOf,
    containers_watch: (args) => {
      const channel = arg<DemoChannel<ContainerWatchEvent>>(args, "onEvent");
      const done = keepOpen(arg<string>(args, "watchId"));
      channel.send({ type: "snapshot", containers: structuredClone(data.CONTAINERS) });
      return done;
    },
    containers_unwatch: (args) => close(arg<string>(args, "watchId")),
    containers_logs: (args) => {
      containerOf(args);
      const options = arg<LogOptions>(args, "options");
      const done = options.follow ? keepOpen(arg<string>(args, "watchId")) : undefined;
      // `since` counts from the real clock, so it does not apply to the fixed sample.
      arg<DemoChannel<LogEvent>>(args, "onEvent").send({
        type: "lines",
        lines: data.logLines(options.tail, options.timestamps),
      });
      return done;
    },
    containers_stats: (args) => {
      const { id } = containerOf(args);
      const channel = arg<DemoChannel<StatsEvent>>(args, "onEvent");
      const done = keepOpen(arg<string>(args, "watchId"));
      // All readings at once: the sparklines look the same in every run.
      for (const sample of data.statsSamples(id)) channel.send({ type: "sample", sample });
      return done;
    },
    open_local_port: () => undefined,

    exec_start: (args) => {
      const { name } = containerOf(args);
      const channel = arg<DemoChannel<ExecEvent>>(args, "onEvent");
      const sessionId = arg<string>(args, "sessionId");
      const done = keepOpen(sessionId);
      terminals.set(sessionId, channel);
      const program = arg<ExecOptions>(args, "options").command.join(" ");
      channel.send({
        type: "output",
        text: `Demo terminal of ${name} (${program}); commands are not run.\r\n/ # `,
      });
      return done;
    },
    exec_write: (args) => {
      const text = arg<string>(args, "data").replaceAll("\r", "\r\n/ # ");
      terminals.get(arg<string>(args, "sessionId"))?.send({ type: "output", text });
    },
    exec_resize: () => undefined,
    exec_close: (args) => close(arg<string>(args, "sessionId")),

    stacks_list: () => data.STACKS,
    compose_check: () => ({ available: true, version: "2.40.3", reason: null }),
    compose_preview: () => data.COMPOSE_PREVIEW,
    compose_deploy_project: (args) => {
      const composeFile = arg<string>(args, "composeFile");
      return {
        name: arg<string>(args, "name"),
        workingDir: composeFile.slice(0, composeFile.lastIndexOf("/")),
        configFiles: [composeFile],
        envFile: args["envFile"] ?? null,
      };
    },

    images_list: () => data.IMAGES,
    volumes_list: () => data.VOLUMES,
    networks_list: () => data.NETWORKS,
    system_overview: () => data.systemOverview(),
    system_cleanup_preview: (args) =>
      data.cleanupPreview(arg<CleanupCategory[]>(args, "categories")),
  };
  return new DemoBackend(answers);
}
