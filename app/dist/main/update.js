"use strict";
// THP Gateway self-updater. The app ships for Linux x86_64 only.
// The downloaded installer verifies its own Sigstore signature (see
// verify_signature in installer_head.sh) and refuses to install anything
// unsigned or tampered with, so updates inherit that guarantee.
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.version = void 0;
exports.checkUpdate = checkUpdate;
exports.installUpdate = installUpdate;
exports.installerEnv = installerEnv;
const electron_1 = require("electron");
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const node_child_process_1 = require("node:child_process");
const ASSET = `THP-Gateway-linux-${process.arch}.run`;
// Environment handed to the installer: an explicit allowlist, never
// process.env. THPG_* / LMX_* variables from the parent process (repo URL,
// release URL, signature bundle path, install dir, from-source switches) are
// deliberately dropped so the updater always installs the release the app
// downloaded, verified with the installer's embedded identity.
function installerEnv(root) {
    const keep = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LANGUAGE', 'LC_ALL', 'LC_CTYPE', 'DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS', 'TMPDIR', 'XDG_RUNTIME_DIR', 'XDG_DATA_HOME', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'XDG_SESSION_TYPE'];
    const env = {};
    for (const k of keep) {
        if (typeof process.env[k] === 'string')
            env[k] = process.env[k];
    }
    env.THPG_INSTALL_DIR = root;
    env.THPG_NO_SUDO = '1';
    return env;
}
function pkg() {
    try {
        return JSON.parse(fs.readFileSync(path.join(electron_1.app.getAppPath(), 'package.json'), 'utf8'));
    }
    catch {
        return { version: electron_1.app.getVersion() };
    }
}
const version = () => pkg().version;
exports.version = version;
function newer(a, b) {
    const p = (v) => v.replace(/^v/i, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
    const [x, y] = [p(a), p(b)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        if ((x[i] ?? 0) !== (y[i] ?? 0))
            return (x[i] ?? 0) > (y[i] ?? 0);
    }
    return false;
}
function installRoot() {
    if (!electron_1.app.isPackaged)
        return null;
    return path.dirname(process.execPath);
}
function canInstall() {
    if (process.platform !== 'linux')
        return false;
    const root = installRoot();
    if (!root || path.basename(process.execPath) !== 'thp-gateway')
        return false;
    try {
        fs.accessSync(root, fs.constants.W_OK);
        fs.accessSync(path.dirname(root), fs.constants.W_OK);
        return true;
    }
    catch {
        return false;
    }
}
async function checkUpdate() {
    const p = pkg();
    const current = p.version;
    const repo = p.updateRepo ?? '';
    const base = { current, latest: null, newer: false, notes: '', asset: null, configured: /^[\w.-]+\/[\w.-]+$/.test(repo) && !repo.startsWith('OWNER/'), installable: canInstall() };
    if (!base.configured)
        return { ...base, error: 'The update source is not set up yet.' };
    try {
        const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'THP-Gateway-updater' }, signal: AbortSignal.timeout(8000) });
        if (res.status === 404)
            return { ...base, error: 'No releases published yet.' };
        if (!res.ok)
            return { ...base, error: `GitHub answered ${res.status}.` };
        const j = (await res.json());
        const a = j.assets?.find((x) => x.name === ASSET) ?? null;
        return { ...base, latest: j.tag_name.replace(/^v/i, ''), newer: newer(j.tag_name, current), notes: (j.body ?? '').slice(0, 2000), asset: a ? { name: a.name, url: a.browser_download_url, size: a.size } : null };
    }
    catch (e) {
        return { ...base, error: `Could not reach GitHub: ${e.message}` };
    }
}
async function installUpdate(info, progress) {
    const root = installRoot();
    if (!root || !canInstall())
        return 'This copy cannot update itself. Run the installer again.';
    if (!info.asset || !info.newer)
        return 'Nothing to install.';
    if (process.platform !== 'linux')
        return 'THP Gateway updates are available on Linux only.';
    const host = new URL(info.asset.url).hostname;
    if (host !== 'github.com' && !host.endsWith('.githubusercontent.com'))
        return 'The update did not come from GitHub.';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thp-update-'));
    const run = path.join(dir, info.asset.name);
    const res = await fetch(info.asset.url, { headers: { 'User-Agent': 'THP-Gateway-updater' } });
    if (!res.ok || !res.body)
        return `Download failed (${res.status}).`;
    const out = fs.createWriteStream(run);
    let done = 0;
    const reader = res.body.getReader();
    for (;;) {
        const { value, done: end } = await reader.read();
        if (end)
            break;
        done += value.length;
        out.write(Buffer.from(value));
        progress(done, info.asset.size);
    }
    await new Promise((r) => out.end(r));
    if (info.asset.size && done !== info.asset.size)
        return 'The download was incomplete.';
    const own = path.join(os.homedir(), '.local', 'bin', 'thp-gateway');
    const start = fs.existsSync(own) ? own : process.execPath;
    // The .run verifies its own Sigstore signature before replacing anything.
    const up = (0, node_child_process_1.spawn)('sh', ['-c', 'sh "$1" >"$3" 2>&1 || exec "$2"', 'thp-gateway-update', run, start, path.join(dir, 'update.log')], { detached: true, stdio: 'ignore', cwd: os.homedir(), env: installerEnv(root) });
    up.unref();
    setTimeout(() => electron_1.app.quit(), 400);
    return null;
}
