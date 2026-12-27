// Sarvam model names and limits, in one place.
//
// What was checked: the model names and the TTS speaker against the installed
// sarvamai npm package 1.1.25 type files and the build brief. The live Sarvam
// docs (docs.sarvam.ai) are NOT checked yet: the docs address is not a brief
// resource, so they could not be opened. Until DOCS_CHECK.status is "checked",
// treat these names as pending the docs check.

export const SARVAM_MODELS = {
  // Speech to text: "transcribe" (original language) and "translate" (English).
  stt: "saaras:v4",
  // Text to speech.
  tts: "bulbul:v4-flash",
  // Chat, used to turn a spoken answer into the right format for a box.
  chat: "sarvam-105b",
} as const;

// bulbul:v4-flash needs a persona voice ID (the v3 default is not valid for it).
export const TTS_SPEAKER = "simran_en_customer";

// Sarvam refuses recordings longer than 30 seconds. The server does not measure
// length; the browser stops each recording at 25 seconds (MAX_BROWSER_SECONDS).
export const MAX_RECORDING_SECONDS = 30;
export const MAX_BROWSER_SECONDS = 25;

// Size cap only, in bytes, so a huge upload is refused before it is read into
// memory. It is not a length check.
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

// Recording formats accepted and passed on unconverted: see lib/audio-format.ts
// (WebM, MP4/M4A and WAV).

// Status of the model-name check against the live Sarvam docs (docs.sarvam.ai).
// Stays "pending" until the docs have been opened; then set "checked" and the date.
export const DOCS_CHECK: { status: "pending" | "checked"; checkedOn: string | null } = {
  status: "pending",
  checkedOn: null,
};

// Default TTS voice and language for Hindi questions.
export const DEFAULT_TTS_LANGUAGE = "hi-IN";
