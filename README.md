# Run on boat

[![Run on boat](https://run-on-boat.vercel.app/badge.svg)](https://run-on-boat.vercel.app/run?repo=SoulSniper-V2/run-on-boat-demo)

A "Deploy to Vercel"-style button for GitHub READMEs. Whoever clicks it signs in with boat, and the repo is cloned, started and published on a live URL, in a [boat](https://boat.dev) sandbox **on their own account**.

**Make a button:** [run-on-boat.vercel.app](https://run-on-boat.vercel.app)

```md
[![Run on boat](https://run-on-boat.vercel.app/badge.svg)](https://run-on-boat.vercel.app/run?repo=OWNER/REPO)
```

Add `&ref=branch-or-tag` to pin a branch, tag or commit.

## What happens when someone clicks it

1. `/run?repo=owner/name` shows the repo and a **Sign in with boat** button (OAuth 2 with PKCE).
2. They pick a size and click **Launch**. A sandbox is created on *their* boat account (they pay for its compute). It gets `noEnv`: none of their secrets, credentials or boat access. It stops by itself after 1 hour.
3. A small launcher script runs inside the sandbox. It clones the repo, works out how to run it, installs, builds, starts it, and watches which port it listens on.
4. That port is published with boat's `host` API, and the page shows the live `https://…on.boat.dev` URL, the log, and links to the sandbox in the boat dashboard.

## What it can run

| Repo has | It runs |
| - | - |
| `.run-on-boat.json` | what the file says (see below) |
| `package.json` | `dev`, else `start` (after `build` if present), else `build` + `preview`. npm, pnpm, yarn or bun, picked from `packageManager` or the lockfile. `.nvmrc` / `.node-version` are respected. |
| `Dockerfile` | `docker build` + `docker run`, on the port it `EXPOSE`s |
| `docker-compose.yml` / `compose.yaml` | `docker compose up --build` |
| `index.html` | a static file server |

The port is detected from what the app's own processes listen on, so it does not have to be 3000. Apps that listen on `localhost` only (Vite's default) are relayed. `PORT`, `HOST=0.0.0.0` and the Vite / CRA allowed-host variables are set for you.

### `.run-on-boat.json` (optional)

```json
{
  "cwd": "web",
  "install": "pnpm install",
  "build": "pnpm build",
  "start": "pnpm start",
  "port": 3000,
  "node": "22",
  "env": { "NODE_ENV": "production" }
}
```

Every field is optional. `start` skips detection. `env` is for plain settings only: the file is public.

## Permissions it asks for

`account.read`, `sandbox.create`, `sandbox.read`, `exec`, `host`, `sandbox.delete-own`. Nothing else: it cannot read your other sandboxes' files, touch billing, or create API keys. Disconnect it any time in the boat dashboard under **OAuth apps** (it is listed as *Launchpad*).

## Security

- The authorization code is exchanged on the server. Access and rotating refresh tokens are stored only on the server, sealed with AES-256-GCM, in Postgres. They never go in a URL, a log, or the browser. The browser gets only an opaque, httpOnly session cookie.
- Refreshes happen under a lock, so two requests never rotate the same refresh token in parallel.
- `repo` and `ref` are checked against a strict character set before they reach the launcher.
- State-changing requests check the `Origin`. The OAuth `state` is bound to the browser with a short-lived cookie.
- Signing out revokes the refresh token.

## Run it yourself

```bash
npm install
cp .env.example .env.local   # fill it in
npm run dev
```

You need an OAuth app (its name cannot contain "boat"; a server app needs an `https` redirect URI, so test sign-in on a deployment or through an https tunnel):

```bash
boat app create "Launchpad" --redirect-uri https://YOUR-DOMAIN/auth/callback
```

and a Postgres database (`DATABASE_URL`; Neon's free tier works). The one table it needs is created on first use.

```bash
npm test         # unit tests
npm run build
```

## License

MIT. Built by [@be_arsh](https://x.com/be_arsh) ([SoulSniper-V2](https://github.com/SoulSniper-V2)). An independent project, not made by boat.
