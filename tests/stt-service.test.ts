// Tests for the STT path with a fake Sarvam client: the mode each call uses,
// the bytes sent unconverted, and the "too long" answer when Sarvam rejects a recording.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { SarvamAIClient } from "sarvamai";
import { transcribeAnswer, sttFailure, TOO_LONG_MESSAGE, OTHER_FAILED_MESSAGE } from "../lib/stt-service";
import { SARVAM_MODELS } from "../lib/sarvam-config";

type Call = { file: File; model: string; mode: string; language_code: string };

// A fake client. If rejectWith is set, every transcribe call throws that error.
function fakeClient(rejectWith?: { statusCode: number }) {
  const calls: Call[] = [];
  const client = {
    speechToText: {
      transcribe: async (req: Call) => {
        calls.push({ file: req.file, model: req.model, mode: req.mode, language_code: req.language_code });
        if (rejectWith) {
          throw Object.assign(new Error("Sarvam rejected the request"), rejectWith);
        }
        return {
          transcript: req.mode === "translate" ? "My name is Priya" : "मेरा नाम प्रिया है",
          language_code: "hi-IN",
        };
      },
    },
  } as unknown as SarvamAIClient;
  return { client, calls };
}

const bytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]);
const webm = { ext: "webm" as const, mime: "audio/webm" };

test("both modes are sent: transcribe for the original, translate for English", async () => {
  const { client, calls } = fakeClient();
  const out = await transcribeAnswer(client, { bytes, format: webm, wantOriginal: true, wantEnglish: true });
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.original, "मेरा नाम प्रिया है");
    assert.equal(out.english, "My name is Priya");
  }
  assert.deepEqual(calls.map((c) => c.mode).sort(), ["transcribe", "translate"]);
  for (const c of calls) assert.equal(c.model, SARVAM_MODELS.stt);
});

test("a single mode makes a single call", async () => {
  const { client, calls } = fakeClient();
  await transcribeAnswer(client, { bytes, format: webm, wantOriginal: false, wantEnglish: true });
  assert.deepEqual(calls.map((c) => c.mode), ["translate"]);
});

test("the language code from the Start screen (hi-IN) reaches both STT calls", async () => {
  const { client, calls } = fakeClient();
  await transcribeAnswer(client, {
    bytes,
    format: webm,
    wantOriginal: true,
    wantEnglish: true,
    languageCode: "hi-IN",
  });
  assert.equal(calls.length, 2);
  for (const c of calls) assert.equal(c.language_code, "hi-IN");
});

test("without a language code, Sarvam is asked to detect it", async () => {
  const { client, calls } = fakeClient();
  await transcribeAnswer(client, { bytes, format: webm, wantOriginal: false, wantEnglish: true });
  assert.equal(calls[0].language_code, "unknown");
});

test("the recording is passed on unconverted, with a name and type that match its format", async () => {
  const { client, calls } = fakeClient();
  await transcribeAnswer(client, {
    bytes,
    format: { ext: "mp4", mime: "audio/mp4" },
    wantOriginal: true,
    wantEnglish: false,
  });
  const file = calls[0].file;
  assert.equal(file.name, "answer.mp4");
  assert.equal(file.type, "audio/mp4");
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
});

test("when Sarvam says the recording is too large, the answer is the 'too long' message", async () => {
  const { client } = fakeClient({ statusCode: 413 });
  const out = await transcribeAnswer(client, { bytes, format: webm, wantOriginal: true, wantEnglish: true });
  assert.equal(out.ok, false);
  if (!out.ok) {
    assert.equal(out.status, 413);
    assert.equal(out.message, "That was too long, please try a shorter answer.");
    assert.equal(out.message, TOO_LONG_MESSAGE);
  }
});

test("a 400 or 422 that names the length is the 'too long' message", async () => {
  for (const statusCode of [400, 422]) {
    const err = Object.assign(new Error("Audio duration exceeds 30 seconds"), { statusCode });
    const out = sttFailure(err);
    assert.equal(out.status, 413);
    assert.equal(out.message, TOO_LONG_MESSAGE);
  }
});

test("any other error gets 'That didn't work, please try again.'", async () => {
  const cases = [
    { statusCode: 400, message: "Invalid language code" },
    { statusCode: 422, message: "Unsupported audio encoding" },
    { statusCode: 429, message: "Rate limit" },
    { statusCode: 403, message: "Forbidden" },
    { statusCode: 500, message: "Server error" },
  ];
  for (const c of cases) {
    const out = sttFailure(Object.assign(new Error(c.message), { statusCode: c.statusCode }));
    assert.equal(out.status, 502);
    assert.equal(out.message, "That didn't work, please try again.");
    assert.equal(out.message, OTHER_FAILED_MESSAGE);
  }
});
