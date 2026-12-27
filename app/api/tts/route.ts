// POST /api/tts: text to speech with Sarvam bulbul:v4-flash.
// JSON body: { text?: string, language_code?: string }
// Returns { demo, audio_base64, mime_type, ... }. Audio is WAV.
import { NextResponse } from "next/server";
import { getSarvamClient } from "../../../lib/sarvam-server";
import {
  SARVAM_MODELS,
  DEFAULT_TTS_LANGUAGE,
  TTS_SPEAKER,
} from "../../../lib/sarvam-config";
import { DEMO_LABEL, DEMO_QUESTION_HI } from "../../../lib/demo-data";
import { demoToneWavBase64 } from "../../../lib/demo-audio";

export const runtime = "nodejs";

const MAX_TEXT_CHARS = 2500; // Sarvam's limit for this endpoint

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  let body: { text?: unknown; language_code?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return fail(400, "Send a JSON body with a 'text' field.");
  }

  const text =
    typeof body.text === "string" && body.text.trim() ? body.text.trim() : DEMO_QUESTION_HI;
  const language =
    typeof body.language_code === "string" && body.language_code
      ? body.language_code
      : DEFAULT_TTS_LANGUAGE;
  if (text.length > MAX_TEXT_CHARS) {
    return fail(413, `The text is too long. The limit is ${MAX_TEXT_CHARS} characters.`);
  }

  const client = getSarvamClient();
  if (!client) {
    // No key: a short made-up tone stands in for the speech. Marked as demo data.
    return NextResponse.json({
      demo: true,
      label: DEMO_LABEL,
      text,
      language_code: language,
      audio_base64: demoToneWavBase64(),
      mime_type: "audio/wav",
      model: SARVAM_MODELS.tts,
    });
  }

  try {
    const result = await client.textToSpeech.convert({
      text,
      // The SDK types this as a fixed list of language codes.
      language_code: language as Parameters<typeof client.textToSpeech.convert>[0]["language_code"],
      model: SARVAM_MODELS.tts,
      speaker: TTS_SPEAKER,
    });
    const audio = result.audios?.[0];
    if (!audio) {
      return fail(502, "Sarvam returned no audio. Please try again.");
    }
    return NextResponse.json({
      demo: false,
      text,
      language_code: language,
      audio_base64: audio,
      mime_type: "audio/wav",
      model: SARVAM_MODELS.tts,
    });
  } catch (err) {
    console.error("TTS call failed:", err instanceof Error ? err.message : err);
    return fail(502, "Sarvam could not make the audio. Please try again.");
  }
}
