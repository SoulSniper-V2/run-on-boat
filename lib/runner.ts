import type { RepoSpec } from "./repo";

// The launcher that runs inside the person's sandbox. It clones the repo,
// works out how to start it, starts it, and finds the port it listens on.
// Progress goes to ~/.run-on-boat/status.json (read by the status endpoint)
// and output to ~/.run-on-boat/log.txt.
//
// Detection order:
//   1. .run-on-boat.json in the repo (optional; see README)
//   2. package.json with a dev or start script (npm, pnpm, yarn or bun)
//   3. Dockerfile
//   4. docker-compose.yml / compose.yaml
//   5. a static index.html

export const ROB_DIR = "$HOME/.run-on-boat";

function sq(s: string): string {
  // Values are already validated against a strict charset; quote anyway.
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

export function runnerScript(repo: RepoSpec): string {
  return `#!/usr/bin/env bash
# Run on boat launcher. Source: https://github.com/SoulSniper-V2/run-on-boat
set -uo pipefail
ROB="$HOME/.run-on-boat"
mkdir -p "$ROB"
LOG="$ROB/log.txt"
STATUS="$ROB/status.json"
OWNER=${sq(repo.owner)}
NAME=${sq(repo.name)}
REF=${sq(repo.ref ?? "")}
APP="$HOME/app"
DEFAULT_PORT=3000
WAIT_SECS=900
KIND=""
START_CMD=""
exec >>"$LOG" 2>&1

status() {
  jq -nc --arg phase "$1" --arg message "$2" --arg port "\${3:-}" --arg local "\${4:-}" \\
    --arg kind "$KIND" --arg start "$START_CMD" \\
    '{phase:$phase,message:$message,port:(if $port=="" then null else ($port|tonumber) end),localOnly:($local=="1"),kind:$kind,start:$start,at:now}' \\
    > "$STATUS.tmp" && mv "$STATUS.tmp" "$STATUS"
  printf '\\n\\033[1m==> %s\\033[0m\\n' "$2"
}
fail() { status failed "$1"; exit 1; }
run() { printf '$ %s\\n' "$*"; bash -c "$*"; }

# Node from nvm, when present.
for d in "$HOME/.nvm" /usr/local/nvm /opt/nvm; do
  if [ -s "$d/nvm.sh" ]; then export NVM_DIR="$d"; . "$d/nvm.sh" >/dev/null 2>&1; break; fi
done

# ---------- clone ----------
status cloning "Cloning github.com/$OWNER/$NAME\${REF:+ @ $REF}"
export GIT_TERMINAL_PROMPT=0
rm -rf "$APP"
if [ -n "$REF" ]; then
  if ! git clone --depth 1 --recurse-submodules --shallow-submodules --branch "$REF" "https://github.com/$OWNER/$NAME.git" "$APP"; then
    git clone "https://github.com/$OWNER/$NAME.git" "$APP" && git -C "$APP" checkout "$REF" \\
      || fail "Could not clone $OWNER/$NAME at $REF. Is the repository public, and does the ref exist?"
  fi
else
  git clone --depth 1 --recurse-submodules --shallow-submodules "https://github.com/$OWNER/$NAME.git" "$APP" \\
    || fail "Could not clone $OWNER/$NAME. Is the repository public?"
fi
cd "$APP" || fail "Clone folder missing"

# ---------- optional config ----------
CFG=""
for f in .run-on-boat.json run-on-boat.json; do [ -f "$f" ] && CFG="$f" && break; done
cfg() { [ -n "$CFG" ] && jq -r "$1 // empty" "$CFG" 2>/dev/null; }
C_CWD="$(cfg .cwd)"; C_INSTALL="$(cfg .install)"; C_BUILD="$(cfg .build)"; C_START="$(cfg .start)"
C_PORT="$(cfg .port)"; C_NODE="$(cfg .node)"
if [ -n "$CFG" ]; then
  echo "Using $CFG"
  if jq -e '.env | type == "object"' "$CFG" >/dev/null 2>&1; then
    while IFS= read -r line; do export "$line"; done < <(jq -r '.env | to_entries[] | select(.key|test("^[A-Za-z_][A-Za-z0-9_]*$")) | "\\(.key)=\\(.value)"' "$CFG")
  fi
fi
if [ -n "$C_CWD" ]; then
  case "$C_CWD" in /*|*..*) fail "cwd in $CFG must be a relative folder";; esac
  cd "$C_CWD" || fail "Folder $C_CWD from $CFG does not exist"
fi
[ -n "$C_PORT" ] && ! [[ "$C_PORT" =~ ^[0-9]+$ ]] && fail "port in $CFG must be a number"

# Environment that helps common dev servers work behind a public URL.
export PORT="\${C_PORT:-$DEFAULT_PORT}"
export HOST="\${HOST:-0.0.0.0}"
export BROWSER=none
export NEXT_TELEMETRY_DISABLED=1
export __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=".on.boat.dev"
export DANGEROUSLY_DISABLE_HOST_CHECK=true
export WDS_SOCKET_PORT=0

# ---------- detect ----------
status detecting "Working out how to run it"
INSTALL=""; BUILD=""
port_free() { ! ss -ltnH 2>/dev/null | awk '{print $4}' | grep -qE ":$1\$"; }
free_port() { local p="$1"; while ! port_free "$p"; do p=$((p + 1)); done; echo "$p"; }
has_script() { jq -e --arg s "$1" '.scripts[$s] // empty' package.json >/dev/null 2>&1; }

if [ -n "$C_START" ]; then
  KIND="config"; START_CMD="$C_START"; INSTALL="$C_INSTALL"; BUILD="$C_BUILD"
elif [ -f package.json ]; then
  KIND="node"
  PM=npm
  PMF="$(jq -r '.packageManager // empty' package.json | cut -d@ -f1)"
  if [ -n "$PMF" ]; then PM="$PMF"
  elif [ -f pnpm-lock.yaml ]; then PM=pnpm
  elif [ -f yarn.lock ]; then PM=yarn
  elif [ -f bun.lockb ] || [ -f bun.lock ]; then PM=bun
  fi
  NODE_WANT="$C_NODE"
  [ -z "$NODE_WANT" ] && [ -f .nvmrc ] && NODE_WANT="$(tr -d ' \\r\\n' < .nvmrc)"
  [ -z "$NODE_WANT" ] && [ -f .node-version ] && NODE_WANT="$(tr -d ' \\r\\n' < .node-version)"
  if [ -n "$NODE_WANT" ] && command -v nvm >/dev/null 2>&1; then
    status installing "Installing Node $NODE_WANT"
    nvm install "$NODE_WANT" || echo "nvm could not install $NODE_WANT, using $(node -v)"
  fi
  if [ "$PM" = yarn ] || [ "$PM" = pnpm ]; then
    command -v "$PM" >/dev/null 2>&1 || corepack enable 2>/dev/null || sudo -E env "PATH=$PATH" corepack enable 2>/dev/null || npm i -g "$PM"
  fi
  case "$PM" in
    pnpm) INSTALL="pnpm install || pnpm install --no-frozen-lockfile";;
    yarn) INSTALL="yarn install";;
    bun)  INSTALL="bun install";;
    *)    if [ -f package-lock.json ]; then INSTALL="npm ci --no-audit --no-fund || npm install --no-audit --no-fund"; else INSTALL="npm install --no-audit --no-fund"; fi; PM=npm;;
  esac
  [ -n "$C_INSTALL" ] && INSTALL="$C_INSTALL"
  [ -n "$C_BUILD" ] && BUILD="$C_BUILD"
  if has_script dev; then START_CMD="$PM run dev"
  elif has_script start; then
    START_CMD="$PM run start"; [ -z "$BUILD" ] && has_script build && BUILD="$PM run build"
  elif has_script preview && has_script build; then
    START_CMD="$PM run preview"; [ -z "$BUILD" ] && BUILD="$PM run build"
  elif has_script serve; then START_CMD="$PM run serve"
  else
    MAIN="$(jq -r '.main // empty' package.json)"
    for f in "$MAIN" server.js index.js app.js main.js; do
      [ -n "$f" ] && [ -f "$f" ] && START_CMD="node $f" && break
    done
  fi
  [ -z "$START_CMD" ] && fail "package.json has no dev or start script. Add one, or add a .run-on-boat.json."
elif [ -f Dockerfile ]; then
  KIND="docker"
  EXPOSED="$(grep -iE '^[[:space:]]*EXPOSE[[:space:]]' Dockerfile | head -1 | grep -oE '[0-9]+' | head -1)"
  [ -z "$C_PORT" ] && PORT="\${EXPOSED:-8080}"
  HOST_PORT="$(free_port "$PORT")"
  BUILD="docker build -t rob-app ."
  START_CMD="docker run --rm --name rob-app -p $HOST_PORT:$PORT -e PORT=$PORT -e HOST=0.0.0.0 rob-app"
elif [ -f docker-compose.yml ] || [ -f docker-compose.yaml ] || [ -f compose.yml ] || [ -f compose.yaml ]; then
  KIND="compose"
  START_CMD="docker compose up --build"
elif [ -f index.html ]; then
  KIND="static"
  [ -z "$C_PORT" ] && PORT="$(free_port 8080)"
  START_CMD="python3 -m http.server $PORT --bind 0.0.0.0"
else
  fail "Could not tell how to run this repo: no package.json, Dockerfile, compose file or index.html. Add a .run-on-boat.json."
fi
echo "Kind: $KIND"
echo "Start: $START_CMD"

if [ "$KIND" = docker ] || [ "$KIND" = compose ] || [[ "$START_CMD" == *docker* ]]; then
  status installing "Waiting for Docker"
  for i in $(seq 1 90); do docker info >/dev/null 2>&1 && break; sleep 1; done
fi

# ---------- install and build ----------
if [ -n "$INSTALL" ]; then
  status installing "Installing dependencies"
  run "$INSTALL" || fail "Install failed: $INSTALL"
fi
if [ -n "$BUILD" ]; then
  status building "Building"
  run "$BUILD" || fail "Build failed: $BUILD"
fi

# ---------- start ----------
listening() { ss -ltnpH 2>/dev/null; }
port_of() { local a="$1"; echo "\${a##*:}"; }
BEFORE="$(listening | awk '{print $4}' | sort -u)"

status starting "Starting: $START_CMD"
setsid bash -c "$START_CMD" < /dev/null &
APP_PID=$!
APP_SID="$(ps -o sid= -p "$APP_PID" 2>/dev/null | tr -d ' ')"
echo "$APP_PID" > "$ROB/app.pid"

PREFERRED="$PORT 3000 5173 8080 8000 4321 4200 5000 4000 8888 3001 1234"
FOUND=""; LOCAL_ONLY=""
for i in $(seq 1 $((WAIT_SECS / 2))); do
  if ! kill -0 "$APP_PID" 2>/dev/null; then
    wait "$APP_PID"; fail "The app exited before it listened on a port (code $?). See the log."
  fi
  NOW="$(listening)"
  NEW_ADDRS="$(comm -13 <(echo "$BEFORE") <(echo "$NOW" | awk '{print $4}' | sort -u))"
  if [ -n "$NEW_ADDRS" ]; then
    # Ports owned by the app's own process session come first.
    OWNED=""; OTHER=""
    while IFS= read -r addr; do
      [ -z "$addr" ] && continue
      p="$(port_of "$addr")"
      case " 22 5900 5901 6080 " in *" $p "*) continue;; esac
      pid="$(echo "$NOW" | awk -v a="$addr" '$4==a' | grep -oE 'pid=[0-9]+' | head -1 | cut -d= -f2)"
      sid=""; [ -n "$pid" ] && sid="$(ps -o sid= -p "$pid" 2>/dev/null | tr -d ' ')"
      if [ -n "$sid" ] && [ "$sid" = "$APP_SID" ]; then OWNED="$OWNED $p"; else OTHER="$OTHER $p"; fi
    done <<< "$NEW_ADDRS"
    CANDS="$OWNED"; [ -z "$CANDS" ] && [ "$KIND" != node ] && CANDS="$OTHER"
    [ -z "$CANDS" ] && [ "$i" -gt 15 ] && CANDS="$OTHER"
    if [ -n "$CANDS" ]; then
      for p in $PREFERRED; do case " $CANDS " in *" $p "*) FOUND="$p"; break;; esac; done
      [ -z "$FOUND" ] && FOUND="$(echo $CANDS | tr ' ' '\\n' | sort -n | head -1)"
    fi
  fi
  if [ -n "$FOUND" ]; then
    # Wait a moment for every listener of that port to show up (IPv4 and IPv6).
    sleep 1
    ADDRS="$(listening | awk '{print $4}' | grep -E ":$FOUND\$")"
    LOCAL_ONLY=1
    while IFS= read -r a; do
      h="\${a%:*}"
      case "$h" in 127.*|"[::1]"|"[::ffff:127."*) ;; *) LOCAL_ONLY="";; esac
    done <<< "$ADDRS"
    break
  fi
  sleep 2
done
[ -z "$FOUND" ] && fail "The app did not listen on a port within $((WAIT_SECS / 60)) minutes."

status ready "Listening on port $FOUND" "$FOUND" "$LOCAL_ONLY"
wait "$APP_PID"
CODE=$?
status exited "The app stopped (exit code $CODE)." "$FOUND" "$LOCAL_ONLY"
`;
}

// The single command that installs the launcher and starts it in the
// background. Base64 keeps quoting simple and needs no file.write scope.
export function startCommand(repo: RepoSpec): string {
  const b64 = Buffer.from(runnerScript(repo), "utf8").toString("base64");
  return [
    `mkdir -p ${ROB_DIR}`,
    `printf %s '${b64}' | base64 -d > ${ROB_DIR}/run.sh`,
    `chmod +x ${ROB_DIR}/run.sh`,
    `exec bash ${ROB_DIR}/run.sh`,
  ].join(" && ");
}

export const STATUS_SPLIT = "@@RUN-ON-BOAT-LOG@@";

export const statusCommand = [
  `cat ${ROB_DIR}/status.json 2>/dev/null || echo '{}'`,
  `printf '\\n${STATUS_SPLIT}\\n'`,
  `tail -c 16000 ${ROB_DIR}/log.txt 2>/dev/null`,
].join("; ");

export type RunnerStatus = {
  phase?: "cloning" | "detecting" | "installing" | "building" | "starting" | "ready" | "failed" | "exited";
  message?: string;
  port?: number | null;
  localOnly?: boolean;
  kind?: string;
  start?: string;
};

export function parseStatusOutput(stdout: string): { status: RunnerStatus; log: string } {
  const idx = stdout.indexOf(STATUS_SPLIT);
  const head = idx >= 0 ? stdout.slice(0, idx) : stdout;
  const log = idx >= 0 ? stdout.slice(idx + STATUS_SPLIT.length).replace(/^\n/, "") : "";
  let status: RunnerStatus = {};
  try {
    status = JSON.parse(head.trim() || "{}");
  } catch {
    status = {};
  }
  return { status, log };
}
