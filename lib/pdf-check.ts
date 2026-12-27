// Checks an uploaded PDF in the browser: does it have fillable boxes, and is it the
// one tested form? Nothing is sent to a server; the file is read here and then dropped.
// Only the tested sample form is supported (its field mapping is fixed in lib/pdf-fill.ts).
import { PDFDocument } from "pdf-lib";
import { ASKED_FIELDS } from "./sample-form";

// Every fillable box name in the tested sample PDF (signature and declaration included).
export const TESTED_FIELD_NAMES: string[] = [
  ...ASKED_FIELDS.map((f) => f.id),
  "signature",
  "declaration",
].sort();

export type PdfCheck =
  | { status: "supported" }
  | { status: "no-fields" }
  | { status: "unknown-form" }
  | { status: "unreadable" };

export const PDF_CHECK_MESSAGES: Record<Exclude<PdfCheck["status"], "supported">, string> = {
  unreadable: "This file could not be opened as a PDF. Choose a fillable PDF file.",
  "no-fields": "This PDF has no fillable boxes, so Fillup cannot fill it.",
  "unknown-form":
    "Only the tested form is supported for now. This fillable PDF is not that form, so Fillup cannot fill it yet.",
};

// Pure rule: the names must be exactly the tested form's names.
export function checkFieldNames(names: string[]): PdfCheck {
  if (names.length === 0) return { status: "no-fields" };
  const got = [...new Set(names)].sort();
  const same =
    got.length === TESTED_FIELD_NAMES.length &&
    got.every((name, i) => name === TESTED_FIELD_NAMES[i]);
  return same ? { status: "supported" } : { status: "unknown-form" };
}

// Reads the PDF bytes and lists its fillable box names.
export async function checkPdfBytes(bytes: Uint8Array): Promise<PdfCheck> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes);
  } catch {
    return { status: "unreadable" };
  }
  try {
    const names = doc.getForm().getFields().map((field) => field.getName());
    return checkFieldNames(names);
  } catch {
    return { status: "no-fields" };
  }
}
