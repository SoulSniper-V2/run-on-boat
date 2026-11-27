"use client";

import { useMemo, useState } from "react";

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

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn secondary"
      onClick={() => {
        navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        });
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export default function BadgeMaker({ origin }: { origin: string }) {
  const [value, setValue] = useState("");
  const parsed = useMemo(() => normalize(value), [value]);
  const example = parsed ?? { slug: "owner/repo", ref: null };

  const runUrl = `${origin}/run?repo=${example.slug}${example.ref ? `&ref=${encodeURIComponent(example.ref)}` : ""}`;
  const badge = `${origin}/badge.svg`;
  const md = `[![Run on boat](${badge})](${runUrl})`;
  const html = `<a href="${runUrl}"><img src="${badge}" alt="Run on boat" height="32"></a>`;

  return (
    <section className="panel" id="badge">
      <h2>Make a button for your repo</h2>
      <p className="muted small" style={{ marginTop: 0 }}>
        Paste a public GitHub repository. Put the markdown in your README.
      </p>
      <div className="row">
        <input
          className="grow"
          type="text"
          placeholder="github.com/owner/repo"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="GitHub repository"
        />
        <a
          className="btn"
          href={parsed ? runUrl.replace(origin, "") : undefined}
          aria-disabled={!parsed}
          style={parsed ? undefined : { opacity: 0.55, pointerEvents: "none" }}
        >
          Try it
        </a>
      </div>
      {value && !parsed && <p className="small" style={{ color: "var(--danger)" }}>That does not look like owner/repo.</p>}

      <div className="label">Preview</div>
      <div style={{ marginTop: 8 }}>
        <a href={parsed ? runUrl.replace(origin, "") : "#badge"}>
          <img src="/badge.svg" alt="Run on boat" height={32} />
        </a>
      </div>

      <div className="label">Markdown</div>
      <div className="snippet">
        <pre>{md}</pre>
        <Copy text={md} />
      </div>
      <div className="label">HTML</div>
      <div className="snippet">
        <pre>{html}</pre>
        <Copy text={html} />
      </div>
      <div className="label">Plain link</div>
      <div className="snippet">
        <pre>{runUrl}</pre>
        <Copy text={runUrl} />
      </div>
    </section>
  );
}
