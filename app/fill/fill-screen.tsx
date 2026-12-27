"use client";
// The Fill screen: the sample form, one highlighted box and one big mic.
// Asks each field aloud in Hindi, takes the answer by voice, formats it with the
// chat step, reads it back, and keeps it only after a tap on "Yes".
// A failed call shows a plain message and a Try again button; earlier answers are kept.
import { useEffect, useReducer, useRef, useState } from "react";
import "./fill.css";
import { MAX_BROWSER_SECONDS } from "../../lib/sarvam-config";
import type { LanguageOption } from "../../lib/languages";
import { SAMPLE_FIELDS, ASKED_FIELDS, SAMPLE_FORM_TITLE, type SampleField } from "../../lib/sample-form";
import { flowReducer, initialFlow, type FlowEvent, type FlowState } from "../../lib/fill-flow";
import { detectCommand } from "../../lib/voice-command";
import { readbackLineHi } from "../../lib/answer-format";
import { pickRecordingMime, baseMimeType, fileExtensionFor } from "../../lib/recorder";
import { callProxy, CallTimeoutError } from "../../lib/call-proxy";
import {
  BROWSER_NO_RECORD_NOTICE,
  EMPTY_RECORDING_NOTICE,
  NETWORK_NOTICE,
  RECORDING_FAILED_NOTICE,
  STT_FAILED_NOTICE,
  STT_TIMEOUT_NOTICE,
  micErrorNotice,
  needsNewRecording,
} from "../../lib/mic-errors";
import { formatAnswer } from "./format-answer";
import { speakableValue } from "./speakable";
import AnswerEditor from "./answer-editor";
import CheckPanel from "./check-panel";
import { isBlockedPlayback } from "../../lib/playback";
import { voice } from "../../lib/voice-player";

type SpeakStatus = "loading" | "playing" | "tap" | "done" | "error" | "stopped";
type MicStatus = "idle" | "recording" | "working";
type TtsReply = { demo: boolean; audio_base64: string; mime_type: string };
type SttReply = { demo?: boolean; original: string | null; english: string | null; error?: string };
type Heard = { original: string | null; english: string | null };
type Retry = { run: () => void };

const TYPE_SPEED_MS = 60;

