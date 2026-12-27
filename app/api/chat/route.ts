// POST /api/chat: chat with Sarvam sarvam-105b.
// JSON body: { system?: string, user: string }
// Returns { demo, content }. Used later to format spoken answers for boxes.
import { NextResponse } from "next/server";
import { getSarvamClient } from "../../../lib/sarvam-server";
import { SARVAM_MODELS } from "../../../lib/sarvam-config";
import { DEMO_CHAT_REPLY, DEMO_LABEL } from "../../../lib/demo-data";
import { chatLanguageNote } from "../../../lib/languages";

export const runtime = "nodejs";

const MAX_CHARS = 4000;

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  let body: { system?: unknown; user?: unknown; language_code?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return fail(400, "Send a JSON body with a 'user' field.");
  }
  if (typeof body.user !== "string" || !body.user.trim()) {
    return fail(400, "The 'user' field is required.");
  }
  const user = body.user.trim();
  const system = typeof body.system === "string" ? body.system.trim() : "";
  if (user.length + system.length > MAX_CHARS) {
    return fail(413, "The message is too long.");
  }
  // The language the person speaks, e.g. "hi-IN". Optional; checked against the known list.
  const languageCode = typeof body.language_code === "string" ? body.language_code : "";
  if (languageCode && !/^[a-z]{2}-IN$/.test(languageCode)) {
    return fail(400, "language_code must look like 'hi-IN'.");
  }
  const languageNote = languageCode ? chatLanguageNote(languageCode) : "";
  const fullSystem = [languageNote, system].filter(Boolean).join(" ");

  const client = getSarvamClient();
  if (!client) {
    return NextResponse.json({
      demo: true,
      label: DEMO_LABEL,
      content: DEMO_CHAT_REPLY,
      language_code: languageCode || null,
      model: SARVAM_MODELS.chat,
    });
  }

  try {
    const messages = [
      ...(fullSystem ? [{ role: "system" as const, content: fullSystem }] : []),
      { role: "user" as const, content: user },
    ];
    const result = await client.chat.completionsV2({
      model: SARVAM_MODELS.chat,
      messages,
    });
    const content = result.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({
      demo: false,
      content,
      language_code: languageCode || null,
      model: SARVAM_MODELS.chat,
    });
  } catch (err) {
    console.error("Chat call failed:", err instanceof Error ? err.message : err);
    return fail(502, "Sarvam could not answer. Please try again.");
  }
}
