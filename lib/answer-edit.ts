// Checks a typed correction to one answer (the Edit button). Same format rules as
// the spoken answers: phone and date rules are strict. Pure function, no browser.
import type { FieldKind } from "./sample-form";
import { checkValue, toPostTitle } from "./answer-format";

type Kind = Exclude<FieldKind, "locked">;

export const EDIT_HINT: Record<Kind, string> = {
  name: "Letters only, for example Priya Sharma.",
  date: "Day, month and year as DD/MM/YYYY, for example 15/03/1998.",
  phone: "10 digits starting with 6 to 9, for example 9876543210.",
  id: "6 to 12 capital letters or digits, for example CAN48217765.",
  text: "A few English words, for example Data entry clerk.",
  post: "The job title only, in Title Case, for example Security Guard.",
};

export type EditResult = { value: string } | { error: string };

// Tidies the typed text (spaces, case) and checks it against the box's format.
export function checkEdit(kind: FieldKind, raw: string): EditResult {
  if (kind === "locked") return { error: "This box is left empty." };
  let value = raw.trim().replace(/\s+/g, " ");
  if (kind === "phone") value = value.replace(/[\s-]/g, "");
  if (kind === "id") value = value.replace(/\s/g, "").toUpperCase();
  if (kind === "post") value = toPostTitle(value);
  if (!value) return { error: "Type an answer, or tap Cancel." };
  if (!checkValue(kind, value)) return { error: `That does not fit this box. ${EDIT_HINT[kind]}` };
  return { value };
}
