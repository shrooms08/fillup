// Tests for the language picker: Hindi is the only ready language, and its code
// is the one sent to Sarvam (speech to text, text to speech, chat).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES, languageFromParam, chatLanguageNote } from "../lib/languages";

test("Hindi, Tamil and Bengali are in the picker; only Hindi is ready", () => {
  assert.deepEqual(LANGUAGES.map((l) => l.name), ["Hindi", "Tamil", "Bengali"]);
  assert.deepEqual(LANGUAGES.map((l) => l.ready), [true, false, false]);
});

test("the Hindi code is hi-IN", () => {
  assert.equal(languageFromParam("hi").sarvamCode, "hi-IN");
});

test("a missing, unknown or 'coming soon' language falls back to Hindi", () => {
  assert.equal(languageFromParam(undefined).id, "hi");
  assert.equal(languageFromParam("xx").id, "hi");
  assert.equal(languageFromParam("ta").id, "hi");
  assert.equal(languageFromParam("bn").id, "hi");
});

test("the chat step gets a note naming the language", () => {
  assert.match(chatLanguageNote("hi-IN"), /Hindi \(hi-IN\)/);
  assert.equal(chatLanguageNote("xx-IN"), "");
});
