// Browser side of the chat step: sends one spoken answer to /api/chat (the server
// proxy) and checks the reply for that box. Returns null when it is unclear, so
// nothing is guessed. A failed or slow call gives a notice, never a value.
import type { SampleField } from "../../lib/sample-form";
import {
  chatSystemPrompt,
  chatUserMessage,
  localFormat,
  parseChatReply,
} from "../../lib/answer-format";
import { callProxy, CallTimeoutError } from "../../lib/call-proxy";
import { NETWORK_NOTICE } from "../../lib/mic-errors";

export type FormatResult = { value: string | null; notice?: string };

type ChatReply = { demo?: boolean; content?: string };

export const CHAT_FAILED_NOTICE =
  "Sarvam could not format that answer. Tap Try again. Your earlier answers are kept.";
export const CHAT_TIMEOUT_NOTICE =
  "Formatting the answer is taking too long. Tap Try again. Your earlier answers are kept.";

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
    const reply = await callProxy(
      "chat",
      "/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: chatSystemPrompt(kind),
          user: chatUserMessage(english, original),
          language_code: languageCode,
        }),
      },
      async (res) => ({
        ok: res.ok,
        data: (await res.json().catch(() => ({}))) as ChatReply,
      }),
    );
    if (!reply.ok) return { value: null, notice: CHAT_FAILED_NOTICE };
    // No key on the server: the chat reply is a canned sample, so use the local rules.
    if (demo || reply.data.demo) return { value: localFormat(kind, english ?? "") };
    return { value: parseChatReply(kind, reply.data.content ?? "") };
  } catch (err) {
    return {
      value: null,
      notice: err instanceof CallTimeoutError ? CHAT_TIMEOUT_NOTICE : NETWORK_NOTICE,
    };
  }
}
