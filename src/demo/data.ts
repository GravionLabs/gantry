// The sample data of the demo (#246). Everything is derived from one fixed clock and fixed
// numbers, so two runs render the same.
import type {
  CleanupCategory,
  CleanupPreview,
  Container,
  ContainerDetails,
  ContextList,
  DetectedEngine,
  Endpoint,
  EngineInfo,
  Image,
  LogLine,
  Network,
  Stack,
  StatsSample,
  SystemOverview,
  Volume,
} from "../app/core/bindings";

/** The fixed "now" of the demo: 2026-01-15 12:00:00 UTC. */
export const DEMO_NOW = Date.UTC(2026, 0, 15, 12) / 1000;

const HOUR = 3600;
const DAY = 24 * HOUR;
const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
/** A 64 digit id that repeats a readable hex seed. */
const id = (seed: string) => seed.repeat(64).slice(0, 64);

export const ENGINE: EngineInfo = {
  version: "29.1.3",
  apiVersion: "1.52",
  os: "linux",
  arch: "amd64",
};

const endpoint = (name: string, kind: Endpoint["kind"], address: string, readOnly: boolean) => ({
  name,
  kind,
  address,
  tls: null,
  skipTlsVerify: false,
  readOnly,
});

export const LOCAL = endpoint("Docker Engine", "unix", "unix:///var/run/docker.sock", false);
/** The remote host, imported as a Docker context. */
export const REMOTE = endpoint("build-server", "ssh", "ssh://deploy@build.example.com", true);

export const DETECTED: DetectedEngine[] = [
  { source: "Docker Engine", endpoint: LOCAL, status: { state: "reachable", info: ENGINE } },
];

export const CONTEXTS: ContextList = { contexts: [REMOTE], current: "default", warnings: [] };

interface ImageSeed {
  readonly hex: string;
  readonly reference: string | null;
  readonly size: number;
  readonly age: number;
}

const IMAGE_SEEDS: readonly ImageSeed[] = [
  { hex: "a1f3", reference: "nginx:1.29-alpine", size: 52 * MIB, age: 20 * DAY },
  { hex: "b2e4", reference: "registry.example.com/shop/api:2.4.1", size: 214 * MIB, age: 3 * DAY },
  {
    hex: "c3d5",
    reference: "registry.example.com/shop/worker:2.4.1",
    size: 188 * MIB,
    age: 3 * DAY,
  },
  { hex: "d4c6", reference: "postgres:18-alpine", size: 287 * MIB, age: 34 * DAY },
  { hex: "e5b7", reference: "redis:8-alpine", size: 61 * MIB, age: 41 * DAY },
  { hex: "f6a8", reference: "alpine:3.23", size: 8 * MIB, age: 60 * DAY },
  { hex: "0799", reference: null, size: 209 * MIB, age: 9 * DAY },
];

const imageId = (hex: string) => `sha256:${id(hex)}`;

interface ContainerSeed {
  readonly hex: string;
  readonly name: string;
  readonly image: string;
  readonly project: string | null;
  readonly service: string;
  readonly state: Container["state"];
  readonly health: Container["health"];
  readonly status: string;
  /** `[container port, published port]`. */
  readonly ports: readonly (readonly [number, number | null])[];
  readonly age: number;
  readonly command: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly volume: readonly [string, string] | null;
  readonly networks: readonly string[];
}

