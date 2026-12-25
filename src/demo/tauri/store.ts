// Stands in for `@tauri-apps/plugin-store` in the demo build (tsconfig.demo.json): kept in
// memory, so a reload starts from the sample again.
const files = new Map<string, Map<string, unknown>>();

export function load(file: string, _options?: object) {
  let values = files.get(file);
  if (!values) files.set(file, (values = new Map()));
  const store = values;
  return Promise.resolve({
    get: <T>(key: string) => Promise.resolve(structuredClone(store.get(key)) as T | undefined),
    set: (key: string, value: unknown) => {
      store.set(key, structuredClone(value));
      return Promise.resolve();
    },
    save: () => Promise.resolve(),
  });
}
