// The only three voice commands: repeat, skip and change it.
// Checked on the English translation and on the original Hindi words.
// Anything else is an answer.

export type VoiceCommand = "repeat" | "skip" | "change" | null;

// Hindi: "बदल" (change), "छोड़" (skip), "दोहरा", "दोबारा", "फिर से" (repeat).
const PATTERNS: Array<[Exclude<VoiceCommand, null>, RegExp]> = [
  ["change", /\bchange\b/i],
  ["change", /बदल/],
  ["skip", /\bskip\b/i],
  ["skip", /छोड़/],
  ["repeat", /\brepeat\b|\bsay (it )?again\b/i],
  ["repeat", /दोहर|दोबारा|फिर से/],
];

export function detectCommand(texts: Array<string | null | undefined>): VoiceCommand {
  for (const text of texts) {
    if (!text) continue;
    for (const [command, pattern] of PATTERNS) {
      if (pattern.test(text)) return command;
    }
  }
  return null;
}
