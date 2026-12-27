// Turns the English sentence from Sarvam into the name for the Full name box.
// Stopgap for task 2: it only drops a leading "My name is" or "I am".
// Task 4 replaces this with the sarvam-105b chat step.

export function toNameAnswer(english: string): string {
  const trimmed = english.trim().replace(/[.!?]+$/, "").trim();
  const match = trimmed.match(/^(?:my name is|i am|i'm)\s+(.+)$/i);
  return match ? match[1].trim() : trimmed;
}
