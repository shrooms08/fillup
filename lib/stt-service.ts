// Sends one recording to Sarvam speech to text (saaras:v4), server side only.
// "transcribe" gives the original language; "translate" gives English.
import type { SarvamAIClient } from "sarvamai";
import { SARVAM_MODELS } from "./sarvam-config";
import type { AudioFormat } from "./audio-format";

export const TOO_LONG_MESSAGE = "That was too long, please try a shorter answer.";
export const PROCESS_FAILED_MESSAGE = "Sarvam could not process this recording. Please try again.";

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
// Rejections of the recording itself (400, 413, 422) mean it was too long.
// The raw error is logged on the server only.
export function sttFailure(err: unknown): { status: number; message: string } {
  const status = (err as { statusCode?: unknown } | null)?.statusCode;
  const msg = err instanceof Error ? err.message : String(err);
  console.error("STT call failed:", status, msg);
  if (status === 429) {
    return { status: 502, message: "Sarvam is busy right now (rate limit). Please wait a minute and try again." };
  }
  if (status === 402 || status === 403) {
    return { status: 502, message: "Sarvam's usage limit has been reached for now. Please try again later." };
  }
  if (status === 400 || status === 413 || status === 422) {
    return { status: 413, message: TOO_LONG_MESSAGE };
  }
  return { status: 502, message: PROCESS_FAILED_MESSAGE };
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
