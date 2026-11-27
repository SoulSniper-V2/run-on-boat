"use client";

import { useState } from "react";

export default function LaunchForm({ repo, gitRef, login }: { repo: string; gitRef: string | null; login: string }) {
  const [size, setSize] = useState("small");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; actionUrl?: string } | null>(null);

  async function launch() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/launch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repo, ref: gitRef, size }),
      });
      const j = await r.json();
      if (!r.ok) {
        if (r.status === 401) {
          window.location.href = `/auth/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
          return;
        }
        setError({ message: j.message || "Could not start the sandbox.", actionUrl: j.actionUrl });
        setBusy(false);
        return;
      }
      window.location.href = `/launch/${j.id}`;
    } catch {
      setError({ message: "Network error. Try again." });
      setBusy(false);
    }
  }

  return (
    <>
      <h2>Run it in your boat sandbox</h2>
      <p className="muted small" style={{ marginTop: 0 }}>
        Signed in as <b style={{ color: "var(--text)" }}>{login}</b>. The sandbox is created on your boat account,
        gets none of your secrets, and stops by itself after 1 hour.
      </p>
      <div className="row" style={{ marginTop: 12 }}>
        <select value={size} onChange={(e) => setSize(e.target.value)} style={{ width: "auto" }} aria-label="Sandbox size">
          <option value="small">small · 2 vCPU, 4 GB · ~$0.018/h</option>
          <option value="default">default · 4 vCPU, 8 GB · ~$0.036/h</option>
        </select>
        <button className="btn big" onClick={launch} disabled={busy}>
          {busy ? "Creating sandbox…" : "Launch"}
        </button>
      </div>
      {error && (
        <div className="notice error" style={{ marginTop: 14 }}>
          {error.message}{" "}
          {error.actionUrl && (
            <a href={error.actionUrl} target="_blank" rel="noreferrer">
              Open boat
            </a>
          )}
        </div>
      )}
      <form method="post" action="/auth/logout" style={{ marginTop: 16 }}>
        <button className="linkbtn small" type="submit">Sign out</button>
      </form>
    </>
  );
}
