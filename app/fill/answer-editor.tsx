"use client";
// The Edit box: a text field with Save and Cancel, for fixing a spelling by typing.
// Save checks the format for the box (phone and date rules stay strict).
import { useEffect, useId, useRef, useState } from "react";
import type { FieldKind } from "../../lib/sample-form";
import { checkEdit, EDIT_HINT } from "../../lib/answer-edit";
import "./answer-editor.css";

type Props = {
  kind: FieldKind;
  label: string;
  initial: string;
  onSave: (value: string) => void;
  onCancel: () => void;
};

export default function AnswerEditor({ kind, label, initial, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inputId = useId();
  const hintId = `${inputId}-hint`;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function save() {
    const result = checkEdit(kind, draft);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    onSave(result.value);
  }

  return (
    <form
      className="answer-editor"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="label" htmlFor={inputId}>New answer for {label}</label>
      <input
        id={inputId}
        ref={inputRef}
        className="input answer-editor-input"
        type="text"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(null);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={hintId}
        autoComplete="off"
        spellCheck={false}
      />
      <p className="hint" id={hintId}>{kind === "locked" ? "" : EDIT_HINT[kind]}</p>
      {error ? <p className="notice" role="alert">{error}</p> : null}
      <div className="controls">
        <button type="submit" className="btn btn-primary">Save</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
