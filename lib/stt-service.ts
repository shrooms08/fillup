// Sends one recording to Sarvam speech to text (saaras:v4), server side only.
// "transcribe" gives the original language; "translate" gives English.
import type { SarvamAIClient } from "sarvamai";
import { SARVAM_MODELS } from "./sarvam-config";
import type { AudioFormat } from "./audio-format";

export const TOO_LONG_MESSAGE = "That was too long, please try a shorter answer.";
export const OTHER_FAILED_MESSAGE = "That didn't work, please try again.";

// Words in Sarvam's error that say the recording's length is the problem.
const LENGTH_WORDS = /too long|too large|length|duration|seconds|exceed/i;

export type SttOutcome =
  | { ok: true; original: string | null; english: string | null; language_code: string | null }
  | { ok: false; status: number; message: string };

export type SttInput = {
  bytes: Uint8Array<ArrayBuffer>;
  format: AudioFormat;
  wantOriginal: boolean;
  wantEnglish: boolean;
  // BCP-47 code such as "hi-IN", or "unknown" to let Sarvam detect it.
  languageCode?: string;
};

// Turns an error from the Sarvam SDK into the answer the browser gets.
// Only an error about the recording's length gets the "too long" message (413 when
// the body is too large, or a 400/422 whose text names the length). Every other
// error gets the plain "didn't work" message. The raw error is logged on the server only.
export function sttFailure(err: unknown): { status: number; message: string } {
  const status = (err as { statusCode?: unknown } | null)?.statusCode;
  const msg = err instanceof Error ? err.message : String(err);
  const body = (err as { body?: unknown } | null)?.body;
  const bodyText = body === undefined ? "" : JSON.stringify(body);
  console.error("STT call failed:", status, msg, bodyText);
  const lengthProblem =
    status === 413 ||
    ((status === 400 || status === 422) && LENGTH_WORDS.test(`${msg} ${bodyText}`));
  if (lengthProblem) {
    return { status: 413, message: TOO_LONG_MESSAGE };
  }
  return { status: 502, message: OTHER_FAILED_MESSAGE };
}

export async function transcribeAnswer(
  client: SarvamAIClient,
  input: SttInput,
): Promise<SttOutcome> {
  const { bytes, format, wantOriginal, wantEnglish } = input;
  // The SDK types language_code as a fixed list; the route has checked the value.
  const languageCode = (input.languageCode ?? "unknown") as Parameters<
    SarvamAIClient["speechToText"]["transcribe"]
  >[0]["language_code"];

  // The same bytes go to Sarvam unconverted, under a file name that matches the format.
  const run = (mode: "transcribe" | "translate") => {
    const file = new File([new Uint8Array(bytes)], `answer.${format.ext}`, { type: format.mime });
    return client.speechToText.transcribe({
      file,
      model: SARVAM_MODELS.stt,
      mode,
      language_code: languageCode,
    });
  };

  try {
    const [original, english] = await Promise.all([
      wantOriginal ? run("transcribe") : null,
      wantEnglish ? run("translate") : null,
    ]);
    return {
      ok: true,
      original: original?.transcript ?? null,
      english: english?.transcript ?? null,
      language_code: original?.language_code ?? english?.language_code ?? null,
    };
  } catch (err) {
    return { ok: false, ...sttFailure(err) };
  }
}
