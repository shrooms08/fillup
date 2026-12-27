// Rules for the Check step, as pure functions (no browser, no network).
// Every asked box needs its own confirm tap on the Check step before the download unlocks.
import { ASKED_FIELDS, type SampleField } from "./sample-form";
import type { Entry } from "./fill-flow";

// The ids of the boxes that still need a confirm tap on the Check step.
export function unconfirmedIds(entries: Record<string, Entry>, confirmed: Record<string, true>): string[] {
  return ASKED_FIELDS.filter((f) => !entries[f.id] || !confirmed[f.id]).map((f) => f.id);
}

export function allConfirmed(entries: Record<string, Entry>, confirmed: Record<string, true>): boolean {
  return unconfirmedIds(entries, confirmed).length === 0;
}

// The Hindi sentence read back for one answer on the Check step.
// `spoken` is the Hindi-script version of the value for sound (the form keeps the English).
export function checkLineHi(field: SampleField, entry: Entry | undefined, spoken?: string): string {
  if (!entry || entry.status !== "filled" || !entry.value) {
    return `आपका ${field.label_hi} खाली छोड़ा गया है।`;
  }
  return `आपका ${field.label_hi}: ${spoken ?? entry.value}।`;
}
