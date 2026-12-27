import { test } from "node:test";
import assert from "node:assert/strict";
import { checkValue, localFormat, parseChatReply } from "../lib/answer-format";

test("a phone number lands as 10 digits, and a wrong count is refused", () => {
  assert.equal(localFormat("phone", "My phone number is 98765 43210"), "9876543210");
  assert.equal(localFormat("phone", "My phone number is 98765 4321"), null);
  assert.equal(parseChatReply("phone", "9876543210"), "9876543210");
  assert.equal(parseChatReply("phone", "12345"), null);
});

test("a date lands as DD/MM/YYYY, and an impossible date is refused", () => {
  assert.equal(localFormat("date", "My date of birth is 15 March 1998"), "15/03/1998");
  assert.equal(localFormat("date", "5-7-1990"), "05/07/1990");
  assert.equal(localFormat("date", "31 February 1998"), null);
  assert.equal(parseChatReply("date", "15/03/1998"), "15/03/1998");
  assert.equal(parseChatReply("date", "15/03/98"), null);
});

test("an UNCLEAR chat reply asks again (null)", () => {
  assert.equal(parseChatReply("name", "UNCLEAR"), null);
  assert.equal(parseChatReply("name", ""), null);
  assert.equal(parseChatReply("name", "\"Priya Sharma\"."), "Priya Sharma");
});

test("names and IDs keep their letters, IDs have no spaces", () => {
  assert.equal(checkValue("name", "Priya Sharma"), true);
  assert.equal(checkValue("name", "प्रिया"), false);
  assert.equal(localFormat("id", "My candidate ID is CAN 48217765"), "CAN48217765");
});


test("the post box takes only a job title in Title Case, never a sentence", () => {
  assert.equal(parseChatReply("post", "Security Guard"), "Security Guard");
  assert.equal(parseChatReply("post", "security guard"), "Security Guard");
  assert.equal(parseChatReply("post", "I am applying for the job of a security guard"), null);
  assert.equal(parseChatReply("post", "I want to be a security guard"), null);
  assert.equal(parseChatReply("post", "UNCLEAR"), null);
  assert.equal(localFormat("post", "Data entry clerk"), "Data Entry Clerk");
  assert.equal(localFormat("post", "I am applying for the job of a security guard"), null);
  assert.equal(checkValue("post", "Security Guard"), true);
  assert.equal(checkValue("post", "Security guard"), false);
});
