// Calls the PDF route directly: it must return a PDF even when answers are skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/pdf/route";

function post(answers: Record<string, string | null>): Request {
  return new Request("http://localhost/api/pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers }),
  });
}

test("the PDF route returns a PDF when one answer is skipped", async () => {
  const res = await POST(
    post({
      full_name: "Priya Sharma",
      date_of_birth: "15/03/1998",
      phone: "9876543210",
      candidate_id: "CAN48217765",
      post: "",
    }),
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "application/pdf");
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString("latin1"), "%PDF");
});

test("the PDF route returns a PDF when every answer is skipped", async () => {
  const res = await POST(post({ full_name: null, date_of_birth: null, phone: null, candidate_id: null, post: null }));
  assert.equal(res.status, 200);
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString("latin1"), "%PDF");
});
