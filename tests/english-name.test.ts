import { test } from "node:test";
import assert from "node:assert/strict";
import { toNameAnswer } from "../lib/english-name";
import { baseMimeType, fileExtensionFor } from "../lib/recorder";

test("drops a leading 'My name is' and the full stop", () => {
  assert.equal(toNameAnswer("My name is Priya Sharma."), "Priya Sharma");
  assert.equal(toNameAnswer("I am Ravi Kumar"), "Ravi Kumar");
});

test("keeps a bare name as it is", () => {
  assert.equal(toNameAnswer("Priya Sharma"), "Priya Sharma");
});

test("picks the file extension from the recorder's type", () => {
  assert.equal(fileExtensionFor("audio/webm;codecs=opus"), "webm");
  assert.equal(fileExtensionFor("audio/mp4"), "mp4");
  assert.equal(baseMimeType("audio/mp4;codecs=mp4a.40.2"), "audio/mp4");
});
