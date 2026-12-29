// Stands in for `@tauri-apps/plugin-dialog` in the demo build (tsconfig.demo.json).
import { COMPOSE_FILE } from "../data";

/** A browser has no path to hand out: a Compose file picker gets the sample one, others cancel. */
export function open(options?: {
  title?: string;
  multiple?: boolean;
  directory?: boolean;
  filters?: { name: string; extensions: string[] }[];
}): Promise<string | null> {
  const compose = options?.filters?.some((f) => f.extensions.includes("yaml")) ?? false;
  return Promise.resolve(compose ? COMPOSE_FILE : null);
}
