// Browser side of the chat step: sends one spoken answer to /api/chat (the server
// proxy) and checks the reply for that box. Returns null when it is unclear.
import type { SampleField } from "../../lib/sample-form";
import {
  chatSystemPrompt,
  chatUserMessage,
  localFormat,
  parseChatReply,
} from "../../lib/answer-format";

export type FormatResult = { value: string | null; notice?: string };

type ChatReply = { demo?: boolean; content?: string };

export async function formatAnswer(
  field: SampleField,
  english: string | null,
  original: string | null,
  demo: boolean,
  languageCode: string,
): Promise<FormatResult> {
  if (field.kind === "locked") return { value: null };
  const kind = field.kind;
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system: chatSystemPrompt(kind),
        user: chatUserMessage(english, original),
        language_code: languageCode,
      }),
    });
    if (!res.ok) {
      return { value: null, notice: "Sarvam could not format that answer. Please answer again." };
    }
    const data = (await res.json()) as ChatReply;
    // No key on the server: the chat reply is a canned sample, so use the local rules.
    if (demo || data.demo) return { value: localFormat(kind, english ?? "") };
    return { value: parseChatReply(kind, data.content ?? "") };
  } catch {
    return { value: null, notice: "No connection to the formatting service. Please answer again." };
  }
}