const SEEDS: readonly ContainerSeed[] = [
  {
    hex: "11aa",
    name: "shop-web-1",
    image: "nginx:1.29-alpine",
    project: "shop",
    service: "web",
    state: "running",
    health: "healthy",
    status: "Up 2 days (healthy)",
    ports: [[80, 8080]],
    age: 2 * DAY,
    command: ["nginx", "-g", "daemon off;"],
    env: { NGINX_HOST: "shop.example.com" },
    volume: null,
    networks: ["shop_default"],
  },
  {
    hex: "22bb",
    name: "shop-api-1",
    image: "registry.example.com/shop/api:2.4.1",
    project: "shop",
    service: "api",
    state: "running",
    health: "healthy",
    status: "Up 2 days (healthy)",
    ports: [[3000, 3000]],
    age: 2 * DAY,
    command: ["node", "server.js"],
    env: { NODE_ENV: "production", DATABASE_HOST: "db", API_TOKEN: "demo-token" },
    volume: null,
    networks: ["shop_default"],
  },
  {
    hex: "33cc",
    name: "shop-db-1",
    image: "postgres:18-alpine",
    project: "shop",
    service: "db",
    state: "running",
    health: "healthy",
    status: "Up 2 days (healthy)",
    ports: [[5432, null]],
    age: 2 * DAY,
    command: ["postgres"],
    env: { POSTGRES_DB: "shop", POSTGRES_PASSWORD: "demo-password" },
    volume: ["shop_db-data", "/var/lib/postgresql"],
    networks: ["shop_default"],
  },
  {
    hex: "44dd",
    name: "shop-worker-1",
    image: "registry.example.com/shop/worker:2.4.1",
    project: "shop",
    service: "worker",
    state: "exited",
    health: null,
    status: "Exited (1) 3 hours ago",
    ports: [],
    age: 2 * DAY,
    command: ["node", "worker.js"],
    env: { NODE_ENV: "production", QUEUE_HOST: "redis-cache" },
    volume: null,
    networks: ["shop_default"],
  },
  {
    hex: "55ee",
    name: "redis-cache",
    image: "redis:8-alpine",
    project: null,
    service: "redis-cache",
    state: "running",
    health: null,
    status: "Up 5 days",
    ports: [[6379, 6379]],
    age: 5 * DAY,
    command: ["redis-server"],
    env: {},
    volume: ["redis-data", "/data"],
    networks: ["bridge"],
  },
  {
    hex: "66ff",
    name: "db-migration",
    image: "postgres:18-alpine",
    project: null,
    service: "db-migration",
    state: "exited",
    health: null,
    status: "Exited (0) 6 days ago",
    ports: [],
    age: 6 * DAY,
    command: ["psql", "-f", "/migrations/042.sql"],
    env: { PGHOST: "db" },
    volume: null,
    networks: ["bridge"],
  },
];

const WORKING_DIR = "/home/demo/projects/shop";
export const COMPOSE_FILE = `${WORKING_DIR}/compose.yaml`;

export const COMPOSE_PREVIEW = `services:
  web:
    image: nginx:1.29-alpine
    ports:
      - "8080:80"
  api:
    image: registry.example.com/shop/api:2.4.1
    depends_on:
      - db
  worker:
    image: registry.example.com/shop/worker:2.4.1
  db:
    image: postgres:18-alpine
    volumes:
      - db-data:/var/lib/postgresql
volumes:
  db-data:
`;

const ports = (seed: ContainerSeed): Container["ports"] =>
  seed.ports.map(([privatePort, publicPort]) => ({
    ip: publicPort === null ? null : "0.0.0.0",
    privatePort,
    publicPort,
    protocol: "tcp",
  }));

export const CONTAINERS: Container[] = SEEDS.map((seed) => ({
  id: id(seed.hex),
  name: seed.name,
  image: seed.image,
  state: seed.state,
  health: seed.health,
  status: seed.status,
  ports: ports(seed),
  created: DEMO_NOW - seed.age,
  composeProject: seed.project,
}));

export const STACKS: Stack[] = [
  {
    name: "shop",
    workingDir: WORKING_DIR,
    configFiles: [COMPOSE_FILE],
    running: CONTAINERS.filter((c) => c.composeProject === "shop" && c.state === "running").length,
    total: CONTAINERS.filter((c) => c.composeProject === "shop").length,
    services: SEEDS.filter((s) => s.project === "shop")
      .map((s) => ({ name: s.service, containers: CONTAINERS.filter((c) => c.name === s.name) }))
      .sort((a, b) => a.name.localeCompare(b.name, "en")),
  },
];

export const IMAGES: Image[] = IMAGE_SEEDS.map(({ hex, reference, size, age }) => {
  const colon = reference?.lastIndexOf(":") ?? -1;
  return {
    id: imageId(hex),
    reference,
    repository: reference ? reference.slice(0, colon) : null,
    tag: reference ? reference.slice(colon + 1) : null,
    size,
    created: DEMO_NOW - age,
    containers: SEEDS.filter((s) => s.image === reference).length,
    dangling: reference === null,
  };
});

