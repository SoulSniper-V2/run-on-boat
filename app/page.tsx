import BadgeMaker from "./BadgeMaker";
import { BOAT_SCOPES, DEMO_REPO, appUrl } from "@/lib/config";

export const dynamic = "force-static";

const SCOPE_WHY: Record<string, string> = {
  "account.read": "see who signed in",
  "sandbox.create": "create the sandbox, on your account",
  "sandbox.read": "check when it is ready",
  exec: "clone, install and start the repo inside it",
  host: "publish the app's port on an on.boat.dev URL",
  "sandbox.delete-own": "delete a sandbox it created, when you click Delete",
};

const CONFIG_EXAMPLE = `{
  "cwd": "web",
  "install": "pnpm install",
  "build": "pnpm build",
  "start": "pnpm start",
  "port": 3000,
  "node": "22",
  "env": { "NODE_ENV": "production" }
}`;

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>
          One click from a README
          <br />
          to <span className="grad">a live app</span>.
        </h1>
        <p>
          A &ldquo;Run on boat&rdquo; button for GitHub repos. Whoever clicks it signs in with boat and gets the
          repo cloned, started and published on a URL, in a sandbox on their own boat account.
        </p>
        <div style={{ marginTop: 22 }}>
          <a href={`/run?repo=${DEMO_REPO}`}>
            <img src="/badge.svg" alt="Run on boat" height={32} />
          </a>
        </div>
      </section>

      <BadgeMaker origin={appUrl()} />

      <section className="panel" id="how" style={{ marginTop: 16 }}>
        <h2>How it works</h2>
        <div className="steps">
          <div className="step"><span className="n">01</span><b>Click the button</b>It opens <code>/run?repo=owner/name</code>.</div>
          <div className="step"><span className="n">02</span><b>Sign in with boat</b>You see exactly what this app asks for, and allow it.</div>
          <div className="step"><span className="n">03</span><b>A sandbox starts</b>On your account, with none of your secrets. It stops by itself after 1 hour.</div>
          <div className="step"><span className="n">04</span><b>It runs</b>The repo is cloned, installed and started. You get a live URL.</div>
        </div>
      </section>

      <div className="grid2">
        <section className="panel">
          <h2>What it can run</h2>
          <ul className="clean">
            <li><b>Node</b>: <code>package.json</code> with a <code>dev</code> or <code>start</code> script. npm, pnpm, yarn or bun, picked from the lockfile. <code>.nvmrc</code> is respected.</li>
            <li><b>Docker</b>: a <code>Dockerfile</code>, on the port it <code>EXPOSE</code>s.</li>
            <li><b>Compose</b>: <code>docker-compose.yml</code> or <code>compose.yaml</code>.</li>
            <li><b>Static</b>: an <code>index.html</code> at the root.</li>
          </ul>
          <p className="muted small">The port is found by watching what the app listens on, so it does not have to be 3000.</p>
        </section>
        <section className="panel">
          <h2>What it asks boat for</h2>
          <ul className="clean">
            {BOAT_SCOPES.map((s) => (
              <li key={s}>
                <code>{s}</code> <span className="muted">to {SCOPE_WHY[s]}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">
            Tokens stay on the server, encrypted. They never go in a URL, a log or your browser. Disconnect at any
            time in the boat dashboard under OAuth apps.
          </p>
        </section>
      </div>

      <section className="panel" id="config" style={{ marginTop: 16 }}>
        <h2>Optional: <code>.run-on-boat.json</code></h2>
        <p className="muted small" style={{ marginTop: 0 }}>
          Add this file to the root of the repo when the defaults are not right, for example for a monorepo. Every
          field is optional.
        </p>
        <div className="snippet">
          <pre>{CONFIG_EXAMPLE}</pre>
        </div>
        <ul className="clean small muted">
          <li><code>cwd</code>: run in this subfolder.</li>
          <li><code>install</code>, <code>build</code>, <code>start</code>: shell commands. With <code>start</code> set, detection is skipped.</li>
          <li><code>port</code>: sets <code>PORT</code>. The listening port is still detected.</li>
          <li><code>node</code>: a Node version for nvm. <code>env</code>: extra environment variables (not secrets: the file is public).</li>
        </ul>
      </section>
    </>
  );
}
