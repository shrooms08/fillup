// Turns a spoken answer into the format for one box, and checks the result.
// The chat step (sarvam-105b, via /api/chat) does the formatting. If the reply
// does not pass the check for the field, the answer is treated as unclear and
// the question is asked again. Nothing is guessed.
import type { FieldKind, SampleField } from "./sample-form";
import { toNameAnswer } from "./english-name";

export const UNCLEAR = "UNCLEAR";

type Kind = Exclude<FieldKind, "locked">;

const RULES: Record<Kind, string> = {
  name: "Reply with only the person's full name in English letters, Title Case, as it should be written on a form. Reply UNCLEAR if a full name is not clearly given.",
  date: "Reply with only the date of birth as DD/MM/YYYY (two digits for day, two for month, four for year). Reply UNCLEAR if the day, month or year is missing or not clear.",
  phone: "Reply with only the 10-digit Indian mobile number, digits only, no spaces or +91. Reply UNCLEAR if there are not exactly 10 digits that are clear.",
  id: "Reply with only the ID number exactly as spoken, capital letters and digits, no spaces. Reply UNCLEAR if it is not clear.",
  text: "Reply with only the answer in English, a few words, no full stop. Reply UNCLEAR if the answer is not clear.",
  post: 'Reply with only the job title in Title Case, for example "Security Guard" when the person says "I am applying for the job of a security guard". Never reply with a sentence: a reply that starts with "I am" or "I want" is not a job title. Reply UNCLEAR if no job title is clearly given.',
};

// Words that only appear in a sentence, never in a job title.
const SENTENCE_WORDS = new Set(["i", "am", "want", "applying", "apply", "for", "the", "of", "a", "an", "to", "is", "my"]);

// Job titles: one to four words, each starting with a capital letter.
export function toPostTitle(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(" ");
}

// The system instruction for the chat step, for one field.
export function chatSystemPrompt(kind: Kind): string {
  return `You fill one box on a form. ${RULES[kind]} Never add words, never guess.`;
}

// The user message: the English translation and the original-language text.
export function chatUserMessage(english: string | null, original: string | null): string {
  return `English translation: "${english ?? ""}"\nOriginal words: "${original ?? ""}"`;
}

// Reads the chat reply. Returns the value, or null if it is unclear or fails the check.
export function parseChatReply(kind: Kind, content: string): string | null {
  const firstLine = content.split("\n").map((l) => l.trim()).find((l) => l.length > 0) ?? "";
  if (!firstLine || /unclear/i.test(firstLine)) return null;
  let cleaned = firstLine.replace(/^["'`]+|["'`.]+$/g, "").trim();
  if (kind === "post") cleaned = toPostTitle(cleaned);
  return checkValue(kind, cleaned) ? cleaned : null;
}

// Checks a value against the field's format. Phone and date rules are strict.
export function checkValue(kind: Kind, value: string): boolean {
  switch (kind) {
    case "name":
      return /^[A-Za-z][A-Za-z .'-]{1,60}$/.test(value);
    case "date": {
      const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (!m) return false;
      const day = Number(m[1]);
      const month = Number(m[2]);
      const year = Number(m[3]);
      if (year < 1920 || year > 2026) return false;
      const d = new Date(Date.UTC(year, month - 1, day));
      return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
    }
    case "phone":
      return /^[6-9]\d{9}$/.test(value);
    case "id":
      return /^[A-Z0-9]{6,12}$/.test(value);
    case "text":
      return /^[A-Za-z][A-Za-z ,.'&-]{1,80}$/.test(value);
    case "post": {
      // A sentence ("I am applying for ...") is not a job title: it fails here.
      if (!/^[A-Z][a-z]+( [A-Z][a-z]+){0,3}$/.test(value)) return false;
      return !value.split(" ").some((w) => SENTENCE_WORDS.has(w.toLowerCase()));
    }
  }
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

function pad2(s: string): string {
  return s.padStart(2, "0");
}

// Demo only (no Sarvam key): the same rules, done locally on the made-up answer.
// Returns null when the text does not fit, so the question is asked again.
export function localFormat(kind: Kind, english: string): string | null {
  const text = english.trim();
  let value: string | null = null;
  switch (kind) {
    case "name":
      value = toNameAnswer(text);
      break;
    case "date": {
      const words = text.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
      const numeric = text.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
      if (words) {
        const month = MONTHS.indexOf(words[2].toLowerCase()) + 1;
        if (month > 0) value = `${pad2(words[1])}/${pad2(String(month))}/${words[3]}`;
      } else if (numeric) {
        value = `${pad2(numeric[1])}/${pad2(numeric[2])}/${numeric[3]}`;
      }
      break;
    }
    case "phone": {
      const digits = text.replace(/\D/g, "");
      value = digits.length === 10 ? digits : null;
      break;
    }
    case "id": {
      const after = text.replace(/^.*?\bis\s+/i, "");
      value = after.replace(/[\s-]/g, "").toUpperCase();
      break;
    }
    case "text":
      value = text.replace(/\.$/, "");
      break;
    case "post":
      value = toPostTitle(text.replace(/\.$/, ""));
      break;
  }
  return value !== null && checkValue(kind, value) ? value : null;
}

// The sentence read back in Hindi, with the value, before the person says yes.
// `spoken` is the Hindi-script version of the value for sound; without it the value is read as it is.
export function readbackLineHi(field: SampleField, value: string, spoken?: string): string {
  return `आपका ${field.label_hi}: ${spoken ?? value}। क्या यह सही है?`;
}
