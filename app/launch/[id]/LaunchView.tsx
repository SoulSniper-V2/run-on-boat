"use client";

import { useEffect, useRef, useState } from "react";

type State = {
  repo?: string;
  ref?: string | null;
  sandboxId?: string;
  size?: string;
  phase?: string;
  message?: string;
  kind?: string | null;
  start?: string | null;
  port?: number | null;
  url?: string | null;
  log?: string;
  sandboxState?: string;
  archiveAfter?: string | null;
  error?: string;
  actionUrl?: string;
};

const STEPS: { key: string; label: string }[] = [
  { key: "provisioning", label: "Start a sandbox on your boat account" },
  { key: "cloning", label: "Clone the repo" },
  { key: "installing", label: "Install dependencies" },
  { key: "building", label: "Build" },
  { key: "starting", label: "Start the app and find its port" },
  { key: "ready", label: "Publish a live URL" },
];
const ORDER = ["provisioning", "cloning", "detecting", "installing", "building", "starting", "ready"];
const TERMINAL = new Set(["failed", "deleted", "stopped"]);

// eslint-disable-next-line no-control-regex
const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, "").replace(/\r(?!\n)/g, "\n");

function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn secondary"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1400); })}
    >
      {done ? "Copied" : label}
    </button>
  );
}

export default function LaunchView({ id }: { id: string }) {
  const [s, setS] = useState<State>({ phase: "provisioning" });
  const [reached, setReached] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [httpError, setHttpError] = useState<string | null>(null);
  const logRef = useRef<HTMLPreElement>(null);
  const stick = useRef(true);
  const failedAt = useRef<string | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      let delay = 2500;
      try {
        const r = await fetch(`/api/launch/${id}`, { cache: "no-store" });
        const j = (await r.json()) as State;
        if (r.status === 401) {
          window.location.href = `/auth/login?next=${encodeURIComponent(`/launch/${id}`)}`;
          return;
        }
        if (!r.ok) {
          setHttpError(j.message || "Could not read the launch.");
          delay = r.status === 404 ? 0 : 6000;
        } else {
          setHttpError(null);
          setS((prev) => ({ ...prev, ...j, log: j.log ?? prev.log }));
          const idx = ORDER.indexOf(j.phase || "");
          if (idx >= 0) setReached((r0) => Math.max(r0, idx));
          if (j.phase === "failed") failedAt.current = failedAt.current ?? (ORDER[reached] || "cloning");
          if (TERMINAL.has(j.phase || "")) delay = 0;
          if (j.phase === "ready" || j.phase === "exited") delay = 8000;
        }
      } catch {
        delay = 5000;
      }
      if (!stop && delay > 0) timer = setTimeout(tick, delay);
    }
    tick();
    return () => { stop = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const el = logRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [s.log]);

  async function del() {
    if (!confirm("Delete this sandbox and all its data? This cannot be undone.")) return;
    setDeleting(true);
    const r = await fetch(`/api/launch/${id}/delete`, { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setDeleting(false);
    if (r.ok) setS((p) => ({ ...p, phase: "deleted", message: "Sandbox deleted.", url: null }));
    else alert(j.message || "Could not delete the sandbox.");
  }

  const phase = s.phase || "provisioning";
  const failed = phase === "failed";
  const live = (phase === "ready" || phase === "exited") && s.url;
  const curIdx = ORDER.indexOf(phase);

  function stepClass(key: string) {
    const k = ORDER.indexOf(key);
    const at = curIdx >= 0 ? curIdx : reached;
    if (live) return "done";
    if (failed) {
      if (k < reached) return "done";
      if (k === reached || (key === "starting" && reached === ORDER.indexOf("detecting"))) return "failed";
      return "";
    }
    if (k < at || (key === "starting" && at > ORDER.indexOf("starting"))) return "done";
    if (k === at || (key === "cloning" && phase === "detecting")) return "active";
    return "";
  }

  return (
    <div style={{ marginTop: 28 }}>
      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <div className="muted small">Running</div>
            <h1 style={{ margin: 0, fontSize: 24 }}>
              {s.repo ? <a href={`https://github.com/${s.repo}`} style={{ color: "inherit" }}>{s.repo}</a> : "…"}
              {s.ref && <span className="muted" style={{ fontSize: 15 }}> @ {s.ref}</span>}
            </h1>
          </div>
          {s.sandboxId && phase !== "deleted" && (
            <button className="btn danger" onClick={del} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete sandbox"}
            </button>
          )}
        </div>

        {live && (
          <div className="live" style={{ marginTop: 18 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 650 }}>{phase === "exited" ? "The app stopped" : "It's live"}</div>
              <div className="url">{s.url!.replace(/\?_token=.*$/, "")}</div>
            </div>
            <div className="row">
              <Copy text={s.url!} label="Copy link" />
              <a className="btn big" href={s.url!} target="_blank" rel="noreferrer">Open app ↗</a>
            </div>
          </div>
        )}
        {live && (
          <p className="muted small" style={{ marginBottom: 0 }}>
            The link holds an access token: anyone who has the full link can open the app. A dev server can take a
            few seconds to answer the first request.
          </p>
        )}

        {httpError && <div className="notice error" style={{ marginTop: 14 }}>{httpError}</div>}
        {(failed || phase === "stopped" || phase === "deleted") && (
          <div className={`notice ${failed ? "error" : ""}`} style={{ marginTop: 14 }}>{s.message}</div>
        )}

        <ul className="progress">
          {STEPS.map((st) => {
            const c = stepClass(st.key);
            return (
              <li key={st.key} className={c}>
                <span className="dot">{c === "done" ? "✓" : c === "failed" ? "✕" : ""}</span>
                <span>
                  {st.label}
                  {c === "active" && s.message && <span className="muted"> · {s.message}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Log</h2>
          {s.start && <code className="small">{s.start}</code>}
        </div>
        <pre
          className="log"
          ref={logRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          }}
        >
          {s.log ? stripAnsi(s.log) : "Waiting for the sandbox…"}
        </pre>
      </section>

      {s.sandboxId && (
        <section className="panel">
          <h2>Your sandbox</h2>
          <dl className="kv">
            <dt>Sandbox</dt><dd><code>{s.sandboxId}</code></dd>
            <dt>Size</dt><dd>{s.size}</dd>
            {s.port ? (<><dt>Port</dt><dd>{s.port}</dd></>) : null}
            {s.archiveAfter && phase !== "deleted" ? (<><dt>Auto-stop</dt><dd>{new Date(s.archiveAfter).toLocaleTimeString()}</dd></>) : null}
          </dl>
          <div className="row" style={{ marginTop: 14 }}>
            <a className="btn secondary" href="https://boat.dev/dashboard?tab=sandboxes" target="_blank" rel="noreferrer">
              Open in boat (desktop, SSH, stop) ↗
            </a>
          </div>
          <p className="muted small">
            From the boat CLI: <code>boat ssh {s.sandboxId}</code> (the code is in <code>~/app</code>) ·{" "}
            <code>boat extend {s.sandboxId} --hours 4</code>
          </p>
        </section>
      )}
    </div>
  );
}
