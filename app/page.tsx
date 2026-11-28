import { Cta } from "@/components/cta";
import { Hero } from "@/components/hero";
import { BOAT_SCOPES, DEMO_REPO, appUrl } from "@/lib/config";

export const dynamic = "force-static";

const WHY: Record<string, string> = {
  "account.read": "Know who signed in.",
  "sandbox.create": "Start the sandbox, on your account.",
  "sandbox.read": "See when it is ready.",
  exec: "Clone, install and start the repo inside it.",
  host: "Publish the app's port on an on.boat.dev URL.",
  "sandbox.delete-own": "Delete a sandbox it started, when you ask it to.",
};

// Real launcher output for the demo repo, trimmed of blank lines.
const LOG: { t: string; k?: "step" | "cmd" | "dim" | "ok" }[] = [
  { t: "==> Cloning github.com/SoulSniper-V2/run-on-boat-demo", k: "step" },
  { t: "Cloning into '/home/user/app'...", k: "dim" },
  { t: "==> Working out how to run it", k: "step" },
  { t: "Kind: node" },
  { t: "Start: npm run dev" },
  { t: "==> Installing dependencies", k: "step" },
  { t: "$ npm install --no-audit --no-fund", k: "cmd" },
  { t: "up to date in 392ms", k: "dim" },
  { t: "==> Starting: npm run dev", k: "step" },
  { t: "> node server.js", k: "dim" },
  { t: "Listening on http://0.0.0.0:3000" },
  { t: "==> Listening on port 3000", k: "ok" },
];

const RUNS: [string, React.ReactNode][] = [
  [".run-on-boat.json", "Whatever the file says. See below."],
  ["package.json", <>The <code>dev</code> script, else <code>start</code> after <code>build</code>, else <code>build</code> and <code>preview</code>. npm, pnpm, yarn or bun, from <code>packageManager</code> or the lockfile. <code>.nvmrc</code> is respected.</>],
  ["Dockerfile", <>Built and run, on the port it <code>EXPOSE</code>s.</>],
  ["compose.yaml", <>Started with <code>docker compose up --build</code>. A <code>docker-compose.yml</code> is found too.</>],
  ["index.html", "Served as a static site."],
];

const CONFIG = `{
  "cwd": "web",
  "install": "pnpm install",
  "build": "pnpm build",
  "start": "pnpm start",
  "port": 3000,
  "node": "22",
  "env": { "NODE_ENV": "production" }
}`;

const code = "font-mono text-[0.9em] text-foreground";

