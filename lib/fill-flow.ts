// The question loop as a pure state machine (no browser, no network).
// Order of one field: asking -> working -> confirm -> filled or skipped -> next field.
// Nothing is kept until the person confirms with a yes (a tap).
import { ASKED_FIELDS } from "./sample-form";
import { checkEdit } from "./answer-edit";

export type Phase = "asking" | "working" | "confirm" | "finished";

export type Entry = { status: "filled" | "skipped"; value: string };

export type FlowState = {
  index: number; // position in ASKED_FIELDS
  phase: Phase;
  pending: string | null; // formatted answer waiting for a yes
  entries: Record<string, Entry>;
  replay: number; // goes up whenever the current prompt should be spoken again
  notice: string | null;
  review: boolean; // true when one answer is being changed from the Check step
};

export type FlowEvent =
  | { type: "repeat" }
  | { type: "skip" }
  | { type: "change" }
  | { type: "working" }
  | { type: "heard"; value: string | null; notice?: string }
  | { type: "error"; notice: string } // a failed call: nothing is kept or guessed
  | { type: "confirm" }
  | { type: "review"; id: string } // from the Check step: ask this one answer again
  | { type: "back" } // from a review: go back to the Check step, keeping the old answer
  | { type: "edit"; id: string; value: string } // typed fix on the Check step: kept, but must be confirmed again
  | { type: "edit-pending"; value: string }; // typed fix to the answer waiting for a yes: read back again

export const UNCLEAR_NOTICE = "I did not catch that clearly. Let's ask again.";

export function initialFlow(): FlowState {
  return { index: 0, phase: "asking", pending: null, entries: {}, replay: 0, notice: null, review: false };
}

function finish(state: FlowState, entries: Record<string, Entry>): FlowState {
  return {
    ...state,
    index: ASKED_FIELDS.length,
    phase: "finished",
    pending: null,
    entries,
    notice: null,
    review: false,
  };
}

function advance(state: FlowState, id: string, entry: Entry): FlowState {
  const next = state.index + 1;
  const entries = { ...state.entries, [id]: entry };
  // A changed answer goes straight back to the Check step.
  if (state.review || next >= ASKED_FIELDS.length) return finish(state, entries);
  return {
    ...state,
    index: next,
    phase: "asking",
    pending: null,
    entries,
    replay: state.replay + 1,
    notice: null,
  };
}

// A typed fix on the Check step. The format rules are checked again here; a bad value changes nothing.
function applyEdit(state: FlowState, id: string, value: string): FlowState {
  const field = ASKED_FIELDS.find((f) => f.id === id);
  if (!field) return state;
  const result = checkEdit(field.kind, value);
  if ("error" in result) return state;
  return { ...state, entries: { ...state.entries, [id]: { status: "filled", value: result.value } } };
}

export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  if (state.phase === "finished") {
    if (event.type === "edit") return applyEdit(state, event.id, event.value);
    if (event.type !== "review") return state;
    const index = ASKED_FIELDS.findIndex((f) => f.id === event.id);
    if (index < 0) return state;
    return {
      ...state,
      index,
      phase: "asking",
      pending: null,
      replay: state.replay + 1,
      notice: null,
      review: true,
    };
  }
  const field = ASKED_FIELDS[state.index];

  switch (event.type) {
    case "review":
      return state;

    case "edit":
      return state;

    case "edit-pending":
      // A typed fix to the answer waiting for a yes: it must be read back and confirmed again.
      if (state.phase !== "confirm" || state.pending === null) return state;
      return { ...state, pending: event.value, replay: state.replay + 1, notice: null };

    case "back":
      // Leaves a review without changing the kept answer; it still needs a confirm on the Check step.
      if (!state.review || state.phase === "working") return state;
      return finish(state, state.entries);

    case "repeat":
      // Asking: the question again. Confirm: the read-back again.
      if (state.phase === "working") return state;
      return { ...state, replay: state.replay + 1 };

    case "skip":
      if (state.phase === "working") return state;
      return advance(state, field.id, { status: "skipped", value: "" });

    case "change":
      // Throws away the pending answer and asks the same question again.
      if (state.phase === "working") return state;
      return { ...state, phase: "asking", pending: null, replay: state.replay + 1, notice: null };

    case "working":
      return { ...state, phase: "working", notice: null };

    case "heard":
      if (event.value === null) {
        return {
          ...state,
          phase: "asking",
          pending: null,
          replay: state.replay + 1,
          notice: event.notice ?? UNCLEAR_NOTICE,
        };
      }
      return { ...state, phase: "confirm", pending: event.value, replay: state.replay + 1, notice: null };

    case "error":
      // Keeps every earlier answer and any answer waiting for a yes. Asks nothing new, so no replay.
      if (state.phase === "confirm") return { ...state, notice: event.notice };
      return { ...state, phase: "asking", pending: null, notice: event.notice };

    case "confirm":
      if (state.phase !== "confirm" || state.pending === null) return state;
      return advance(state, field.id, { status: "filled", value: state.pending });
  }
}
