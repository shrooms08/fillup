// Browser recording helpers. The phone browser picks the format it can record
// (WebM on Chrome and Android, MP4 on Safari); the server then checks the bytes.

// The first recording format this browser supports, or undefined to use its default.
export function pickRecordingMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  // Older iPhone browsers have MediaRecorder but no isTypeSupported: use their default format.
  if (typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return options.find((mime) => MediaRecorder.isTypeSupported(mime));
}

// "audio/webm;codecs=opus" -> "audio/webm"
export function baseMimeType(mime: string): string {
  const base = mime.split(";")[0].trim();
  return base || "audio/webm";
}

// The file extension to send with the recording, matching its format.
export function fileExtensionFor(mime: string): "webm" | "mp4" | "wav" {
  const base = baseMimeType(mime);
  if (base.includes("mp4") || base.includes("m4a") || base.includes("aac")) return "mp4";
  if (base.includes("wav")) return "wav";
  return "webm";
}
