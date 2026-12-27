// Tests for the recording formats the server accepts (WebM, MP4/M4A, WAV) and
// for the demo tone the TTS route returns without a key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectAudioFormat } from "../lib/audio-format";
import { demoToneWavBase64 } from "../lib/demo-audio";

// A fake file that starts with the given bytes, padded to a size.
function withBytes(start: number[], at: number, size: number): Uint8Array {
  const buf = new Uint8Array(size);
  buf.set(start, at);
  return buf;
}
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

test("WebM (as Chrome records it) is accepted", () => {
  const f = detectAudioFormat(withBytes([0x1a, 0x45, 0xdf, 0xa3], 0, 2000));
  assert.deepEqual(f, { ext: "webm", mime: "audio/webm" });
});

test("MP4 and M4A (as iPhone Safari records it) are accepted", () => {
  const f = detectAudioFormat(withBytes([0, 0, 0, 0x20, ...ascii("ftypM4A ")], 0, 2000));
  assert.deepEqual(f, { ext: "mp4", mime: "audio/mp4" });
});

test("WAV is accepted", () => {
  const f = detectAudioFormat(withBytes([...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WAVE")], 0, 2000));
  assert.deepEqual(f, { ext: "wav", mime: "audio/wav" });
});

test("MP3, OGG and unknown bytes are refused", () => {
  assert.equal(detectAudioFormat(withBytes(ascii("ID3"), 0, 2000)), null);
  assert.equal(detectAudioFormat(withBytes(ascii("OggS"), 0, 2000)), null);
  assert.equal(detectAudioFormat(withBytes([1, 2, 3], 0, 2000)), null);
  assert.equal(detectAudioFormat(new Uint8Array(4)), null);
});

test("the demo tone is a readable WAV of the expected length", () => {
  const bytes = new Uint8Array(Buffer.from(demoToneWavBase64(), "base64"));
  assert.deepEqual(detectAudioFormat(bytes), { ext: "wav", mime: "audio/wav" });
  const view = new DataView(bytes.buffer);
  assert.equal(view.getUint32(40, true), 16000 * 0.6 * 2); // data size
  assert.equal(bytes.length, 44 + 16000 * 0.6 * 2);
});