export default function Home() {
  return (
    <>
      <Hero origin={appUrl()} demoRepo={DEMO_REPO} />

      <section id="how" className="scroll-mt-6 border-t">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-2 md:gap-16 md:py-28">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.03em]">From a click to a live URL</h2>
            <ol className="mt-8 space-y-6 [counter-reset:step]">
              {[
                ["They sign in with boat.", "boat shows exactly what this app asks for, and they allow it. No API key is pasted anywhere."],
                ["A sandbox starts on their account.", "A full Linux machine, with none of their secrets or credentials in it. It stops by itself after an hour."],
                ["Your repo is cloned and started.", "The launcher works out how to run it, installs, builds and starts it, then watches which port it opens."],
                ["They get a live URL.", "The port is published on on.boat.dev. The page shows the log, the link, and the sandbox in their boat dashboard."],
              ].map(([title, body]) => (
                <li key={title} className="relative pl-10 [counter-increment:step] before:absolute before:top-0 before:left-0 before:grid before:size-6 before:place-items-center before:rounded-full before:border before:font-mono before:text-xs before:text-muted-foreground before:content-[counter(step)]">
                  <p className="font-medium">{title}</p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{body}</p>
                </li>
              ))}
            </ol>
          </div>

          <figure className="dark min-w-0 self-start overflow-hidden rounded-lg border bg-card text-card-foreground shadow-[0_30px_60px_-30px_rgb(10_15_40/0.55)]">
            <div className="flex items-center justify-between border-b px-4 py-2.5">
              <span className="font-mono text-xs text-muted-foreground">~/.run-on-boat/log.txt</span>
              <span className="flex gap-1.5" aria-hidden>
                <span className="size-2 rounded-full bg-muted-foreground/30" />
                <span className="size-2 rounded-full bg-muted-foreground/30" />
                <span className="size-2 rounded-full bg-muted-foreground/30" />
              </span>
            </div>
            <pre className="overflow-x-auto px-4 py-4 font-mono text-[12.5px] leading-[1.75]">
              {LOG.map((l, i) => (
                <div
                  key={i}
                  className={
                    l.k === "step"
                      ? "font-medium text-primary"
                      : l.k === "ok"
                        ? "font-medium text-ok"
                        : l.k === "cmd"
                          ? "text-foreground"
                          : l.k === "dim"
                            ? "text-muted-foreground"
                            : "text-foreground/85"
                  }
                >
                  {l.t}
                </div>
              ))}
            </pre>
            <figcaption className="border-t px-4 py-2.5 text-xs text-muted-foreground">
              The launcher&rsquo;s output for the demo repo.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="border-t bg-muted/60">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:py-28">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.03em]">What it runs</h2>
            <p className="mt-3 max-w-sm leading-relaxed text-muted-foreground">
              It looks at the repo in this order and takes the first match. The port doesn&rsquo;t have to be 3000:
              it is read from what the app actually listens on, and apps that only listen on localhost are relayed.
            </p>
          </div>
          <dl className="divide-y border-y">
            {RUNS.map(([file, what]) => (
              <div key={file} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                <dt className="font-mono text-sm text-foreground">{file}</dt>
                <dd className="leading-relaxed text-muted-foreground [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:text-foreground">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="config" className="border-t">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:py-28">
          <pre className="order-2 min-w-0 self-start overflow-x-auto rounded-lg border bg-card px-5 py-5 font-mono text-[13px] leading-[1.8] md:order-1">
            <span className="mb-3 block text-xs text-muted-foreground">.run-on-boat.json</span>
            {CONFIG}
          </pre>
          <div className="order-1 md:order-2">
            <h2 className="text-3xl font-semibold tracking-[-0.03em]">When the defaults are wrong</h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              Add <span className={code}>.run-on-boat.json</span> to the root of the repo, for a monorepo or an app
              that needs a particular command. Every field is optional.
            </p>
            <ul className="mt-6 space-y-2.5 leading-relaxed text-muted-foreground">
              <li><span className={code}>cwd</span> runs everything in a subfolder.</li>
              <li><span className={code}>install</span>, <span className={code}>build</span> and <span className={code}>start</span> are shell commands. With <span className={code}>start</span> set, detection is skipped.</li>
              <li><span className={code}>port</span> sets <span className={code}>PORT</span>; <span className={code}>node</span> picks a Node version.</li>
              <li><span className={code}>env</span> is for plain settings, not secrets: the file is public.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-2 md:gap-16 md:py-28">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.03em]">Their account, their sandbox</h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              The person who clicks pays for the sandbox they start: on boat a small one is $0.018 an hour, billed by
              the second, and it stops itself after an hour. You, the repo owner, pay nothing.
            </p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Sign-in tokens stay on this app&rsquo;s server, encrypted. They never go in a URL, a log or the browser.
              Anyone can disconnect it in the boat dashboard under OAuth apps, where it is listed as Launchpad.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-muted-foreground">What it asks boat for, and why</h3>
            <dl className="mt-4 divide-y border-y">
              {BOAT_SCOPES.map((s) => (
                <div key={s} className="grid gap-1 py-3.5 sm:grid-cols-[10.5rem_1fr] sm:gap-6">
                  <dt className="font-mono text-sm text-foreground">{s}</dt>
                  <dd className="text-muted-foreground">{WHY[s]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <Cta />
    </>
  );
}
