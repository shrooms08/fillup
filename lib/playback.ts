// True when the browser refused to play sound until the person taps (common on iPhone).
export function isBlockedPlayback(err: unknown): boolean {
  return typeof DOMException !== "undefined" && err instanceof DOMException && err.name === "NotAllowedError";
}
