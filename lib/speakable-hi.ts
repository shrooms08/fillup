// Prepares an answer to be SPOKEN in Hindi (sarvam-105b writes it, text to speech reads it).
// The form keeps the English answer; this text is only for sound. Pure functions.
import type { FieldKind } from "./sample-form";

type Kind = Exclude<FieldKind, "locked">;

const HOW: Record<Kind, string> = {
  name: "Spell the name by its sound in Devanagari script, as a Hindi speaker would say it.",
  date: "Say the date in Hindi words: the day, the month name in Hindi, and the year in Hindi words.",
  phone: "Say each digit in Hindi words, one after another, with no grouping.",
  id: "Say each letter and each digit in Hindi words, one after another.",
  text: "Translate job titles and other words into Hindi. Use Hindi words for numbers.",
  post: "Translate the job title into Hindi words, as a Hindi speaker would say it.",
};

export function speakableSystemPrompt(kind: Kind): string {
  return `You prepare one answer to be spoken aloud in Hindi by a voice. ${HOW[kind]} Write everything in Devanagari script only, with no English letters and no ASCII digits. Reply with only the spoken answer on one line, no quotes, no explanation. Reply UNCLEAR if there is nothing to say.`;
}

export function speakableUserMessage(value: string): string {
  return `Answer: "${value}"`;
}

// Reads the chat reply. Returns the Hindi text, or null when it is not usable
// (then the answer is read as it is, never guessed).
export function parseSpeakableReply(content: string): string | null {
  const line = content.split("\n").map((l) => l.trim()).find((l) => l.length > 0) ?? "";
  const cleaned = line.replace(/^["'`]+|["'`.]+$/g, "").trim();
  if (!cleaned || cleaned.length > 300) return null;
  if (/unclear/i.test(cleaned)) return null;
  if (!/[\u0900-\u097F]/.test(cleaned)) return null;
  if (/[A-Za-z0-9]/.test(cleaned)) return null;
  return cleaned;
}
