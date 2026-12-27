// Tests for the Sarvam model names and the docs-check status.
// (A real Fillup failure: the config said the docs were not checked, so the
// "checked against the current docs" done-when item could not be met.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { SARVAM_MODELS, DOCS_CHECK, MAX_RECORDING_SECONDS } from "../lib/sarvam-config";

test("the three model names are set in one place", () => {
  assert.equal(SARVAM_MODELS.stt, "saaras:v4");
  assert.equal(SARVAM_MODELS.tts, "bulbul:v4-flash");
  assert.equal(SARVAM_MODELS.chat, "sarvam-105b");
});

test("the docs check is pending until the live docs are opened", () => {
  // Only "checked" with a date may claim the names were checked against the docs.
  if (DOCS_CHECK.status === "checked") {
    assert.match(DOCS_CHECK.checkedOn ?? "", /^\d{4}-\d{2}-\d{2}$/);
  } else {
    assert.equal(DOCS_CHECK.status, "pending");
    assert.equal(DOCS_CHECK.checkedOn, null);
  }
});

test("the recording limit is 30 seconds", () => {
  assert.equal(MAX_RECORDING_SECONDS, 30);
});
