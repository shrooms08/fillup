// Plain messages for microphone, recording and answer-service failures.
// Every message ends with the retry in words, and says that earlier answers are kept.

export const MIC_BLOCKED_NOTICE =
  "The microphone is blocked for this page, so nothing can be recorded. To allow it, open this site's settings in your browser (the lock or settings icon beside the web address), set Microphone to Allow, then tap Try again.";
export const MIC_MISSING_NOTICE =
  "No microphone was found on this device. Use a phone or computer with a microphone, then tap Try again.";
export const MIC_BUSY_NOTICE =
  "The microphone could not start. Close other apps or tabs that are using it, then tap Try again.";
export const BROWSER_NO_RECORD_NOTICE =
  "This browser cannot record here. Open this page over https in Chrome or Safari, then tap Try again.";
export const RECORDING_FAILED_NOTICE =
  "The recording stopped unexpectedly. Tap Try again and speak your answer.";
export const EMPTY_RECORDING_NOTICE =
  "Nothing was recorded. Tap Try again and speak your answer.";
export const STT_TIMEOUT_NOTICE =
  "Sarvam is taking too long to answer. Tap Try again. Your earlier answers are kept.";
export const NETWORK_NOTICE =
  "No connection to the answer service. Check the connection, then tap Try again. Your earlier answers are kept.";
export const STT_FAILED_NOTICE =
  "Sarvam could not hear that answer. Tap Try again. Your earlier answers are kept.";

// The message for a getUserMedia error (permission, no device, device busy).
export function micErrorNotice(err: unknown): string {
  const name = typeof err === "object" && err !== null && "name" in err ? String(err.name) : "";
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
    return MIC_BLOCKED_NOTICE;
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return MIC_MISSING_NOTICE;
  return MIC_BUSY_NOTICE;
}

// Statuses that mean the recording itself must be made again (it was too long,
// in a format Sarvam or the server refuses, or empty). Other failures can resend the same recording.
export function needsNewRecording(status: number): boolean {
  return status === 400 || status === 413 || status === 415;
}
