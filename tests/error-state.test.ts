// Tests for the error transitions of the question loop: a failed call keeps every
// earlier answer, keeps a waiting answer for a yes, and never fills a box by itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import { flowReducer, initialFlow, type FlowState } from "../lib/fill-flow";
import { ASKED_FIELDS } from "../lib/sample-form";
import {
  MIC_BLOCKED_NOTICE,
  MIC_BUSY_NOTICE,
  MIC_MISSING_NOTICE,
  micErrorNotice,
  needsNewRecording,
} from "../lib/mic-errors";

const first = ASKED_FIELDS[0];
const second = ASKED_FIELDS[1];

test("a failed call while working returns to asking, with no value and no replay", () => {
  const working: FlowState = { ...initialFlow(), phase: "working" };
  const next = flowReducer(working, { type: "error", notice: "Try again" });
  assert.equal(next.phase, "asking");
  assert.equal(next.pending, null);
  assert.equal(next.replay, working.replay);
  assert.equal(next.notice, "Try again");
  assert.deepEqual(next.entries, {});
});

test("a failed call keeps an answer waiting for a yes", () => {
  const confirm: FlowState = { ...initialFlow(), phase: "confirm", pending: "Ravi Kumar" };
  const next = flowReducer(confirm, { type: "error", notice: "Try again" });
  assert.equal(next.phase, "confirm");
  assert.equal(next.pending, "Ravi Kumar");
});

test("a denied microphone gets the 'how to allow it' message; a missing one gets its own", () => {
  assert.equal(micErrorNotice({ name: "NotAllowedError" }), MIC_BLOCKED_NOTICE);
  assert.equal(micErrorNotice({ name: "PermissionDeniedError" }), MIC_BLOCKED_NOTICE);
  assert.equal(micErrorNotice({ name: "NotFoundError" }), MIC_MISSING_NOTICE);
  assert.equal(micErrorNotice({ name: "NotReadableError" }), MIC_BUSY_NOTICE);
  assert.equal(micErrorNotice(undefined), MIC_BUSY_NOTICE);
  assert.match(MIC_BLOCKED_NOTICE, /Microphone to Allow/);
});

test("too long and unsupported recordings are recorded again; other failures resend", () => {
  assert.equal(needsNewRecording(413), true);
  assert.equal(needsNewRecording(415), true);
  assert.equal(needsNewRecording(502), false);
});

test("earlier answers survive a failure later in the form", () => {
  const afterFirst: FlowState = {
    ...initialFlow(),
    index: 1,
    entries: { [first.id]: { status: "filled", value: "Ravi Kumar" } },
    phase: "working",
  };
  const next = flowReducer(afterFirst, { type: "error", notice: "Try again" });
  assert.deepEqual(next.entries, { [first.id]: { status: "filled", value: "Ravi Kumar" } });
  assert.equal(next.index, 1);
  assert.equal(second.id !== first.id, true);
});
