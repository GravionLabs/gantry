// @vitest-environment happy-dom
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

// The app's own command functions, against the stand-ins of the demo build.
vi.mock("@tauri-apps/api/core", () => import("./tauri/core"));
vi.mock("@tauri-apps/plugin-store", () => import("./tauri/store"));
vi.mock("@tauri-apps/plugin-dialog", () => import("./tauri/dialog"));

import {
  inspectContainer,
  listContainers,
  streamContainerLogs,
  watchContainers,
} from "../app/core/containers";
import { pickFile } from "../app/core/deploy";
import { tauriPersistence } from "../app/core/endpoint-persistence";
import { detectEndpoints, listContexts } from "../app/core/endpoints";
import { openExec } from "../app/core/exec";
import { listImages } from "../app/core/images";
import { listNetworks } from "../app/core/networks";
import { listStacks } from "../app/core/stacks";
import { streamContainerStats } from "../app/core/stats";
import { previewCleanup, readOverview } from "../app/core/system";
import { listVolumes } from "../app/core/volumes";
import { NOT_IN_DEMO, createDemoBackend } from "./answers";
import { COMPOSE_FILE, LOCAL } from "./data";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  delete window.__demoFailures;
  vi.restoreAllMocks();
});

describe("demo backend", () => {
  it("shows a local engine and a remote host", async () => {
    expect((await detectEndpoints()).map((d) => d.status.state)).toEqual(["reachable"]);
    expect((await listContexts()).contexts.map((c) => c.address)).toEqual([
      "ssh://deploy@build.example.com",
    ]);
  });

  it("has running and stopped containers, a stack and images", async () => {
    const containers = await listContainers(LOCAL);
    expect(containers.filter((c) => c.state === "running")).toHaveLength(4);
    expect(containers.filter((c) => c.state === "exited")).toHaveLength(2);
    const [shop] = await listStacks(LOCAL);
    expect([shop.name, shop.running, shop.total]).toEqual(["shop", 3, 4]);
    expect(shop.services.map((s) => s.name)).toEqual(["api", "db", "web", "worker"]);
    const images = await listImages(LOCAL);
    expect(images).toHaveLength(7);
    expect(images.find((i) => i.reference === "postgres:18-alpine")?.containers).toBe(2);
  });

  it("answers volumes, networks and the system view", async () => {
    const volumes = await listVolumes(LOCAL);
    expect(volumes.filter((v) => v.containers.length === 0).map((v) => v.name)).toEqual([
      "old-uploads",
    ]);
    const shop = (await listNetworks(LOCAL)).find((n) => n.name === "shop_default");
    expect(shop?.containers).toHaveLength(4);
    expect((await readOverview(LOCAL)).usage.map((u) => u.totalCount)).toEqual([6, 7, 3, 14]);
    const [preview] = await previewCleanup(LOCAL, ["containers"]);
    expect(preview.names).toEqual(["shop-worker-1", "db-migration"]);
  });

  it("renders the same data in every run, whatever the clock says", async () => {
    const read = async () =>
      JSON.stringify([
        await createDemoBackend().invoke("containers_list"),
        await createDemoBackend().invoke("images_list"),
        await createDemoBackend().invoke("system_overview"),
      ]);
    vi.spyOn(Date, "now").mockReturnValue(0);
    const first = await read();
    vi.spyOn(Date, "now").mockReturnValue(4_000_000_000_000);
    expect(await read()).toBe(first);
    expect((await listContainers(LOCAL))[0].created).toBe(1_768_305_600);
  });

  it("does not let the app change the sample", async () => {
    (await listContainers(LOCAL))[0].name = "changed";
    expect((await listContainers(LOCAL))[0].name).toBe("shop-web-1");
  });

  it("inspects a container and reports a missing one as not found", async () => {
    const [web] = await listContainers(LOCAL);
    expect((await inspectContainer(LOCAL, web.id)).env).toEqual([
      { name: "NGINX_HOST", value: "shop.example.com" },
    ]);
    await expect(inspectContainer(LOCAL, "nope")).rejects.toMatchObject({ kind: "notFound" });
  });

  it("keeps the watch and followed logs open until they are stopped", async () => {
    const events = vi.fn();
    const ended = vi.fn();
    const stop = watchContainers(LOCAL, events, ended);
    await settle();
    expect(events).toHaveBeenCalledTimes(1);
    expect(events.mock.calls[0][0].containers).toHaveLength(6);
    stop();

    const [web] = await listContainers(LOCAL);
    const lines = vi.fn();
    const options = { follow: true, tail: 100, since: 123, timestamps: false };
    const stopLogs = streamContainerLogs(LOCAL, web.id, options, lines, ended);
    await settle();
    expect(lines.mock.calls[0][0]).toHaveLength(60);
    expect(ended).not.toHaveBeenCalled();
    stopLogs();
  });

  it("ends logs that are not followed, with the tail asked for", async () => {
    const [web] = await listContainers(LOCAL);
    const lines = vi.fn();
    const ended = vi.fn();
    const options = { follow: false, tail: 2, since: null, timestamps: true };
    streamContainerLogs(LOCAL, web.id, options, lines, ended);
    await settle();
    expect(lines.mock.calls[0][0].map((l: { text: string }) => l.text)).toEqual([
      "2026-01-15T11:58:00.000Z warning: slow query on orders (812ms)",
      "2026-01-15T11:59:00.000Z GET /products/42 200 9ms",
    ]);
    expect(ended).toHaveBeenCalledWith(null);
  });

  it("sends a history of stats", async () => {
    const [web] = await listContainers(LOCAL);
    const samples = vi.fn();
    const stop = streamContainerStats(LOCAL, web.id, samples, vi.fn());
    await settle();
    expect(samples).toHaveBeenCalledTimes(60);
    stop();
  });

  it("opens a terminal that echoes until it is closed", async () => {
    const [web] = await listContainers(LOCAL);
    const output: string[] = [];
    const exec = openExec(
      LOCAL,
      web.id,
      { command: ["/bin/sh"], user: null, cols: 80, rows: 24 },
      { onOutput: (text) => output.push(text), onExit: vi.fn(), onEnd: vi.fn() },
    );
    await settle();
    exec.write("ls\r");
    await settle();
    exec.close();
    expect(output[0]).toContain("Demo terminal of shop-web-1 (/bin/sh)");
    expect(output[1]).toBe("ls\r\n/ # ");
  });

  it("keeps preferences in memory and picks the sample Compose file", async () => {
    await tauriPersistence().save({ manual: [LOCAL], active: "manual:Docker Engine" });
    expect((await tauriPersistence().load()).active).toBe("manual:Docker Engine");
    expect(await pickFile("Compose file", ["yml", "yaml"])).toBe(COMPOSE_FILE);
    expect(await pickFile("Env file")).toBeNull();
  });

  it("records a command without an answer in window.__demoFailures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(createDemoBackend().invoke("volumes_remove")).rejects.toThrow("volumes_remove");
    await expect(createDemoBackend().invoke("toString")).rejects.toThrow("toString");
    expect(window.__demoFailures).toEqual(["volumes_remove", "toString"]);
  });

  it("answers every Tauri command except those that change the engine", () => {
    const rust = readFileSync("src-tauri/src/lib.rs", "utf8");
    const list = /generate_handler!\[([^\]]*)\]/.exec(rust)![1];
    const commands = list
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean)
      .sort();
    expect([...createDemoBackend().commands(), ...NOT_IN_DEMO].sort()).toEqual(commands);
  });
});

describe("demo build", () => {
  const json = (file: string) =>
    JSON.parse(readFileSync(file, "utf8").replace(/^\/\*.*\*\/$/gm, ""));

  it("is the only build that sees the demo code", () => {
    const { build, serve } = json("angular.json").projects.gantry.architect;
    expect(build.configurations.demo.tsConfig).toBe("tsconfig.demo.json");
    // Never the folder Tauri bundles.
    expect(build.configurations.demo.outputPath).toBe("dist/gantry-demo");
    expect(serve.configurations.demo.buildTarget).toBe("gantry:build:demo");
    expect(build.options.tsConfig).toBe("tsconfig.app.json");
    expect(json("tsconfig.app.json").exclude).toContain("src/demo/**");
    expect(json("tsconfig.app.json").compilerOptions.paths).toBeUndefined();
  });

  it("is not imported by the app", () => {
    const sources = readdirSync("src/app", { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".spec.ts"))
      .map((f) => `src/app/${f}`)
      .concat("src/main.ts");
    const importing = sources.filter((f) => /["'][./]*\/demo\//.test(readFileSync(f, "utf8")));
    expect(importing).toEqual([]);
  });
});
