// POST /api/stt: speech to text with Sarvam saaras:v4.
// Form fields:
//   file   the recording: WebM, MP4/M4A or WAV, sent on unconverted. The server
//          does not measure its length; Sarvam refuses recordings over 30 seconds
//          and that refusal is shown as "That was too long, please try a shorter answer."
//   mode   "transcribe" (original language), "translate" (English), or left out for both
//   language_code  "hi-IN" (or another xx-IN code); left out means Sarvam detects it
import { NextResponse } from "next/server";
import { getSarvamClient } from "../../../lib/sarvam-server";
import { SARVAM_MODELS, MAX_UPLOAD_BYTES } from "../../../lib/sarvam-config";
import { DEMO_ANSWER_EN, DEMO_ANSWER_HI, DEMO_LABEL } from "../../../lib/demo-data";
import { detectAudioFormat } from "../../../lib/audio-format";
import { transcribeAnswer, TOO_LONG_MESSAGE } from "../../../lib/stt-service";

export const runtime = "nodejs";

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Send the recording as form data with a 'file' field.");
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return fail(400, "No recording was received. Please record your answer again.");
  }
  // A size cap only, to refuse huge uploads before they are read into memory.
  if (file.size > MAX_UPLOAD_BYTES) {
    return fail(413, TOO_LONG_MESSAGE);
  }

  const modeField = form.get("mode");
  if (modeField !== null && modeField !== "transcribe" && modeField !== "translate") {
    return fail(400, "mode must be 'transcribe' or 'translate'.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detectAudioFormat(bytes);
  if (!format) {
    return fail(
      415,
      "This recording format is not supported. Please record your answer again (WebM, MP4 or WAV).",
    );
  }

  const wantOriginal = modeField !== "translate";
  const wantEnglish = modeField !== "transcribe";

  // The language the person speaks, e.g. "hi-IN". Left out: Sarvam detects it.
  const languageField = form.get("language_code");
  const languageCode = typeof languageField === "string" && languageField ? languageField : "unknown";
  if (languageCode !== "unknown" && !/^[a-z]{2}-IN$/.test(languageCode)) {
    return fail(400, "language_code must look like 'hi-IN'.");
  }

  const client = getSarvamClient();
  if (!client) {
    // No key: return made-up demo text, clearly labelled.
    return NextResponse.json({
      demo: true,
      label: DEMO_LABEL,
      original: wantOriginal ? DEMO_ANSWER_HI : null,
      english: wantEnglish ? DEMO_ANSWER_EN : null,
      language_code: languageCode,
      model: SARVAM_MODELS.stt,
    });
  }

  const outcome = await transcribeAnswer(client, {
    bytes,
    format,
    wantOriginal,
    wantEnglish,
    languageCode,
  });
  if (!outcome.ok) {
    return fail(outcome.status, outcome.message);
  }
  return NextResponse.json({
    demo: false,
    original: outcome.original,
    english: outcome.english,
    language_code: outcome.language_code,
    model: SARVAM_MODELS.stt,
  });
}
