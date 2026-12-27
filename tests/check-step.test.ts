import { test } from "node:test";
import assert from "node:assert/strict";
import { flowReducer, initialFlow, type FlowState, type FlowEvent } from "../lib/fill-flow";
import { ASKED_FIELDS, SAMPLE_FIELDS } from "../lib/sample-form";
import { allConfirmed, checkLineHi, unconfirmedIds } from "../lib/check-state";
import { parseAnswers, pdfValues } from "../lib/pdf-fill";

function run(events: FlowEvent[], start: FlowState = initialFlow()): FlowState {
  return events.reduce(flowReducer, start);
}

// Answers every asked box with the given value and confirms it, as the Fill screen does.
function fillAll(values: Record<string, string>): FlowState {
  const events: FlowEvent[] = ASKED_FIELDS.flatMap((f): FlowEvent[] => [
    { type: "heard", value: values[f.id] ?? "x" },
    { type: "confirm" },
  ]);
  return run(events);
}

const VALUES = {
  full_name: "Priya Sharma",
  date_of_birth: "15/03/1998",
  phone: "9876543210",
  candidate_id: "CAN48217765",
  post: "Data entry clerk",
};

test("the Check step starts after the last box, with every answer kept", () => {
  const s = fillAll(VALUES);
  assert.equal(s.phase, "finished");
  assert.equal(s.review, false);
  assert.equal(s.entries.full_name.value, "Priya Sharma");
});

test("changing an answer from the Check step asks only that box, then returns to the Check step", () => {
  const done = fillAll(VALUES);
  const asking = run([{ type: "review", id: "phone" }], done);
  assert.equal(asking.phase, "asking");
  assert.equal(asking.review, true);
  assert.equal(ASKED_FIELDS[asking.index].id, "phone");

  const back = run([{ type: "heard", value: "9123456789" }, { type: "confirm" }], asking);
  assert.equal(back.phase, "finished");
  assert.equal(back.entries.phone.value, "9123456789");
  assert.equal(back.entries.full_name.value, "Priya Sharma");
});

test("back to the Check step keeps the old answer", () => {
  const asking = run([{ type: "review", id: "post" }], fillAll(VALUES));
  const back = run([{ type: "back" }], asking);
  assert.equal(back.phase, "finished");
  assert.equal(back.entries.post.value, "Data entry clerk");
});

test("nothing changes on the Check step for an unknown box or a locked box", () => {
  const done = fillAll(VALUES);
  assert.equal(run([{ type: "review", id: "signature" }], done), done);
  assert.equal(run([{ type: "review", id: "nope" }], done), done);
});

test("a change needs a fresh confirm: the Check step counts it as not confirmed", () => {
  const entries = fillAll(VALUES).entries;
  const confirmed = Object.fromEntries(ASKED_FIELDS.map((f) => [f.id, true as const]));
  assert.equal(allConfirmed(entries, confirmed), true);
  const { phone: _old, ...rest } = confirmed;
  assert.deepEqual(unconfirmedIds(entries, rest), ["phone"]);
  assert.equal(allConfirmed(entries, rest), false);
});

test("the read-back line says the value, or that the box is left empty", () => {
  const phone = ASKED_FIELDS.find((f) => f.id === "phone")!;
  assert.equal(checkLineHi(phone, { status: "filled", value: "9876543210" }), "आपका मोबाइल नंबर: 9876543210।");
  assert.equal(checkLineHi(phone, { status: "skipped", value: "" }), "आपका मोबाइल नंबर खाली छोड़ा गया है।");
});

test("the PDF gets only the asked boxes; signature and declaration are never filled", () => {
  const values = pdfValues({ ...VALUES, signature: "Priya", declaration: "yes" } as Record<string, string>);
  assert.deepEqual(Object.keys(values).sort(), Object.keys(VALUES).sort());
  const locked = SAMPLE_FIELDS.filter((f) => f.kind === "locked").map((f) => f.id);
  for (const id of locked) assert.equal(values[id], undefined);
});

test("the PDF request is checked: text only, known boxes, a length limit", () => {
  assert.ok("answers" in parseAnswers({ answers: VALUES }));
  assert.ok("error" in parseAnswers({}));
  assert.ok("error" in parseAnswers({ answers: { full_name: 5 } }));
  assert.ok("error" in parseAnswers({ answers: { full_name: "x".repeat(200) } }));
});
