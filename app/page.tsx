// Placeholder home page. The real screens come in later tasks.
export default function Home() {
  return (
    <main className="container" style={{ padding: "var(--space-16) var(--space-6)" }}>
      <span className="badge badge-accent">Server ready</span>
      <h1 style={{ fontSize: "var(--text-2xl)", marginTop: "var(--space-4)" }}>Fillup</h1>
      <p style={{ color: "var(--color-text-2)", marginTop: "var(--space-3)" }}>
        Speech, voice and chat routes are in place at /api/stt, /api/tts and /api/chat.
      </p>
      <a className="btn btn-primary" href="/fill" style={{ marginTop: "var(--space-6)" }}>
        Open the Fill screen
      </a>
    </main>
  );
}
