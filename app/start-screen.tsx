"use client";
// The Start screen: pick a language, then a form. Only Hindi is wired up.
// Tamil and Bengali are shown as "coming soon" and cannot be picked.
import { useState } from "react";
import "./start.css";
import { LANGUAGES, languageFromParam, type LanguageId } from "../lib/languages";
import { SAMPLE_FORM_TITLE } from "../lib/sample-form";
import PdfUpload from "./pdf-upload";

export default function StartScreen() {
  const [chosen, setChosen] = useState<LanguageId>(languageFromParam(null).id);
  const language = languageFromParam(chosen);

  return (
    <main className="container start-page">
      <header className="start-top">
        <span className="badge badge-accent">Fillup</span>
        <h1 className="start-title">Say it, it&apos;s filled.</h1>
        <p className="start-lede">
          Fill in an English form just by answering aloud in your own language. The English answer
          appears in the box while you watch.
        </p>
      </header>

      <section className="card start-card" aria-labelledby="language-heading">
        <p className="label" id="language-heading">1. Choose your language</p>
        <div className="lang-grid" role="radiogroup" aria-labelledby="language-heading">
          {LANGUAGES.map((l) => {
            const selected = l.id === language.id;
            return (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!l.ready}
                className={selected ? "lang-option lang-option-selected" : "lang-option"}
                onClick={() => setChosen(l.id)}
              >
                <span className="lang-text">
                  <span className="lang-native" lang={l.sarvamCode.slice(0, 2)}>{l.native}</span>
                  <span className="lang-name">{l.name}</span>
                </span>
                {l.ready ? (
                  <span className="lang-state">{selected ? "Selected" : "Ready"}</span>
                ) : (
                  <span className="badge">Coming soon</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card start-card" aria-labelledby="form-heading">
        <p className="label" id="form-heading">2. Choose a form</p>
        <div className="form-option">
          <div className="form-option-text">
            <h2 className="form-title">{SAMPLE_FORM_TITLE}</h2>
            <p className="hint">
              Made-up details for a demo. Five questions. The signature and declaration are left
              empty for you.
            </p>
          </div>
          <a
            className="btn btn-primary"
            href={`/fill?lang=${language.id}&form=sample`}
          >
            Start in {language.name}
          </a>
        </div>
        <div className="form-option">
          <div className="form-option-text">
            <h2 className="form-title">Your own fillable PDF</h2>
            <p className="hint">
              Only the tested form works for now. Scanned or non-fillable PDFs are not supported.
            </p>
            <p className="hint start-sample-link">
              Want to try it? <a href="/forms/sample-job-application.pdf" download>Download the tested sample PDF</a>, then choose it here.
            </p>
          </div>
          <PdfUpload languageId={language.id} />
        </div>
      </section>

      <p className="hint start-foot">
        No account. Your answers stay in this tab and are gone when you close it.
      </p>
    </main>
  );
}
