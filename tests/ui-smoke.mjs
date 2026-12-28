#!/usr/bin/env node
// Real UI smoke test: launch the installed app on a virtual display (xvfb-run
// is expected to wrap this script), open a fresh profile, and check over CDP
// that the window, title and French onboarding text actually render.
//
// Usage: xvfb-run -a node tests/ui-smoke.mjs [app-binary]
// Defaults to ~/.local/bin/thp-gateway (written by the installer).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const bin = process.argv[2] || path.join(os.homedir(), '.local', 'bin', 'thp-gateway');
const port = 9333;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'thpg-ui-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fail(msg) {
  console.error(`FAIL  ui-smoke: ${msg}`);
  process.exit(1);
}
if (!fs.existsSync(bin)) fail(`app binary not found: ${bin}`);
const launcher = fs.readFileSync(bin, 'utf8');
if (/--no-sandbox/.test(launcher)) fail('launcher passes --no-sandbox');

// --disable-dev-shm-usage keeps Chromium alive on CI runners with a tiny /dev/shm;
// it does not touch the sandbox.
const child = spawn(bin, ['--lang=fr', '--disable-dev-shm-usage', `--remote-debugging-port=${port}`], {
  env: { ...process.env, LMX_PROFILE: profile },
  detached: true,
  stdio: 'ignore',
});

async function targets() {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`);
  return (await res.json()).filter((t) => t.type === 'page');
}

let page = null;
for (let i = 0; i < 60 && !page; i++) {
  await sleep(500);
  try {
    page = (await targets())[0] ?? null;
  } catch {
    // app still starting
  }
}
if (!page) fail('no CDP page appeared within 30 s');

function cdp(wsUrl, method, params) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => { try { ws.close(); } catch { } reject(new Error(`CDP ${method} timed out`)); }, 10000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id !== 1) return;
      clearTimeout(timer);
      ws.close();
      resolve(msg.result);
    };
    ws.onerror = (e) => { clearTimeout(timer); reject(new Error(String(e.message ?? e))); };
  });
}

async function evaluate(expr) {
  const r = await cdp(page.webSocketDebuggerUrl, 'Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) fail(`JS exception: ${JSON.stringify(r.exceptionDetails).slice(0, 300)}`);
  return r.result?.value;
}

let title = '';
let body = '';
for (let i = 0; i < 30; i++) {
  title = String((await evaluate('document.title')) ?? '');
  body = String((await evaluate('document.body ? document.body.innerText : ""')) ?? '');
  if (/Bienvenue/.test(body)) break;
  await sleep(500);
}

try {
  if (!/THP Gateway/.test(title)) fail(`unexpected title: ${title}`);
  if (!/Bienvenue dans THP Gateway/.test(body)) fail(`French onboarding not shown; body starts: ${body.slice(0, 120)}`);
  const lang = await evaluate('localStorage.getItem("lang")');
  const errors = fs.existsSync(path.join(profile, 'ui.log')) ? fs.readFileSync(path.join(profile, 'ui.log'), 'utf8') : '';
  if (/TypeError|ReferenceError|SyntaxError/.test(errors)) fail(`JS errors in ui.log:\n${errors.slice(0, 400)}`);
  console.log(`PASS  ui-smoke: title "${title}", French onboarding rendered, lang=${lang}, no JS errors`);
} finally {
  // Kill the process group started for the app only: never pkill by a path
  // that also appears in this script's own command line (that killed the CI
  // wrapper with SIGTERM and turned a PASS into exit 143).
  try { process.kill(-child.pid, 'SIGKILL'); } catch { }
  await sleep(500);
  fs.rmSync(profile, { recursive: true, force: true });
}
