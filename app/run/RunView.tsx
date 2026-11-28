"use client";

import { Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Sail } from "@/components/logo";
import { Wake } from "@/components/wake";
import { cn } from "@/lib/utils";

type Info = { description: string | null; stargazers_count: number; language: string | null };

type Props = {
  owner: string;
  name: string;
  gitRef: string | null;
  configured: boolean;
  login: string | null;
  next: string;
  authError: string | null;
};

const boatBtn =
  "inline-flex h-12 items-center gap-2.5 rounded-md bg-primary px-5 text-[15px] font-medium text-primary-foreground shadow-[0_12px_30px_-12px_color-mix(in_oklch,var(--primary)_70%,transparent)] transition-[filter] hover:brightness-110 disabled:opacity-60";

export default function RunView({ owner, name, gitRef, configured, login, next, authError }: Props) {
  const boat = useRef<HTMLElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [missing, setMissing] = useState(false);
  const [size, setSize] = useState<"small" | "default">("small");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; actionUrl?: string } | null>(authError ? { message: authError } : null);

  // Repo details come from GitHub's public API, called from the browser.
  useEffect(() => {
    fetch(`https://api.github.com/repos/${owner}/${name}`, { headers: { accept: "application/vnd.github+json" } })
      .then((r) => {
        if (r.status === 404) setMissing(true);
        return r.ok ? r.json() : null;
      })
      .then((j) => j && setInfo(j))
      .catch(() => {});
  }, [owner, name]);

  async function launch() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/launch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repo: `${owner}/${name}`, ref: gitRef, size }),
      });
      const j = await r.json();
      if (r.status === 401) {
        window.location.href = `/auth/login?next=${encodeURIComponent(next)}`;
        return;
      }
      if (!r.ok) {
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
    <section className="relative isolate overflow-hidden">
      <Wake boat={boat} clear={text} heading={0.42} reach={0.7} intensity={0.9} edge={0.12} className="-z-10" />
      <div className="mx-auto max-w-6xl px-6 pt-12 pb-64 md:pt-20 md:pb-56">
        <div className="ml-auto max-w-xl md:mr-[8%]">
          <div ref={text}>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <img src={`https://avatars.githubusercontent.com/${owner}?s=64`} alt="" width={24} height={24} className="size-6 rounded-full border" />
              <a href={`https://github.com/${owner}`} className="hover:text-foreground">{owner}</a>
              {info?.language && <span>· {info.language}</span>}
              {info && (
                <span className="inline-flex items-center gap-1">
                  · <Star className="size-3.5" /> {info.stargazers_count.toLocaleString()}
                </span>
              )}
            </div>
            <h1 className="mt-4 text-[clamp(2.2rem,6vw,3.5rem)] leading-[1.02] font-semibold tracking-[-0.04em] break-words">
              <a href={`https://github.com/${owner}/${name}`} className="hover:underline hover:decoration-2 hover:underline-offset-8">{name}</a>
            </h1>
            {gitRef && (
              <p className="mt-2 font-mono text-sm text-muted-foreground">at {gitRef}</p>
            )}
            <p className="mt-5 text-[17px] leading-relaxed text-pretty text-muted-foreground">
              {info?.description ?? (missing ? "GitHub doesn't show this repository publicly. Only public repos can run." : " ")}
            </p>

            <div className="mt-8 border-t pt-6">
              {!configured ? (
                <p className="leading-relaxed text-muted-foreground">
                  This deployment isn&rsquo;t connected to boat yet, so sign in is off for now. Check back soon.
                </p>
              ) : login ? (
                <>
                  <p className="leading-relaxed text-muted-foreground">
                    Signed in to boat as <span className="font-medium text-foreground">{login}</span>. The sandbox runs on
                    your account with none of your secrets in it, and stops by itself after an hour.
                  </p>
                  <fieldset className="mt-5 flex flex-wrap gap-2" aria-label="Sandbox size">
                    {(
                      [
                        ["small", "Small", "2 vCPU · 4 GB · $0.018/h"],
                        ["default", "Default", "4 vCPU · 8 GB · $0.036/h"],
                      ] as const
                    ).map(([v, label, spec]) => (
                      <label
                        key={v}
                        className={cn(
                          "flex cursor-pointer flex-col rounded-md border px-3.5 py-2.5 text-sm transition-colors",
                          size === v ? "border-primary bg-primary/5" : "hover:bg-secondary",
                        )}
                      >
                        <input type="radio" name="size" value={v} checked={size === v} onChange={() => setSize(v)} className="sr-only" />
                        <span className="font-medium">{label}</span>
                        <span className="font-mono text-xs text-muted-foreground">{spec}</span>
                      </label>
                    ))}
                  </fieldset>
                </>
              ) : (
                <p className="leading-relaxed text-muted-foreground">
                  Sign in with boat to run it in a sandbox on your own account. A small one costs about $0.018 an hour and
                  stops by itself after an hour. No boat account? <a className="text-foreground underline underline-offset-4" href="https://boat.dev">Make one at boat.dev</a>.
                </p>
              )}
            </div>
          </div>

          <div className="mt-7 flex flex-row-reverse flex-wrap items-center justify-start gap-x-5 gap-y-3 md:flex-row">
              {!configured ? (
                <span ref={boat as React.RefObject<HTMLSpanElement>} aria-disabled className={cn(boatBtn, "cursor-not-allowed opacity-60 hover:brightness-100")}>
                  <Sail size={8} />
                  Sign in with boat
                </span>
              ) : login ? (
                <button ref={boat as React.RefObject<HTMLButtonElement>} className={boatBtn} onClick={launch} disabled={busy}>
                  <Sail size={8} />
                  {busy ? "Starting a sandbox…" : "Launch in my sandbox"}
                </button>
              ) : (
                <a ref={boat as React.RefObject<HTMLAnchorElement>} className={boatBtn} href={`/auth/login?next=${encodeURIComponent(next)}`}>
                  <Sail size={8} />
                  Sign in with boat
                </a>
              )}
              {login && (
                <form method="post" action="/auth/logout">
                  <button className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" type="submit">
                    Sign out
                  </button>
                </form>
              )}
            </div>

          {error && (
            <div role="alert" className="mt-5 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {error.message}{" "}
              {error.actionUrl && (
                <a className="font-medium underline underline-offset-4" href={error.actionUrl} target="_blank" rel="noreferrer">
                  Open boat
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
