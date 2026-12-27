// Tests for the time-limited proxy call: a normal answer, a slow answer that times
// out, and a dropped connection. Each one must end in an error, never a guessed value.
import { test } from "node:test";
import assert from "node:assert/strict";
import { callProxy, CallTimeoutError } from "../lib/call-proxy";

const realFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = realFetch;
});

test("a normal reply is read and returned", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ english: "Ravi Kumar" }), { status: 200 });
  const data = await callProxy(
    "stt",
    "/api/stt",
    { method: "POST" },
    async (res) => (await res.json()) as { english: string },
  );
  assert.equal(data.english, "Ravi Kumar");
});

test("a slow answer ends with CallTimeoutError and the request is aborted", async () => {
  let aborted = false;
  globalThis.fetch = (_url, init) =>
    new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new Error("aborted"));
      });
    });
  await assert.rejects(
    callProxy("chat", "/api/chat", { method: "POST" }, async () => "never", 20),
    CallTimeoutError,
  );
  assert.equal(aborted, true);
});

test("a dropped connection is passed on as a normal error, not a timeout", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(
    callProxy("tts", "/api/tts", {}, async () => "never", 1000),
    (err: unknown) => err instanceof TypeError && !(err instanceof CallTimeoutError),
  );
});
