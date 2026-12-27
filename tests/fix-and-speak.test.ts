import { test } from "node:test";
import assert from "node:assert/strict";
import { checkEdit } from "../lib/answer-edit";
import { parseSpeakableReply } from "../lib/speakable-hi";
import { flowReducer, initialFlow, type FlowEvent, type FlowState } from "../lib/fill-flow";
import { ASKED_FIELDS } from "../lib/sample-form";
import { readbackLineHi } from "../lib/answer-format";
import { checkLineHi } from "../lib/check-state";

function run(events: FlowEvent[], start: FlowState = initialFlow()): FlowState {
  return events.reduce(flowReducer, start);
}

function fillAll(): FlowState {
  const values: Record<string, string> = {
    full_name: "Priya Sharma",
    date_of_birth: "15/03/1998",
    phone: "9876543210",
    candidate_id: "CAN48217765",
    post: "Data entry clerk",
  };
  return run(ASKED_FIELDS.flatMap((f): FlowEvent[] => [
    { type: "heard", value: values[f.id] },
    { type: "confirm" },
  ]));
}

test("an edit keeps the phone and date format rules", () => {
  assert.deepEqual(checkEdit("phone", "98765 43210"), { value: "9876543210" });
  assert.ok("error" in checkEdit("phone", "12345"));
  assert.ok("error" in checkEdit("phone", "5876543210"));
  assert.deepEqual(checkEdit("date", "15/03/1998"), { value: "15/03/1998" });
  assert.ok("error" in checkEdit("date", "15/3/1998"));
  assert.ok("error" in checkEdit("name", "Priya 2"));
  assert.ok("error" in checkEdit("name", "   "));
  assert.ok("error" in checkEdit("locked", "anything"));
});

test("a spelling fix from the Check step updates the box", () => {
  const done = fillAll();
  const edited = run([{ type: "edit", id: "full_name", value: "Priya Sharmaa" }], done);
  assert.equal(edited.phase, "finished");
  assert.equal(edited.entries.full_name.value, "Priya Sharmaa");
});

test("an edit that breaks the format, or an unknown box, changes nothing", () => {
  const done = fillAll();
  assert.equal(run([{ type: "edit", id: "phone", value: "123" }], done), done);
  assert.equal(run([{ type: "edit", id: "nope", value: "x" }], done), done);
});

test("a fix to the answer waiting for a yes is read back again and still needs the yes", () => {
  const waiting = run([{ type: "heard", value: "Priya Sharma" }]);
  const fixed = run([{ type: "edit-pending", value: "Priya Sharmaa" }], waiting);
  assert.equal(fixed.phase, "confirm");
  assert.equal(fixed.pending, "Priya Sharmaa");
  assert.equal(fixed.replay, waiting.replay + 1);
  const saved = run([{ type: "confirm" }], fixed);
  assert.equal(saved.entries.full_name.value, "Priya Sharmaa");
});

test("the Hindi spoken form is used only when it is usable Hindi script", () => {
  assert.equal(parseSpeakableReply("प्रिया शर्मा"), "प्रिया शर्मा");
  assert.equal(parseSpeakableReply("\"नौ आठ सात\"\n"), "नौ आठ सात");
  assert.equal(parseSpeakableReply("Priya Sharma"), null);
  assert.equal(parseSpeakableReply("9876543210"), null);
  assert.equal(parseSpeakableReply("UNCLEAR"), null);
  assert.equal(parseSpeakableReply(""), null);
});

test("read-back lines use the spoken form, and the plain answer when there is none", () => {
  const name = ASKED_FIELDS.find((f) => f.id === "full_name")!;
  assert.equal(readbackLineHi(name, "Priya Sharma"), "आपका नाम: Priya Sharma। क्या यह सही है?");
  assert.equal(readbackLineHi(name, "Priya Sharma", "प्रिया शर्मा"), "आपका नाम: प्रिया शर्मा। क्या यह सही है?");
  assert.equal(checkLineHi(name, { status: "filled", value: "Priya Sharma" }, "प्रिया शर्मा"), "आपका नाम: प्रिया शर्मा।");
  assert.equal(checkLineHi(name, { status: "filled", value: "Priya Sharma" }), "आपका नाम: Priya Sharma।");
});
