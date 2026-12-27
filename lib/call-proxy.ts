// Calls from the browser to the app's own Sarvam proxy routes (/api/stt, /api/chat,
// /api/tts), with a time limit, so a slow Sarvam answer ends in a clear message
// instead of waiting forever.

export type ProxyKind = "stt" | "chat" | "tts";

// Longest wait for each call. Speech to text takes longest (a recording of up to 25 seconds).
export const TIMEOUTS_MS: Record<ProxyKind, number> = { stt: 45_000, chat: 25_000, tts: 20_000 };

export class CallTimeoutError extends Error {
  constructor() {
    super("The answer service took too long.");
    this.name = "CallTimeoutError";
  }
}

// Runs one proxy call. `read` gets the response and reads its body, inside the
// time limit. Rejects with CallTimeoutError when the limit passes, or with the
// network error when the request fails.
export async function callProxy<T>(
  kind: ProxyKind,
  url: string,
  init: RequestInit,
  read: (res: Response) => Promise<T>,
  limitMs: number = TIMEOUTS_MS[kind],
): Promise<T> {
  const controller = new AbortController();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new CallTimeoutError());
    }, limitMs);
  });

  const work = (async () => {
    const res = await fetch(url, { ...init, signal: controller.signal });
    return read(res);
  })();

  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}
