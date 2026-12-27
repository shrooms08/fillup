// A short made-up WAV tone, returned by the TTS route in demo mode so the app
// has playable audio with no key. It is a plain tone, not Hindi speech: real
// Hindi questions need SARVAM_API_KEY. The response is marked as demo data.

const SAMPLE_RATE = 16000;
const SECONDS = 0.6;
const FREQ_HZ = 660;

export function demoToneWavBase64(): string {
  const samples = Math.round(SAMPLE_RATE * SECONDS);
  const dataSize = samples * 2; // 16-bit mono
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16); // fmt chunk size
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples; i++) {
    // Fade in and out so the tone does not click; quiet enough to be gentle.
    const edge = Math.min(i, samples - i) / (SAMPLE_RATE * 0.05);
    const envelope = Math.min(1, edge);
    const value = Math.sin((2 * Math.PI * FREQ_HZ * i) / SAMPLE_RATE) * envelope * 0.25;
    buf.writeInt16LE(Math.round(value * 32767), 44 + i * 2);
  }
  return buf.toString("base64");
}
