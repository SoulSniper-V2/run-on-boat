"use client";

import { useEffect, useState } from "react";

type Info = { description: string | null; stargazers_count: number; language: string | null; private: boolean; default_branch: string };

// Repo details come from GitHub's public API, called from the browser.
export default function RepoInfo({ owner, name, gitRef }: { owner: string; name: string; gitRef: string | null }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    fetch(`https://api.github.com/repos/${owner}/${name}`, { headers: { accept: "application/vnd.github+json" } })
      .then((r) => {
        if (r.status === 404) setMissing(true);
        return r.ok ? r.json() : null;
      })
      .then((j) => j && setInfo(j))
      .catch(() => {});
  }, [owner, name]);

  return (
    <div className="repo-card">
      <img src={`https://avatars.githubusercontent.com/${owner}?s=96`} alt="" width={48} height={48} />
      <div style={{ minWidth: 0 }}>
        <h1>
          <a href={`https://github.com/${owner}/${name}`} style={{ color: "inherit" }}>
            {owner}/{name}
          </a>
        </h1>
        <div className="repo-meta">
          {gitRef && <span>ref <code>{gitRef}</code></span>}
          {info?.language && <span>{info.language}</span>}
          {info && <span>★ {info.stargazers_count.toLocaleString()}</span>}
        </div>
        {info?.description && <p style={{ margin: "8px 0 0" }}>{info.description}</p>}
        {missing && (
          <p className="small" style={{ color: "var(--warn)", margin: "8px 0 0" }}>
            GitHub does not show this repository publicly. Only public repos can run.
          </p>
        )}
      </div>
    </div>
  );
}
