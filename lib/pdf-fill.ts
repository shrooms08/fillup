// Which values go into which PDF box. Pure functions: no file access here.
// Signature and declaration are never filled: they are not in this map at all.
import { ASKED_FIELDS } from "./sample-form";

export const SAMPLE_PDF_PATH = "public/forms/sample-job-application.pdf";
export const MAX_VALUE_CHARS = 120;

// The PDF text box name for each asked field is the field id (see scripts/make-sample-form.mjs).
export function pdfValues(answers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of ASKED_FIELDS) {
    const raw = answers[field.id];
    out[field.id] = typeof raw === "string" ? raw.trim() : "";
  }
  return out;
}

// Checks the request body from the browser. Returns the answers, or an error message.
export function parseAnswers(body: unknown): { answers: Record<string, string> } | { error: string } {
  if (!body || typeof body !== "object" || !("answers" in body)) {
    return { error: "Send the answers as JSON with an 'answers' object." };
  }
  const raw = (body as { answers: unknown }).answers;
  if (!raw || typeof raw !== "object") return { error: "The answers are missing." };
  const answers: Record<string, string> = {};
  for (const field of ASKED_FIELDS) {
    const value = (raw as Record<string, unknown>)[field.id];
    if (value === undefined || value === null) {
      answers[field.id] = "";
      continue;
    }
    if (typeof value !== "string") return { error: `The answer for ${field.label} must be text.` };
    if (value.length > MAX_VALUE_CHARS) return { error: `The answer for ${field.label} is too long.` };
    answers[field.id] = value;
  }
  return { answers };
}
