// Browser side of the spoken read-back: asks sarvam-105b (via /api/chat) for the
// Hindi-script version of one answer, to be read aloud. It never changes the form.
// Any failure, a slow reply or a demo reply gives back the answer as it is.
import type { SampleField } from "../../lib/sample-form";
import { parseSpeakableReply, speakableSystemPrompt, speakableUserMessage } from "../../lib/speakable-hi";
import { callProxy } from "../../lib/call-proxy";

type ChatReply = { demo?: boolean; content?: string };

// The read-back should not wait long: after this, the answer is read as it is.
const SPOKEN_LIMIT_MS = 8_000;

// Remembered in memory for this tab only, so Play again does not ask twice.
const cache = new Map<string, string>();

export async function speakableValue(field: SampleField, value: string, languageCode: string): Promise<string> {
  if (field.kind === "locked" || !value) return value;
  const kind = field.kind;
  const key = `${field.id}|${value}`;
  const known = cache.get(key);
  if (known) return known;
  try {
    const reply = await callProxy(
      "chat",
      "/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: speakableSystemPrompt(kind),
          user: speakableUserMessage(value),
          language_code: languageCode,
        }),
      },
      async (res) => ({
        ok: res.ok,
        data: (await res.json().catch(() => ({}))) as ChatReply,
      }),
      SPOKEN_LIMIT_MS,
    );
    // No key on the server gives a canned reply: read the answer as it is.
    if (!reply.ok || reply.data.demo) return value;
    const spoken = parseSpeakableReply(reply.data.content ?? "");
    if (!spoken) return value;
    cache.set(key, spoken);
    return spoken;
  } catch {
    return value;
  }
}
