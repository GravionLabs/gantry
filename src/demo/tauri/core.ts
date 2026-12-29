// Stands in for `@tauri-apps/api/core` in the demo build (tsconfig.demo.json).
import { createDemoBackend } from "../answers";

export { DemoChannel as Channel } from "../backend";

const backend = createDemoBackend();

export function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return backend.invoke<T>(command, args);
}
