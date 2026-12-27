"use client";
// The "your own fillable PDF" control on the Start screen. The file is checked in the
// browser (lib/pdf-check.ts). Only the tested form starts the question flow.
import { useId, useState } from "react";
import "./pdf-upload.css";
import { checkPdfBytes, PDF_CHECK_MESSAGES, type PdfCheck } from "../lib/pdf-check";

type Notice = { tone: "error" | "ok"; text: string };

export default function PdfUpload({ languageId }: { languageId: string }) {
  const inputId = useId();
  const messageId = useId();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  async function onPick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setNotice(null);
    let status: PdfCheck;
    try {
      status = await checkPdfBytes(new Uint8Array(await file.arrayBuffer()));
    } catch {
      status = { status: "unreadable" };
    }
    setBusy(false);
    if (status.status === "supported") {
      setNotice({ tone: "ok", text: "This is the tested form. Starting the questions." });
      window.location.assign(`/fill?lang=${languageId}&form=sample`);
      return;
    }
    setNotice({ tone: "error", text: PDF_CHECK_MESSAGES[status.status] });
  }

  return (
    <div className="pdf-upload">
      <input
        id={inputId}
        className="pdf-input"
        type="file"
        accept="application/pdf,.pdf"
        disabled={busy}
        aria-describedby={notice ? messageId : undefined}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          void onPick(file);
          e.currentTarget.value = "";
        }}
      />
      <label htmlFor={inputId} className={busy ? "btn btn-ghost pdf-pick pdf-pick-busy" : "btn btn-ghost pdf-pick"}>
        {busy ? "Checking the PDF…" : "Choose a fillable PDF"}
      </label>
      {notice && (
        <p
          id={messageId}
          className={notice.tone === "error" ? "pdf-notice pdf-notice-error" : "pdf-notice pdf-notice-ok"}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          <span className="pdf-notice-tag">{notice.tone === "error" ? "Not accepted" : "Accepted"}</span>
          <span>{notice.text}</span>
        </p>
      )}
    </div>
  );
}
