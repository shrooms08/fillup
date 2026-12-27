// Calls from the browser to the app's own Sarvam proxy routes (/api/stt, /api/chat,
// /api/tts), with a time limit, so a slow Sarvam answer ends in a clear message
// instead of waiting forever.
//
// Test hook: add ?simulate=stt-fail (or stt-timeout, chat-fail, chat-timeout,
// tts-fail, tts-timeout) to the Fill page address to force that failure. For a
// simulated failure the Sarvam route is not called at all.

export type ProxyKind = "stt" | "chat" | "tts";

const FAULTS = [
  "stt-fail",
  "stt-timeout",
  "chat-fail",
  "chat-timeout",
  "tts-fail",
  "tts-timeout",
] as const;
export type SimulatedFault = (typeof FAULTS)[number];

// Longest wait for each call. Speech to text takes longest (a recording of up to 25 seconds).
export const TIMEOUTS_MS: Record<ProxyKind, number> = { stt: 45_000, chat: 25_000, tts: 20_000 };

const SIMULATED_WAIT_MS = 1500;
export const SIMULATED_FAIL_MESSAGE = "Simulated failure for testing. Sarvam did not answer.";

export class CallTimeoutError extends Error {
  constructor() {
    super("The answer service took too long.");
    this.name = "CallTimeoutError";
  }
}

// The fault asked for in the page address, or null.
export function simulatedFault(): SimulatedFault | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("simulate");
  return FAULTS.find((f) => f === value) ?? null;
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
  const fault = simulatedFault();
  const controller = new AbortController();
  const wait = fault === `${kind}-timeout` ? SIMULATED_WAIT_MS : limitMs;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new CallTimeoutError());
    }, wait);
  });

  const work = (async () => {
    if (fault === `${kind}-fail`) {
      const fake = new Response(JSON.stringify({ error: SIMULATED_FAIL_MESSAGE }), {
        status: 502,
        headers: { "Content-Type": "application/json" },
      });
      return read(fake);
    }
    if (fault === `${kind}-timeout`) {
      // Wait until the time limit aborts this call, as a slow Sarvam answer would.
      await new Promise<never>((_, reject) =>
        controller.signal.addEventListener("abort", () => reject(new Error("aborted"))),
      );
    }
    const res = await fetch(url, { ...init, signal: controller.signal });
    return read(res);
  })();

  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}