const volume = (name: string, size: number, age: number, project: string | null): Volume => ({
  name,
  driver: "local",
  mountpoint: `/var/lib/docker/volumes/${name}/_data`,
  size,
  created: iso(DEMO_NOW - age),
  labels: project ? [{ key: "com.docker.compose.project", value: project }] : [],
  containers: SEEDS.filter((s) => s.volume?.[0] === name).map((s) => s.name),
});

export const VOLUMES: Volume[] = [
  volume("shop_db-data", 1.4 * GIB, 34 * DAY, "shop"),
  volume("redis-data", 86 * MIB, 41 * DAY, null),
  volume("old-uploads", 320 * MIB, 90 * DAY, null),
];

const network = (
  hex: string,
  name: string,
  driver: string,
  subnets: string[],
  builtin: boolean,
): Network => ({
  id: id(hex),
  name,
  driver,
  scope: "local",
  subnets,
  containers: SEEDS.filter((s) => s.networks.includes(name)).map((s) => s.name),
  builtin,
});

export const NETWORKS: Network[] = [
  network("7a01", "bridge", "bridge", ["172.17.0.0/16"], true),
  network("7b02", "host", "host", [], true),
  network("7c03", "none", "null", [], true),
  network("7d04", "shop_default", "bridge", ["172.18.0.0/16"], false),
];

/** The details of a container by id or name; null when there is none. */
export function details(ref: string): ContainerDetails | null {
  const index = SEEDS.findIndex((s) => id(s.hex) === ref || s.name === ref);
  if (index < 0) return null;
  const seed = SEEDS[index];
  const container = CONTAINERS[index];
  const env = Object.entries(seed.env).map(([name, value]) => ({ name, value }));
  const labels = seed.project
    ? [
        { key: "com.docker.compose.project", value: seed.project },
        { key: "com.docker.compose.service", value: seed.service },
      ]
    : [];
  const image = IMAGES.find((i) => i.reference === seed.image)!;
  const up = seed.state === "running";
  const result: Omit<ContainerDetails, "raw"> = {
    id: container.id,
    name: seed.name,
    image: seed.image,
    imageId: image.id,
    state: seed.state,
    health: seed.health,
    created: iso(container.created),
    command: [...seed.command],
    entrypoint: ["docker-entrypoint.sh"],
    restartPolicy: { name: seed.project ? "unless-stopped" : "no", maxRetries: 0 },
    ports: container.ports,
    env,
    mounts: seed.volume
      ? [
          {
            kind: "volume",
            name: seed.volume[0],
            source: `/var/lib/docker/volumes/${seed.volume[0]}/_data`,
            destination: seed.volume[1],
            readWrite: true,
          },
        ]
      : [],
    networks: seed.networks.map((name) => {
      const net = NETWORKS.find((n) => n.name === name)!;
      const prefix = net.subnets[0].split(".").slice(0, 2).join(".");
      return {
        name,
        networkId: net.id,
        ipAddress: up ? `${prefix}.0.${index + 2}` : "",
        gateway: up ? `${prefix}.0.1` : "",
        macAddress: up ? `02:42:ac:11:00:0${index + 2}` : "",
        aliases: seed.project ? [seed.service] : [],
      };
    }),
    labels,
    composeProject: seed.project,
  };
  const raw = JSON.stringify(
    {
      Id: result.id,
      Name: `/${result.name}`,
      Created: result.created,
      State: { Status: result.state },
      Config: {
        Image: result.image,
        Cmd: result.command,
        Env: env.map((e) => `${e.name}=${e.value}`),
        Labels: Object.fromEntries(labels.map((l) => [l.key, l.value])),
      },
    },
    null,
    2,
  );
  return { ...result, raw };
}

