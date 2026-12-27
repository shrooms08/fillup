// The Check step: every answer read back aloud in Hindi, confirmed one by one,
// then the filled PDF can be downloaded. Nothing is final until it is confirmed.
import { useEffect, useState } from "react";
import { DEFAULT_TTS_LANGUAGE } from "../../lib/sarvam-config";
import { ASKED_FIELDS, SAMPLE_FIELDS, type SampleField } from "../../lib/sample-form";
import type { Entry } from "../../lib/fill-flow";
import { allConfirmed, checkLineHi, unconfirmedIds } from "../../lib/check-state";
import { isBlockedPlayback } from "../../lib/playback";
import { voice } from "../../lib/voice-player";
import { downloadFilledPdf } from "./download-pdf";
import { speakableValue } from "./speakable";
import AnswerEditor from "./answer-editor";
import "./check.css";

type TtsReply = { demo: boolean; audio_base64: string; mime_type: string };
type DownloadStatus = "idle" | "working" | "error";

type Props = {
  entries: Record<string, Entry>;
  confirmed: Record<string, true>;
  onConfirm: (id: string) => void;
  onChange: (id: string) => void;
  onEdit: (id: string, value: string) => void;
};

export default function CheckPanel({ entries, confirmed, onConfirm, onChange, onEdit }: Props) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playNote, setPlayNote] = useState<string | null>(null);
  // A row whose read-back the browser blocked: its "Tap to hear it" button.
  const [tapId, setTapId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [download, setDownload] = useState<DownloadStatus>("idle");

  // Stop any read-back when the panel closes.
  useEffect(() => {
    return () => voice.stop();
  }, []);

  const ready = allConfirmed(entries, confirmed);
  const pendingCount = unconfirmedIds(entries, confirmed).length;
  const total = ASKED_FIELDS.length;

  // Play one read-back. Starting it stops whatever else is playing (shared player).
  async function play(field: SampleField) {
    const entry = entries[field.id];
    const ticket = voice.begin();
    setPlayNote(null);
    setTapId(null);
    setPlayingId(field.id);
    try {
      // The Hindi-script version for sound (falls back to the answer as it is).
      const spoken =
        entry?.status === "filled" && entry.value
          ? await speakableValue(field, entry.value, DEFAULT_TTS_LANGUAGE)
          : undefined;
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: checkLineHi(field, entry, spoken),
          language_code: DEFAULT_TTS_LANGUAGE,
        }),
      });
      if (!voice.isLive(ticket)) return; // the user moved on while this loaded
      if (!res.ok) throw new Error("tts failed");
      const data = (await res.json()) as TtsReply;
      if (!voice.isLive(ticket)) return;
      setDemo(data.demo);
      const played = await voice.play(ticket, `data:${data.mime_type};base64,${data.audio_base64}`, () =>
        setPlayingId(null),
      );
      if (played && data.demo) setPlayNote("Demo data: no Sarvam key, so this is a tone, not speech.");
    } catch (err) {
      if (!voice.isLive(ticket)) return;
      setPlayingId(null);
      // The sound is loaded; the phone only needs one tap to play it.
      if (isBlockedPlayback(err)) {
        setTapId(field.id);
        setPlayNote("Your phone blocked the sound. Tap \"Tap to hear it\" to play it.");
      } else {
        setPlayNote("The read-back could not be played. Read the answer on the screen.");
      }
    }
  }

  // Plays the sound the browser held back (after a blocked play).
  function tapToHear(id: string) {
    setTapId(null);
    setPlayNote(null);
    setPlayingId(id);
    voice.resume().then(
      (held) => {
        if (!held) setPlayingId(null);
      },
      () => {
        setPlayingId(null);
        setPlayNote("The read-back could not be played. Read the answer on the screen.");
      },
    );
  }

  // Edit, Change it and Yes move on from the read-back: whatever plays stops.
  function moveOn(run: () => void) {
    voice.stop();
    setPlayingId(null);
    run();
  }

  async function onDownload() {
    setDownload("working");
    const answers: Record<string, string> = {};
    for (const field of ASKED_FIELDS) {
      const entry = entries[field.id];
      answers[field.id] = entry?.status === "filled" ? entry.value : "";
    }
    const ok = await downloadFilledPdf(answers);
    setDownload(ok ? "idle" : "error");
  }

  return (
    <section className="check" aria-labelledby="check-heading">
      <div className="check-head">
        <span className="badge badge-accent">Step 3 of 4</span>
        <h2 id="check-heading" className="check-title">Check your answers</h2>
        <p className="muted">
          Play each answer to hear it read back in Hindi. Tap &quot;Yes, correct&quot; for each one. Nothing is final until you do.
        </p>
        {demo ? <span className="badge">Demo data</span> : null}
      </div>

      <ul className="check-list">
        {SAMPLE_FIELDS.map((field) => {
          if (field.kind === "locked") {
            return (
              <li key={field.id} className="check-row check-row-locked">
                <div className="check-row-head">
                  <span className="check-label">{field.label}</span>
                  <span className="badge">Left for you</span>
                </div>
                <p className="hint">{field.locked_note}</p>
              </li>
            );
          }
          const entry = entries[field.id];
          const isConfirmed = Boolean(confirmed[field.id]);
          const isFilled = entry?.status === "filled";
          const shown = isFilled ? entry.value : "Skipped. Left empty.";
          return (
            <li key={field.id} className={isConfirmed ? "check-row is-confirmed" : "check-row"}>
              <div className="check-row-head">
                <span className="check-label">{field.label}</span>
                <span className={isConfirmed ? "badge badge-accent" : "badge"}>
                  {isConfirmed ? "Confirmed" : "Not confirmed yet"}
                </span>
              </div>
              <p className="check-value">{shown}</p>
              {editId === field.id ? (
                <AnswerEditor
                  kind={field.kind}
                  label={field.label}
                  initial={isFilled ? entry.value : ""}
                  onSave={(value) => {
                    setEditId(null);
                    moveOn(() => onEdit(field.id, value));
                  }}
                  onCancel={() => setEditId(null)}
                />
              ) : (
                <div className="check-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => void play(field)}
                    aria-label={`Play the read-back for ${field.label}`}
                  >
                    {playingId === field.id ? "Playing…" : "Play"}
                  </button>
                  {tapId === field.id ? (
                    <button type="button" className="btn btn-primary" onClick={() => tapToHear(field.id)}>
                      Tap to hear it
                    </button>
                  ) : null}
                  <button type="button" className="btn btn-ghost" onClick={() => moveOn(() => onChange(field.id))}>
                    Change it
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setEditId(field.id)}
                    aria-label={`Edit the answer for ${field.label}`}
                  >
                    Edit
                  </button>
                  {isConfirmed ? null : (
                    <button type="button" className="btn btn-primary" onClick={() => moveOn(() => onConfirm(field.id))}>
                      Yes, correct
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {playNote ? <p className="notice" role="status">{playNote}</p> : null}

      <div className="check-footer">
        <p className="hint" role="status">
          {ready
            ? "All answers confirmed. You can download the filled PDF."
            : `${total - pendingCount} of ${total} answers confirmed. Confirm the rest to unlock the download.`}
        </p>
        <p className="check-notice">
          The signature and declaration are left empty. You sign and agree to them yourself, then submit the form yourself.
        </p>
        <button
          type="button"
          className="btn btn-primary check-download"
          onClick={() => void onDownload()}
          disabled={!ready || download === "working"}
        >
          {download === "working" ? "Making the PDF…" : "Download filled PDF"}
        </button>
        {download === "error" ? (
          <p className="notice" role="alert">The PDF could not be made. Please try again.</p>
        ) : null}
      </div>
    </section>
  );
}
