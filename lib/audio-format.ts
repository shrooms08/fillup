// Recognises the recording formats phones and browsers make, from the first
// bytes of the file (not from the client's claimed type). The file is passed on
// to Sarvam unchanged; the server does not convert it or measure its length.
// Sarvam's own limit (30 seconds) decides whether a recording is too long.

export type AudioFormat = {
  ext: "webm" | "mp4" | "wav";
  mime: string;
};

const WEBM_MAGIC = [0x1a, 0x45, 0xdf, 0xa3]; // EBML header, used by WebM

// Returns the format, or null when the bytes are not WebM, MP4/M4A or WAV.
export function detectAudioFormat(bytes: Uint8Array): AudioFormat | null {
  if (bytes.length < 12) return null;
  const text = (start: number, len: number) =>
    String.fromCharCode(...bytes.slice(start, start + len));

  if (text(0, 4) === "RIFF" && text(8, 4) === "WAVE") {
    return { ext: "wav", mime: "audio/wav" };
  }
  if (WEBM_MAGIC.every((b, i) => bytes[i] === b)) {
    return { ext: "webm", mime: "audio/webm" };
  }
  // MP4 and M4A files have "ftyp" at byte 4.
  if (text(4, 4) === "ftyp") {
    return { ext: "mp4", mime: "audio/mp4" };
  }
  return null;
}
