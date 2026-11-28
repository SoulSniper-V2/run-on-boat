"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Wake } from "@/components/wake";
import { cn } from "@/lib/utils";

function normalize(input: string): { slug: string; ref: string | null } | null {
  let s = input.trim().replace(/^https?:\/\//i, "").replace(/^(www\.)?github\.com\//i, "");
  s = s.replace(/\.git$/i, "").replace(/\/+$/, "");
  let ref: string | null = null;
  const tree = s.match(/^([^/]+)\/([^/]+)\/tree\/(.+)$/);
  if (tree) {
    s = `${tree[1]}/${tree[2]}`;
    ref = tree[3];
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/.test(s)) return null;
  return { slug: s, ref };
}

function CopyButton({ text, className }: { text: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        })
      }
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary",
        className,
      )}
    >
      {done ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}
      {done ? "Copied" : "Copy"}
    </button>
  );
}

const TABS = ["Markdown", "HTML", "Link"] as const;

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

export function Hero({ origin, demoRepo }: { origin: string; demoRepo: string }) {
  const narrow = useNarrow();
  const boat = useRef<HTMLAnchorElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Markdown");
  const parsed = useMemo(() => normalize(value), [value]);
  const target = parsed ?? { slug: "owner/repo", ref: null };

  const runUrl = `${origin}/run?repo=${target.slug}${target.ref ? `&ref=${encodeURIComponent(target.ref)}` : ""}`;
  const badge = `${origin}/badge.svg`;
  const snippets = {
    Markdown: `[![Run on boat](${badge})](${runUrl})`,
    HTML: `<a href="${runUrl}"><img src="${badge}" alt="Run on boat" height="32"></a>`,
    Link: runUrl,
  } as const;

  return (
    <>
      <section className="relative isolate overflow-hidden">
        {/* On a phone the boat heads steeply up so its wake fans into the water below. */}
        <Wake boat={boat} clear={text} heading={narrow ? 0.55 : 0.3} reach={narrow ? 1.2 : 0.6} wavelength={narrow ? 15 : 19} className="-z-10" />
        <div className="mx-auto grid max-w-6xl gap-y-14 px-6 pt-14 pb-64 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:pt-20 md:pb-[22rem]">
          <div ref={text} className="max-w-[36rem]">
            <h1 className="text-[clamp(2.75rem,7vw,4.75rem)] leading-[0.96] font-semibold tracking-[-0.04em] text-balance">
              Let anyone run your repo in one click.
            </h1>
            <p className="mt-6 max-w-[33rem] text-[17px] leading-relaxed text-pretty text-muted-foreground">
              Put the button in your README. Whoever clicks it signs in with boat, and your repo is cloned, started and
              served on a live URL, in a sandbox on their own boat account.
            </p>
            <form
              className="mt-9 flex max-w-[32rem] flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                document.getElementById("button")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <label className="sr-only" htmlFor="repo">
                GitHub repository
              </label>
              <input
                id="repo"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="github.com/owner/repo"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                className="h-11 w-full min-w-0 rounded-md sm:flex-1 border border-input bg-card px-3.5 font-mono text-sm shadow-xs outline-none transition-shadow placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20"
              />
              <button
                type="submit"
                className="h-11 shrink-0 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-[filter] hover:brightness-110"
              >
                Get the button
              </button>
            </form>
            <p className={cn("mt-3 text-sm", value && !parsed ? "text-destructive" : "text-muted-foreground")}>
              {value && !parsed ? "That doesn't look like owner/repo." : "Any public GitHub repo. Or try the big button: it runs a small demo app."}
            </p>
          </div>

          <div className="flex justify-end pr-1 md:items-end md:justify-end md:pb-2">
            <a
              ref={boat}
              href={`/run?repo=${demoRepo}`}
              className="block rounded-[10px] shadow-[0_1px_0_rgb(0_0_0/0.04),0_12px_32px_-12px_color-mix(in_oklch,var(--primary)_55%,transparent)] transition-transform outline-offset-4 hover:-translate-y-0.5 motion-reduce:transition-none"
              aria-label="Run on boat: try it with the demo repo"
            >
              <img src="/badge.svg" alt="" width={280} height={64} className="block h-12 w-[210px] md:h-16 md:w-[280px]" />
            </a>
          </div>
        </div>
      </section>

      <section id="button" className="scroll-mt-6 border-t">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:py-28">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.03em]">Your button</h2>
            <p className="mt-3 max-w-sm leading-relaxed text-muted-foreground">
              {parsed ? (
                <>
                  For <span className="font-mono text-[0.92em] text-foreground">{parsed.slug}</span>
                  {parsed.ref ? (
                    <>
                      {" "}at <span className="font-mono text-[0.92em] text-foreground">{parsed.ref}</span>
                    </>
                  ) : null}
                  . Paste it near the top of your README.
                </>
              ) : (
                <>Type your repo above and the snippet fills in. Add <code className="font-mono text-[0.92em] text-foreground">&amp;ref=</code> to pin a branch or tag.</>
              )}
            </p>
            <div className="mt-8">
              <a href={parsed ? runUrl.replace(origin, "") : "#button"} className="inline-block">
                <img src="/badge.svg" alt="Run on boat" width={140} height={32} className="h-8" />
              </a>
            </div>
          </div>

          <div className="min-w-0 rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-2">
              <div className="flex" role="tablist" aria-label="Snippet format">
                {TABS.map((t) => (
                  <button
                    key={t}
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={cn(
                      "relative px-3 py-3 text-sm transition-colors",
                      tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t}
                    {tab === t && <span className="absolute inset-x-3 -bottom-px h-px bg-foreground" />}
                  </button>
                ))}
              </div>
              <CopyButton text={snippets[tab]} className="mr-1" />
            </div>
            <pre className="overflow-x-auto px-4 py-5 font-mono text-[13px] leading-relaxed break-all whitespace-pre-wrap text-foreground/90">
              {snippets[tab]}
            </pre>
          </div>
        </div>
      </section>
    </>
  );
}
