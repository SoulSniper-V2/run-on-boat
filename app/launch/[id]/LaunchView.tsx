"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Sail } from "@/components/logo";
import { Wake } from "@/components/wake";
import { cn } from "@/lib/utils";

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
};

const STEPS = [
  { key: "provisioning", label: "Sandbox" },
  { key: "cloning", label: "Clone" },
  { key: "installing", label: "Install" },
  { key: "building", label: "Build" },
  { key: "starting", label: "Start" },
  { key: "ready", label: "Live" },
] as const;
const ORDER = ["provisioning", "cloning", "detecting", "installing", "building", "starting", "ready"];
const stepIndex = (phase: string) => {
  if (phase === "detecting") return 1;
  const i = STEPS.findIndex((s) => s.key === phase);
  return i;
};
const TERMINAL = new Set(["failed", "deleted", "stopped"]);

// eslint-disable-next-line no-control-regex
const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, "").replace(/\r(?!\n)/g, "\n");

function CopyLink({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1400); })}
      className="inline-flex h-12 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium transition-colors hover:bg-secondary"
    >
      {done ? <Check className="size-4 text-ok" /> : <Copy className="size-4" />}
      {done ? "Copied" : "Copy link"}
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
  const boat = useRef<HTMLAnchorElement>(null);
  const text = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      let delay = 2500;
      try {
        const r = await fetch(`/api/launch/${id}`, { cache: "no-store" });
        const j = (await r.json()) as State & { message?: string };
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
          if (idx >= 0) setReached((r0) => Math.max(r0, stepIndex(j.phase!)));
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
  }, [id]);

  useEffect(() => {
    const el = logRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [s.log]);

  async function del() {
    if (!confirm("Delete this sandbox and everything in it? This can't be undone.")) return;
    setDeleting(true);
    const r = await fetch(`/api/launch/${id}/delete`, { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setDeleting(false);
    if (r.ok) setS((p) => ({ ...p, phase: "deleted", message: "Sandbox deleted.", url: null }));
    else alert(j.message || "Could not delete the sandbox.");
  }

  const phase = s.phase || "provisioning";
  const failed = phase === "failed";
  const live = (phase === "ready" || phase === "exited") && !!s.url;
  const current = live ? STEPS.length - 1 : Math.max(reached, stepIndex(phase));
  const [owner, name] = (s.repo || "/").split("/");

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <Wake boat={boat} clear={text} heading={0.3} reach={0.6} edge={0.12} className="-z-10" />
        <div className="mx-auto max-w-6xl px-6 pt-12 pb-40 md:pt-16 md:pb-48">
          <div ref={text} className="max-w-2xl">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              {owner && <img src={`https://avatars.githubusercontent.com/${owner}?s=64`} alt="" width={24} height={24} className="size-6 rounded-full border" />}
              <span>{owner || "…"}</span>
              {s.ref && <span className="font-mono">· {s.ref}</span>}
            </div>
            <h1 className="mt-3 text-[clamp(2rem,5vw,3.25rem)] leading-[1.03] font-semibold tracking-[-0.04em] break-words">
              {s.repo ? <a className="hover:underline hover:decoration-2 hover:underline-offset-8" href={`https://github.com/${s.repo}`}>{name}</a> : "Launching"}
            </h1>
            <p className={cn("mt-4 min-h-7 text-[17px]", failed ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
              {live
                ? phase === "exited"
                  ? "The app stopped. The link stays up while the sandbox runs."
                  : "It's live, in a sandbox on your boat account."
                : httpError || s.message || "Starting your sandbox"}
            </p>

            <ol className="mt-8 grid grid-cols-6 gap-1.5" aria-label="Progress">
              {STEPS.map((st, i) => {
                const done = i < current || live;
                const here = i === current && !live && !TERMINAL.has(phase);
                const bad = failed && i === current;
                return (
                  <li key={st.key} className="min-w-0">
                    <div
                      className={cn(
                        "h-1.5 overflow-hidden rounded-full bg-border",
                        done && "bg-primary",
                        bad && "bg-destructive",
                      )}
                    >
                      {here && <div className="h-full w-1/2 animate-[pulse_1.4s_ease-in-out_infinite] rounded-full bg-primary/70 motion-reduce:animate-none" />}
                    </div>
                    <p className={cn("mt-2 truncate text-[11px] sm:text-xs", done || here ? "text-foreground" : "text-muted-foreground", bad && "text-destructive")}>
                      {st.label}
                    </p>
                  </li>
                );
              })}
            </ol>
            {live && (
              <p className="mt-6 truncate font-mono text-sm text-muted-foreground">
                {s.url!.replace(/\?_token=.*$/, "")}
              </p>
            )}
          </div>

          {live && (
            <div className="mt-8 flex">
              <div className="ml-auto flex flex-col items-end gap-3 md:flex-row md:items-center">
                <a
                  ref={boat}
                  href={s.url!}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 items-center gap-2.5 rounded-md bg-primary px-5 text-[15px] font-medium text-primary-foreground shadow-[0_12px_30px_-12px_color-mix(in_oklch,var(--primary)_70%,transparent)] transition-[filter] hover:brightness-110"
                >
                  <Sail size={8} /> Open the app
                </a>
                <CopyLink text={s.url!} />
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:py-20">
          <figure className="dark min-w-0 overflow-hidden rounded-lg border bg-card text-card-foreground">
            <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
              <span className="font-mono text-xs text-muted-foreground">~/.run-on-boat/log.txt</span>
              {s.start && <span className="truncate font-mono text-xs text-muted-foreground">{s.start}</span>}
            </div>
            <pre
              ref={logRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
              }}
              className="h-[360px] overflow-auto px-4 py-4 font-mono text-[12.5px] leading-[1.7] break-words whitespace-pre-wrap text-foreground/85"
            >
              {s.log ? stripAnsi(s.log) : "Waiting for the sandbox…"}
            </pre>
          </figure>

          <div>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">Your sandbox</h2>
            <dl className="mt-4 divide-y border-y text-sm">
              {[
                ["Sandbox", s.sandboxId ? <code className="font-mono">{s.sandboxId}</code> : "…"],
                ["Size", s.size ?? "…"],
                ["Port", s.port ?? "…"],
                ["Stops", s.archiveAfter && phase !== "deleted" ? new Date(s.archiveAfter).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "…"],
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="truncate">{v}</dd>
                </div>
              ))}
            </dl>
            <a
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
              href="https://boat.dev/dashboard?tab=sandboxes"
              target="_blank"
              rel="noreferrer"
            >
              Open it in boat for the desktop, SSH or stop <ExternalLink className="size-3.5" />
            </a>
            {s.sandboxId && (
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                From the boat CLI, <code className="font-mono text-foreground">boat ssh {s.sandboxId}</code> opens a shell (the
                code is in <code className="font-mono text-foreground">~/app</code>), and{" "}
                <code className="font-mono text-foreground">boat extend {s.sandboxId} --hours 4</code> keeps it running longer.
              </p>
            )}
            {s.sandboxId && phase !== "deleted" && (
              <button
                onClick={del}
                disabled={deleting}
                className="mt-6 inline-flex h-9 items-center rounded-md border border-destructive/30 px-3 text-sm text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Delete sandbox"}
              </button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