export default function FillScreen({ language }: { language: LanguageOption }) {
  const [state, dispatch] = useReducer(flowReducer, undefined, initialFlow);
  const stateRef = useRef<FlowState>(state);
  const [speak, setSpeak] = useState<{ status: SpeakStatus; demo: boolean }>({ status: "loading", demo: false });
  const [mic, setMic] = useState<MicStatus>("idle");
  const [heard, setHeard] = useState<Heard | null>(null);
  const [heardValue, setHeardValue] = useState<string | null>(null);
  const [heardDemo, setHeardDemo] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // "Try again" for the current notice, or null when there is nothing to retry.
  const [retry, setRetry] = useState<Retry | null>(null);
  // The pending answer typed into the highlighted box, one letter at a time.
  const [typed, setTyped] = useState("");
  // Boxes confirmed on the Check step. Changing a box clears its confirmation.
  const [confirmed, setConfirmed] = useState<Record<string, true>>({});
  // The Edit box on the confirm row is open.
  const [editing, setEditing] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The last recording, kept in memory only, so a failed upload can be sent again.
  const lastRecordingRef = useRef<{ blob: Blob; type: string } | null>(null);

  const active = state.phase === "finished" ? null : ASKED_FIELDS[state.index];

  // Keep the latest flow state for the async answer handler.
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Stop sound and the microphone when the screen closes.
  useEffect(() => {
    return () => {
      stopTimerRef.current && clearTimeout(stopTimerRef.current);
      voice.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Speak the current prompt whenever the flow asks for it (start, next field, repeat, read-back).
  // Each request takes a new ticket in the shared player, so a prompt that is asked again
  // cancels the earlier one: only one copy ever plays.
  useEffect(() => {
    const field = ASKED_FIELDS[state.index];
    if (state.phase === "finished" || !field) return;
    void speakPrompt(field, state.phase === "confirm" ? state.pending : null);
    // speakPrompt only uses refs and setters, so it is safe to leave out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.replay]);

  // Close the Edit box whenever the question moves on or is asked again.
  useEffect(() => {
    setEditing(false);
  }, [state.index, state.phase, state.replay]);

  // Type the pending answer into the highlighted box.
  useEffect(() => {
    if (state.phase !== "confirm" || !state.pending) {
      setTyped("");
      return;
    }
    const target = state.pending;
    let count = 0;
    setTyped("");
    const id = setInterval(() => {
      count += 1;
      setTyped(target.slice(0, count));
      if (count >= target.length) clearInterval(id);
    }, TYPE_SPEED_MS);
    return () => clearInterval(id);
  }, [state.phase, state.pending]);

  // Every flow action goes through here: any earlier "Try again" no longer applies.
  function send(event: FlowEvent) {
    setRetry(null);
    setNotice(null);
    stopVoice();
    dispatch(event);
  }

  // Stops any voice now and cancels sounds still loading (the user moved on, or tapped the mic).
  function stopVoice() {
    voice.stop();
    setSpeak((s) => (s.status === "loading" || s.status === "playing" || s.status === "tap" ? { status: "stopped", demo: false } : s));
  }

  // Shows a plain message with a Try again button (when retryRun is given).
  // The flow keeps every earlier answer and asks nothing new.
  function showError(text: string, retryRun: (() => void) | null, flowToo = true) {
    if (flowToo) send({ type: "error", notice: text });
    setNotice(text);
    setRetry(retryRun ? { run: retryRun } : null);
  }

  // Plays one line of speech through the shared player. A stale request (the user moved on) stays silent.
  async function speakLine(ticket: number, text: string) {
    setSpeak({ status: "loading", demo: false });
    try {
      const data = await callProxy(
        "tts",
        "/api/tts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language_code: language.sarvamCode }),
        },
        async (res) => {
          if (!res.ok) throw new Error("tts failed");
          return (await res.json()) as TtsReply;
        },
      );
      if (!voice.isLive(ticket)) return;
      setSpeak({ status: "playing", demo: data.demo });
      await voice.play(ticket, `data:${data.mime_type};base64,${data.audio_base64}`, () =>
        setSpeak({ status: "done", demo: data.demo }),
      );
    } catch (err) {
      if (!voice.isLive(ticket)) return;
      // Phones block sound until the user taps. The sound is kept, and a tap plays it.
      if (isBlockedPlayback(err)) {
        setSpeak((s) => ({ status: "tap", demo: s.demo }));
      } else {
        setSpeak({ status: "error", demo: false });
      }
    }
  }

  // Speaks the question, or the read-back of a pending answer. The read-back is first
  // written in spoken Hindi (sarvam-105b); if that fails, the answer is read as it is.
  async function speakPrompt(field: SampleField, pending: string | null) {
    const ticket = voice.begin();
    if (!pending) {
      await speakLine(ticket, field.question_hi);
      return;
    }
    setSpeak({ status: "loading", demo: false });
    const spoken = await speakableValue(field, pending, language.sarvamCode);
    // The user moved on while this was prepared: nothing is spoken.
    if (!voice.isLive(ticket)) return;
    await speakLine(ticket, readbackLineHi(field, pending, spoken));
  }

  // "Hear it again": plays the held sound on tap (phones need a tap), else asks again.
  function hearAgain() {
    if (speak.status === "tap") {
      setSpeak((s) => ({ status: "playing", demo: s.demo }));
      voice.resume().catch(() => setSpeak((s) => ({ status: "error", demo: s.demo })));
      return;
    }
    send({ type: "repeat" });
  }

  // Starts a recording. Called by the mic button and by Try again.
  async function startRecording() {
    setNotice(null);
    setRetry(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      showError(BROWSER_NO_RECORD_NOTICE, retryMic, false);
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      showError(micErrorNotice(err), retryMic, false);
      return;
    }
    const mime = pickRecordingMime();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      showError(RECORDING_FAILED_NOTICE, retryMic, false);
      return;
    }
    streamRef.current = stream;
    recorderRef.current = recorder;
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onerror = () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      stream.getTracks().forEach((t) => t.stop());
      setMic("idle");
      showError(RECORDING_FAILED_NOTICE, retryMic, false);
    };
    recorder.onstop = () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      stream.getTracks().forEach((t) => t.stop());
      const type = baseMimeType(recorder.mimeType || mime || "");
      const blob = new Blob(chunksRef.current, { type });
      if (blob.size === 0) {
        setMic("idle");
        showError(EMPTY_RECORDING_NOTICE, retryMic, false);
        return;
      }
      void sendRecording(blob, type);
    };
    recorder.start();
    setMic("recording");
    // Sarvam refuses anything over 30 seconds, so stop a little before that.
    stopTimerRef.current = setTimeout(stopRecording, MAX_BROWSER_SECONDS * 1000);
  }

  function retryMic() {
    void startRecording();
  }

  function stopRecording() {
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }

  // Sends the same recording again (after a timeout or a dropped connection).
  function resendLast() {
    const last = lastRecordingRef.current;
    if (last) void sendRecording(last.blob, last.type);
    else retryMic();
  }

  async function sendRecording(blob: Blob, type: string) {
    lastRecordingRef.current = { blob, type };
    setMic("working");
    setHeard(null);
    setHeardValue(null);
    const form = new FormData();
    form.append("file", new File([blob], `answer.${fileExtensionFor(type)}`, { type }));
    form.append("language_code", language.sarvamCode);
    try {
      const reply = await callProxy(
        "stt",
        "/api/stt",
        { method: "POST", body: form },
        async (res) => ({
          ok: res.ok,
          status: res.status,
          data: (await res.json().catch(() => ({}))) as SttReply,
        }),
      );
      if (!reply.ok) {
        // Too long or unsupported: record again. Other failures: send the same recording again.
        showError(reply.data.error ?? STT_FAILED_NOTICE, needsNewRecording(reply.status) ? retryMic : resendLast);
      } else {
        await handleAnswer(reply.data);
      }
    } catch (err) {
      const timedOut = err instanceof CallTimeoutError;
      showError(timedOut ? STT_TIMEOUT_NOTICE : NETWORK_NOTICE, resendLast);
    }
    setMic("idle");
  }

  // One spoken answer: a command, or an answer to format and read back.
  async function handleAnswer(data: SttReply) {
    const field = ASKED_FIELDS[stateRef.current.index];
    const demo = Boolean(data.demo);
    setHeardDemo(demo);
    // Demo only: the made-up answer for this box, since the demo speech is the same for every question.
    const original = demo ? field.demo_original : data.original;
    const english = demo ? field.demo_english : data.english;
    setHeard({ original: original ?? null, english: english ?? null });
    setHeardValue(null);

    const command = detectCommand([original, english]);
    if (command) {
      send({ type: command });
      return;
    }
    if (!english && !original) {
      send({ type: "heard", value: null });
      return;
    }
    await formatHeard(field, english ?? null, original ?? null, demo);
  }

  // Formats the heard answer for one box. A failed call offers Try again, never a guessed value.
  async function formatHeard(field: SampleField, english: string | null, original: string | null, demo: boolean) {
    send({ type: "working" });
    const result = await formatAnswer(field, english, original, demo, language.sarvamCode);
    if (result.notice) {
      showError(result.notice, () => void formatHeard(field, english, original, demo));
      return;
    }
    setHeardValue(result.value);
    send({ type: "heard", value: result.value });
  }

  function confirmAnswer(id: string) {
    stopVoice();
    setConfirmed((c) => ({ ...c, [id]: true }));
  }

  // "Edit" on the Check step: the typed fix is kept, but it needs a new confirm.
  function editAnswer(id: string, value: string) {
    stopVoice();
    setConfirmed((c) => {
      const next = { ...c };
      delete next[id];
      return next;
    });
    setHeard(null);
    setHeardValue(null);
    send({ type: "edit", id, value });
  }

  // "Change it" on the Check step: ask this one box again, and forget its confirmation.
  function changeAnswer(id: string) {
    stopVoice();
    setConfirmed((c) => {
      const next = { ...c };
      delete next[id];
      return next;
    });
    setHeard(null);
    setHeardValue(null);
    send({ type: "review", id });
  }

  function onMicClick() {
    if (mic === "recording") stopRecording();
    else if (mic === "idle") {
      // Any voice stops at once, so the app never records itself.
      stopVoice();
      void startRecording();
    }
  }

  const micDisabled = mic === "working" || state.phase === "working" || state.phase === "finished";
  // While the mic is recording, or an answer is being worked out, the answer buttons wait.
  const answerBusy = mic !== "idle" || state.phase === "working";
  const micLabel =
    mic === "recording"
      ? "Listening. Tap to stop."
      : mic === "working" || state.phase === "working"
        ? "Working out the answer…"
        : state.phase === "confirm"
          ? "Say \"change it\" to answer again, or tap Yes."
          : "Tap to answer";

  const speakLineText = {
    loading: "Getting the question ready…",
    playing: "Playing the question…",
    tap: "Your phone needs a tap to play sound.",
    done: "Question played.",
    error: "The question could not be played. Read it on the screen.",
    stopped: "Voice stopped.",
  }[speak.status];

  const shownNotice = notice ?? state.notice;
  const inFlow = state.phase === "asking" || state.phase === "confirm";

  return (
    <main className="container fill-page">
      <header className="fill-top">
        <div className="row">
          <span className="badge badge-accent" lang={language.sarvamCode.slice(0, 2)}>{language.name}</span>
          {heardDemo || speak.demo ? <span className="badge">Demo data</span> : null}
        </div>
        <h1 className="fill-title">{SAMPLE_FORM_TITLE}</h1>
        <a className="btn btn-ghost fill-back" href="/">Back to start</a>
      </header>

      <div className="fill-grid">
        <section className="card form-card" aria-labelledby="form-heading">
          <p className="label" id="form-heading">Form</p>
          {SAMPLE_FIELDS.map((field) => {
            const isActive = active?.id === field.id;
            const isLocked = field.kind === "locked";
            const entry = state.entries[field.id];
            const value = isActive ? typed : entry?.status === "filled" ? entry.value : "";
            const badge = isLocked ? (
              <span className="badge">Left for you</span>
            ) : isActive ? (
              <span className="badge badge-accent">{state.phase === "confirm" ? "Check it" : "Now asking"}</span>
            ) : entry?.status === "filled" ? (
              <span className="badge">Filled</span>
            ) : entry?.status === "skipped" ? (
              <span className="badge">Skipped</span>
            ) : null;
            return (
              <div key={field.id} className={isActive ? "field field-active" : "field"}>
                <div className="field-head">
                  <label htmlFor={field.id}>{field.label}</label>
                  {badge}
                </div>
                <input
                  id={field.id}
                  className="input"
                  readOnly
                  value={value}
                  placeholder={
                    isLocked
                      ? "Left empty"
                      : isActive
                        ? "Your answer appears here"
                        : entry?.status === "skipped"
                          ? "Skipped"
                          : "Not asked yet"
                  }
                  aria-current={isActive ? "step" : undefined}
                  aria-describedby={isLocked ? `${field.id}-note` : undefined}
                />
                {isLocked ? (
                  <p className="hint" id={`${field.id}-note`}>{field.locked_note}</p>
                ) : null}
              </div>
            );
          })}
          <p className="hint form-foot">
            The signature and declaration are left empty. You sign and agree to them yourself.
          </p>
        </section>

        {state.phase === "finished" ? (
          <CheckPanel
            entries={state.entries}
            confirmed={confirmed}
            onConfirm={confirmAnswer}
            onChange={changeAnswer}
            onEdit={editAnswer}
          />
        ) : (
        <section className="card mic-card" aria-labelledby="question-heading">
          <p className="label" id="question-heading">Question</p>
          {active ? (
            <>
              <p className="question-hi" lang="hi">{active.question_hi}</p>
              <p className="muted">{active.question_en}</p>
            </>
          ) : (
            <>
              <p className="question-hi" lang="hi">सभी सवाल पूछे जा चुके हैं।</p>
              <p className="muted">All questions are asked.</p>
            </>
          )}
          <p className="status" role="status">
            {speakLineText}
            {speak.demo ? " Demo data: no Sarvam key, so this is a tone, not speech." : ""}
          </p>
          {speak.status === "tap" ? (
            <button type="button" className="btn btn-primary" onClick={hearAgain}>
              Tap to hear it
            </button>
          ) : speak.status === "done" || speak.status === "error" || speak.status === "stopped" ? (
            <button type="button" className="btn btn-ghost" onClick={hearAgain}>
              Hear the question again
            </button>
          ) : null}

          <button
            type="button"
            className="mic-button"
            onClick={onMicClick}
            disabled={micDisabled}
            aria-pressed={mic === "recording"}
            aria-label={mic === "recording" ? "Stop recording" : "Start recording"}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              {mic === "recording" ? (
                <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
              ) : (
                <>
                  <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </>
              )}
            </svg>
          </button>
          <p className="mic-label" role="status">{micLabel}</p>

          {state.phase === "confirm" && state.pending ? (
            <div className="confirm-row">
              <p className="confirm-text">
                Is this right? <span lang="hi" className="confirm-value">{state.pending}</span>
              </p>
              {editing && active ? (
                <AnswerEditor
                  kind={active.kind}
                  label={active.label}
                  initial={state.pending}
                  onSave={(value) => {
                    setEditing(false);
                    send({ type: "edit-pending", value });
                  }}
                  onCancel={() => setEditing(false)}
                />
              ) : (
                <div className="controls">
                  <button type="button" className="btn btn-primary" onClick={() => send({ type: "confirm" })} disabled={answerBusy}>
                    Yes, that&apos;s right
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => send({ type: "change" })}>
                    Change it
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)} disabled={answerBusy}>
                    Edit
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {inFlow ? (
            <div className="controls">
              <button type="button" className="btn btn-ghost" onClick={() => send({ type: "repeat" })} disabled={answerBusy}>
                Repeat
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => send({ type: "skip" })} disabled={answerBusy}>
                Skip
              </button>
              {state.review ? (
                <button type="button" className="btn btn-ghost" onClick={() => send({ type: "back" })} disabled={micDisabled}>
                  Back to check
                </button>
              ) : null}
            </div>
          ) : null}

          {shownNotice ? (
            <div className="error-box" role="alert">
              <p className="error-label">Check and try again</p>
              <p className="error-text">{shownNotice}</p>
              {retry ? (
                <button type="button" className="btn btn-primary" onClick={retry.run} disabled={micDisabled}>
                  Try again
                </button>
              ) : null}
            </div>
          ) : null}

          {heard ? (
            <dl className="answer-list">
              <dt>What I heard</dt>
              <dd lang="hi">{heard.original ?? "Nothing heard"}</dd>
              <dt>English answer</dt>
              <dd>{heard.english ?? "Not caught yet"}</dd>
              <dt>For the box</dt>
              <dd>{heardValue ?? "Not clear yet"}</dd>
            </dl>
          ) : null}
        </section>
        )}
      </div>
    </main>
  );
}
