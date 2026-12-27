// Tests for the own-PDF check: no fillable boxes, the tested form, an unknown fillable
// form, and a file that is not a PDF. The real sample file must be accepted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { checkFieldNames, checkPdfBytes, TESTED_FIELD_NAMES } from "../lib/pdf-check";

async function pdfWithFields(names: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 300]);
  const form = doc.getForm();
  names.forEach((name, i) => {
    form.createTextField(name).addToPage(page, { x: 20, y: 250 - i * 30, width: 200, height: 20 });
  });
  return doc.save();
}

test("the tested form has seven fillable boxes", () => {
  assert.equal(TESTED_FIELD_NAMES.length, 7);
  assert.ok(TESTED_FIELD_NAMES.includes("full_name"));
  assert.ok(TESTED_FIELD_NAMES.includes("declaration"));
});

test("no names means no fillable boxes", () => {
  assert.deepEqual(checkFieldNames([]), { status: "no-fields" });
});

test("exactly the tested names are supported, in any order", () => {
  assert.deepEqual(checkFieldNames([...TESTED_FIELD_NAMES].reverse()), { status: "supported" });
});

test("a different fillable form is not supported", () => {
  assert.deepEqual(checkFieldNames(["first_name", "last_name"]), { status: "unknown-form" });
  assert.deepEqual(checkFieldNames([...TESTED_FIELD_NAMES, "extra"]), { status: "unknown-form" });
  assert.deepEqual(checkFieldNames(TESTED_FIELD_NAMES.slice(1)), { status: "unknown-form" });
});

test("the real tested sample PDF is supported", async () => {
  const bytes = readFileSync("public/forms/sample-job-application.pdf");
  assert.deepEqual(await checkPdfBytes(new Uint8Array(bytes)), { status: "supported" });
});

test("a PDF with no fillable boxes says so", async () => {
  const doc = await PDFDocument.create();
  doc.addPage([300, 300]);
  const bytes = await doc.save();
  assert.deepEqual(await checkPdfBytes(bytes), { status: "no-fields" });
});

test("a fillable PDF that is not the tested form is refused", async () => {
  const bytes = await pdfWithFields(["first_name", "last_name"]);
  assert.deepEqual(await checkPdfBytes(bytes), { status: "unknown-form" });
});

test("a file that is not a PDF is unreadable", async () => {
  const bytes = new TextEncoder().encode("this is not a pdf");
  assert.deepEqual(await checkPdfBytes(bytes), { status: "unreadable" });
});
