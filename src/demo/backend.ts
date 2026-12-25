// The in-memory stand-in for the Tauri backend (#246): an answer per command and a `Channel`
// stand-in. A command without an answer is recorded in `window.__demoFailures`.

/** Gets the arguments of the call. */
export type Answer = (args: Record<string, unknown>) => unknown;

declare global {
  interface Window {
    __demoFailures?: string[];
  }
}

/** Stand-in for Tauri's `Channel`: the backend pushes messages through `send`. */
export class DemoChannel<T = unknown> {
  onmessage: (message: T) => void = () => {};
  send(message: T): void {
    this.onmessage(message);
  }
}

export class UnansweredCommandError extends Error {
  constructor(readonly command: string) {
    super(`The demo has no answer for the command "${command}".`);
  }
}

export class DemoBackend {
  constructor(private readonly answers: Readonly<Record<string, Answer>>) {}

  /** The commands that have an answer. */
  commands(): string[] {
    return Object.keys(this.answers).sort();
  }

  /** Answers asynchronously, like IPC; data is copied so that the app cannot change the sample. */
  async invoke<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
    await Promise.resolve();
    if (!Object.hasOwn(this.answers, command)) {
      (globalThis.window.__demoFailures ??= []).push(command);
      console.error(new UnansweredCommandError(command).message);
      throw new UnansweredCommandError(command);
    }
    const value = await this.answers[command](args);
    return (value === undefined ? value : structuredClone(value)) as T;
  }
}