const LOG_MESSAGES: readonly (readonly [LogLine["stream"], string])[] = [
  ["stdout", "server listening on port 3000"],
  ["stdout", "GET /health 200 2ms"],
  ["stdout", "GET /products 200 14ms"],
  ["stdout", "POST /cart 201 23ms"],
  ["stderr", "warning: slow query on orders (812ms)"],
  ["stdout", "GET /products/42 200 9ms"],
];

/** 60 log lines, one a minute up to the fixed clock. */
export function logLines(tail: number | null, timestamps: boolean): LogLine[] {
  const lines = Array.from({ length: 60 }, (_, i): LogLine => {
    const [stream, text] = LOG_MESSAGES[i % LOG_MESSAGES.length];
    const at = iso(DEMO_NOW - (60 - i) * 60);
    return { stream, text: timestamps ? `${at} ${text}` : text };
  });
  return tail === null ? lines : lines.slice(Math.max(0, lines.length - tail));
}

/** 60 stats readings of a container; the wave comes from whole numbers, not from chance. */
export function statsSamples(ref: string): StatsSample[] {
  const index = Math.max(
    0,
    CONTAINERS.findIndex((c) => c.id === ref),
  );
  return Array.from({ length: 60 }, (_, i) => {
    const wave = (i * (index + 3)) % 17;
    return {
      cpuPercent: 2 + index * 3 + wave / 2,
      memoryUsage: (64 + index * 48 + wave) * MIB,
      memoryLimit: 2 * GIB,
      networkRx: (index + 1) * MIB + i * 24_000 + wave * 900,
      networkTx: (index + 1) * MIB + i * 11_000 + wave * 500,
      blockRead: 12 * MIB + i * 4096,
      blockWrite: 3 * MIB + i * 8192 + wave * 1024,
    };
  });
}

const BUILD_CACHE_SIZE = 640 * MIB;

const sum = (values: readonly (number | null)[]) =>
  values.reduce<number>((total, v) => total + (v ?? 0), 0);

export function cleanupPreview(categories: readonly CleanupCategory[]): CleanupPreview[] {
  const stopped = CONTAINERS.filter((c) => c.state === "exited");
  const dangling = IMAGES.filter((i) => i.dangling);
  const unused = VOLUMES.filter((v) => v.containers.length === 0);
  const all: Record<CleanupCategory, CleanupPreview> = {
    containers: {
      category: "containers",
      count: stopped.length,
      names: stopped.map((c) => c.name),
      reclaimable: 4 * MIB,
    },
    images: {
      category: "images",
      count: dangling.length,
      names: dangling.map((i) => i.id),
      reclaimable: sum(dangling.map((i) => i.size)),
    },
    volumes: {
      category: "volumes",
      count: unused.length,
      names: unused.map((v) => v.name),
      reclaimable: sum(unused.map((v) => v.size)),
    },
    buildCache: { category: "buildCache", count: 14, names: [], reclaimable: BUILD_CACHE_SIZE },
  };
  return categories.map((c) => all[c]);
}

export function systemOverview(): SystemOverview {
  const free = cleanupPreview(["containers", "images", "volumes", "buildCache"]);
  const totals: Record<CleanupCategory, readonly [number, number, number]> = {
    containers: [
      CONTAINERS.length,
      CONTAINERS.filter((c) => c.state === "running").length,
      22 * MIB,
    ],
    images: [
      IMAGES.length,
      IMAGES.filter((i) => i.containers > 0).length,
      sum(IMAGES.map((i) => i.size)),
    ],
    volumes: [
      VOLUMES.length,
      VOLUMES.filter((v) => v.containers.length > 0).length,
      sum(VOLUMES.map((v) => v.size)),
    ],
    buildCache: [14, 0, BUILD_CACHE_SIZE],
  };
  return {
    engine: {
      version: ENGINE.version,
      apiVersion: ENGINE.apiVersion,
      os: "Ubuntu 26.04 LTS",
      arch: ENGINE.arch,
      cpus: 8,
      memory: 16 * GIB,
      storageDriver: "overlayfs",
    },
    usage: free.map(({ category, reclaimable }) => {
      const [totalCount, activeCount, size] = totals[category];
      return { category, totalCount, activeCount, size, reclaimable };
    }),
  };
}
