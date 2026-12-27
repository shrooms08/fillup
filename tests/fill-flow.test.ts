import { test } from "node:test";
import assert from "node:assert/strict";
import { flowReducer, initialFlow, UNCLEAR_NOTICE, type FlowState, type FlowEvent } from "../lib/fill-flow";
import { detectCommand } from "../lib/voice-command";
import { ASKED_FIELDS, SAMPLE_FIELDS } from "../lib/sample-form";

function run(events: FlowEvent[], start: FlowState = initialFlow()): FlowState {
  return events.reduce(flowReducer, start);
}

test("a yes keeps the answer and moves the highlight to the next box", () => {
  const s = run([
    { type: "working" },
    { type: "heard", value: "Priya Sharma" },
    { type: "confirm" },
  ]);
  assert.equal(s.entries.full_name.value, "Priya Sharma");
  assert.equal(s.entries.full_name.status, "filled");
  assert.equal(ASKED_FIELDS[s.index].id, "date_of_birth");
  assert.equal(s.phase, "asking");
  assert.equal(s.pending, null);
});

test("nothing is kept before the yes", () => {
  const s = run([{ type: "heard", value: "Priya Sharma" }]);
  assert.equal(s.phase, "confirm");
  assert.equal(s.entries.full_name, undefined);
  assert.equal(s.index, 0);
});

test("an unclear answer asks the question again", () => {
  const s = run([{ type: "heard", value: null }]);
  assert.equal(s.phase, "asking");
  assert.equal(s.notice, UNCLEAR_NOTICE);
  assert.equal(s.replay, 1);
});

test("skip leaves the box empty and moves on", () => {
  const s = run([{ type: "skip" }]);
  assert.deepEqual(s.entries.full_name, { status: "skipped", value: "" });
  assert.equal(ASKED_FIELDS[s.index].id, "date_of_birth");
});

test("change it throws the pending answer away and asks again; the new answer replaces it", () => {
  const s = run([
    { type: "heard", value: "Wrong Name" },
    { type: "change" },
    { type: "heard", value: "Priya Sharma" },
    { type: "confirm" },
  ]);
  assert.equal(s.entries.full_name.value, "Priya Sharma");
});

test("repeat asks the question again without changing the box", () => {
  const before = initialFlow();
  const after = run([{ type: "repeat" }], before);
  assert.equal(after.replay, before.replay + 1);
  assert.equal(after.index, 0);
});

test("the last asked field finishes the loop; signature and declaration are never asked", () => {
  const events: FlowEvent[] = ASKED_FIELDS.flatMap((): FlowEvent[] => [
    { type: "heard", value: "x" },
    { type: "confirm" },
  ]);
  const s = run(events);
  assert.equal(s.phase, "finished");
  const lockedIds = SAMPLE_FIELDS.filter((f) => f.kind === "locked").map((f) => f.id);
  assert.deepEqual(lockedIds, ["signature", "declaration"]);
  for (const id of lockedIds) assert.equal(s.entries[id], undefined);
});

test("voice commands: repeat, skip and change it, in English or Hindi", () => {
  assert.equal(detectCommand(["Change it", null]), "change");
  assert.equal(detectCommand([null, "Skip"]), "skip");
  assert.equal(detectCommand(["Please repeat"]), "repeat");
  assert.equal(detectCommand(["दोबारा बोलिए"]), "repeat");
  assert.equal(detectCommand(["बदल दो"]), "change");
  assert.equal(detectCommand(["My name is Skipper"]), null);
  assert.equal(detectCommand(["My name is Priya Sharma"]), null);
});
