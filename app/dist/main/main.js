"use strict";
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
const electron_1 = require("electron");
const attach_js_1 = require("./attach.js");
const update_js_1 = require("./update.js");
const crypto = __importStar(require("node:crypto"));
const fsSync = __importStar(require("node:fs"));
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const agentBrowser_1 = require("./agentBrowser");
const docs_1 = require("./docs");
const pictures_1 = require("./pictures");
const downloads_1 = require("./downloads");
const importer_1 = require("./importer");
const botAlert_1 = require("./botAlert");
const drafters_1 = require("./drafters");
const finder_1 = require("./finder");
const media_1 = require("./media");
const hub_1 = require("./hub");
const engine_1 = require("./engine");
const pcOverlay_1 = require("./pcOverlay");
const skills_1 = require("./skills");
const vault_1 = require("./vault");
const video_1 = require("./video");
const i18n_1 = require("./i18n");
(0, vault_1.runPendingWipe)();
const UI_ROOT = path.resolve(__dirname, '..', '..', 'ui');
const BAR_HEIGHT = 39;
const isColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const themeColors = () => {
    const css = fsSync.readFileSync(path.join(UI_ROOT, 'styles.css'), 'utf8');
    const pick = (name) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)?.[1] ?? '#000000';
    return { bar: pick('sidebar'), symbols: pick('text-2'), back: pick('bg') };
};
const ORIGIN = 'lmx://app';
if (process.env.LMX_PROFILE)
    electron_1.app.setPath('userData', path.resolve(process.env.LMX_PROFILE));
const CSP = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self'",
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
].join('; ');
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
};
const ALLOWED = new Set(['hello', 'probe', 'bench', 'recommend', 'generate', 'cancel', 'load', 'unload', 'memory', 'forecast', 'config', 'tool_decision', 'tool_answer', 'task_stop', 'task_output', 'prime', 'transcribe', 'image', 'image_stop', 'image_status', 'image_load', 'video', 'video_stop', 'video_load']);
electron_1.protocol.registerSchemesAsPrivileged([
    { scheme: 'lmx', privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true, stream: true } },
    { scheme: 'lmxv', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
let win = null;
let lightTheme = false;
let engine = null;
let engineStatus = { running: false, error: null };
const engineWait = new Map();
function engineRequest(msg, types, ms) {
    return new Promise((resolve, reject) => {
        const id = String(msg.id);
        if (!engine || !engine.send(msg))
            return reject(new Error('The engine is not running.'));
        const timer = setTimeout(() => {
            engineWait.delete(id);
            reject(new Error('timed out'));
        }, ms);
        engineWait.set(id, { types, done: (m) => { clearTimeout(timer); resolve(m); } });
    });
}
const pcOverlay = new pcOverlay_1.PcOverlay(ORIGIN, (m) => engine?.send(m) ?? false, engineRequest, (m) => toUI(m));
function settingsFile() {
    return path.join(electron_1.app.getPath('userData'), 'settings.json');
}
function loadSettings() {
    try {
        return JSON.parse(fsSync.readFileSync(settingsFile(), 'utf8'));
    }
    catch {
        return {};
    }
}
function saveSettings(s) {
    try {
        fsSync.mkdirSync(path.dirname(settingsFile()), { recursive: true });
        fsSync.writeFileSync(settingsFile(), JSON.stringify(s, null, 2));
    }
    catch {
    }
}
function defaultModelsDir() {
    if (!electron_1.app.isPackaged)
        return process.env.LMX_MODELS ? path.resolve(process.env.LMX_MODELS) : path.resolve(__dirname, '..', '..', '..', 'models');
    if (process.platform === 'win32')
        return path.join(process.env.LOCALAPPDATA ?? electron_1.app.getPath('userData'), 'THP Gateway', 'models');
    if (process.platform === 'darwin')
        return path.join(electron_1.app.getPath('home'), 'Library', 'Application Support', 'THP Gateway', 'models');
    return path.join(process.env.XDG_DATA_HOME || path.join(electron_1.app.getPath('home'), '.local', 'share'), 'THP Gateway', 'models');
}
let settings = {};
const fullSpeed = () => settings.maxSpeed !== false;
const modelsDir = () => settings.modelsDir ?? defaultModelsDir();
const downloads = new downloads_1.Downloads(modelsDir, () => path.join(electron_1.app.getPath('userData'), 'catalog.json'), {
    home: () => path.join(electron_1.app.getPath('userData'), 'downloader'),
    engine: () => enginePath(),
    app: () => (electron_1.app.isPackaged ? process.env.APPIMAGE ?? process.execPath : ''),
});
const MODEL_REPOS = {
    'qwen4-35b-a3b': { repos: ['unsloth/Qwen4-35B-A3B-GGUF', 'ggml-org/Qwen4-35B-A3B-GGUF'] },
    'lfm2.5-8b-a1b': { repos: ['LiquidAI/LFM2.5-8B-A1B-GGUF', 'unsloth/LFM2.5-8B-A1B-GGUF'] },
};
const TRUSTED = ['unsloth', 'ggml-org', 'bartowski', 'lmstudio-community', 'Qwen', 'google', 'openai', 'mradermacher'];
const repoCache = new Map();
function hfModelId(repo) {
    return `hf-${repo.toLowerCase().replace(/[^a-z0-9._-]+/g, '-')}`.slice(0, 80);
}
async function repoInfo(repo, model) {
    const hit = repoCache.get(repo);
    if (hit && hit.model === model && Date.now() - hit.at < 10 * 60_000)
        return hit;
    const listing = await (0, hub_1.repoListing)(repo);
    const variants = (0, hub_1.quantVariants)(model, listing);
    let probe = null;
    let error;
    if (variants.length) {
        const mid = variants[Math.floor(variants.length / 2)];
        try {
            probe = await (0, hub_1.probeGguf)(repo, listing.sha, (0, hub_1.headerFile)(mid));
        }
        catch (e) {
            error = e instanceof Error ? e.message : String(e);
        }
    }
    const out = { at: Date.now(), model, sha: listing.sha, variants, probe, error };
    repoCache.set(repo, out);
    return out;
}
const browsers = new Map();
const owners = new Map();
let viewing = '';
let viewBox = null;
function browserOf(owner) {
    let b = browsers.get(owner);
    if (!b) {
        b = new agentBrowser_1.AgentBrowser((s) => toUI({ type: 'browser_state', owner, ...s }), owner ? `persist:lmx-bot-${owner}` : undefined);
        b.engine = settings.agentSearch ?? 'mixed';
        b.setHost(win);
        browsers.set(owner, b);
    }
    return b;
}
function closeBrowsers() {
    for (const b of browsers.values())
        b.close();
}
setInterval(() => {
    const busy = new Set(owners.values());
    for (const [owner, b] of browsers)
        if (owner && owner !== viewing && !busy.has(owner) && b.idle() && Date.now() - b.used > 10 * 60_000)
            b.close();
}, 60_000).unref();
const vault = new vault_1.Vault(() => electron_1.app.getPath('userData'));
const BOOK = () => path.join(electron_1.app.getPath('userData'), 'chats.json');
function readBook(file) {
    try {
        const text = fsSync.readFileSync(file, 'utf8');
        const v = JSON.parse(text);
        return v && typeof v === 'object' ? text : null;
    }
    catch {
        return null;
    }
}
function loadBook() {
    return readBook(BOOK()) ?? readBook(`${BOOK()}.bak`);
}
function saveBook(text) {
    const file = BOOK();
    try {
        fsSync.mkdirSync(path.dirname(file), { recursive: true });
        fsSync.writeFileSync(`${file}.tmp`, text);
        if (fsSync.existsSync(file))
            fsSync.renameSync(file, `${file}.bak`);
        fsSync.renameSync(`${file}.tmp`, file);
        return true;
    }
    catch {
        return false;
    }
}
function dropBook() {
    for (const f of [BOOK(), `${BOOK()}.bak`, `${BOOK()}.tmp`, `${BOOK()}.first`])
        fsSync.rmSync(f, { force: true });
}
const skills = new skills_1.Skills(() => path.join(electron_1.app.getPath('userData'), 'skills'));
const videoMaker = new video_1.VideoMaker(UI_ROOT, () => path.join(electron_1.app.getPath('userData'), 'video-thumbs'), path.join(__dirname, 'videoPreload.js'));
videoMaker.speaker = (voice, lines, files) => speak(voice, lines, files);
videoMaker.sheets = () => path.join(electron_1.app.getPath('userData'), 'eyes');
const saveDirs = new Map();
function saveRoots(kind) {
    if (process.env.LMX_SAVED)
        return [path.join(process.env.LMX_SAVED, kind)];
    return ['home', 'documents', 'userData'].flatMap((n) => {
        try {
            return [path.join(electron_1.app.getPath(n), n === 'userData' ? 'saved' : 'THP Gateway', kind)];
        }
        catch {
            return [];
        }
    });
}
function saveDir(kind) {
    const known = saveDirs.get(kind);
    if (known && fsSync.existsSync(known))
        return known;
    const roots = saveRoots(kind);
    for (const dir of roots) {
        const probe = path.join(dir, `.write-${process.pid}`);
        try {
            fsSync.mkdirSync(dir, { recursive: true });
            fsSync.writeFileSync(probe, 'ok');
            fsSync.rmSync(probe, { force: true });
            saveDirs.set(kind, dir);
            return dir;
        }
        catch {
        }
    }
    return roots[0];
}
const videosDir = () => saveDir('Videos');
const imagesDir = () => saveDir('Images');
const latentOf = (p, home) => path.join(electron_1.app.getPath('userData'), 'image-latents', `${path.basename(p, path.extname(p))}${home === 'pictures' ? '.pictures' : ''}.lat`);
async function finishImage(m) {
    try {
        const img = electron_1.nativeImage.createFromPath(m.path);
        if (img.isEmpty())
            return;
        const png = img.toPNG();
        await fs.writeFile(m.path, png);
        m.bytes = png.length;
        const dir = path.join(electron_1.app.getPath('userData'), 'image-thumbs');
        await fs.mkdir(dir, { recursive: true });
        const { width, height } = img.getSize();
        const thumb = path.join(dir, `${path.basename(m.path, path.extname(m.path))}.jpg`);
        await fs.writeFile(thumb, (width >= height ? img.resize({ width: 320, quality: 'good' }) : img.resize({ height: 320, quality: 'good' })).toJPEG(82));
        m.thumb = thumb;
    }
    catch {
    }
}
const videoProjectsDir = () => path.join(electron_1.app.getPath('userData'), 'video-projects');
const clipPrompts = new Map();
const clipQuiet = new Set();
async function finishClip(m) {
    const id = String(m.id ?? '');
    const out = typeof m.out === 'string' && m.out ? m.out : path.join(videosDir(), `video-${Date.now()}.mp4`);
    toUI({ type: 'video_progress', id, stage: 'encode', progress: 0 });
    const r = await videoMaker.encodeRaw({ raw: m.raw, wav: clipQuiet.has(id) ? null : m.wav ?? null, width: Number(m.width) || 0, height: Number(m.height) || 0, frames: Number(m.frames) || 0, fps: Number(m.fps) || 24 }, out, clipPrompts.get(id) ?? '', (p) => toUI({ type: 'video_progress', id, stage: 'encode', progress: p }));
    for (const f of [m.raw, m.wav])
        if (f)
            await fs.rm(f, { force: true }).catch(() => { });
    clipPrompts.delete(id);
    clipQuiet.delete(id);
    if (!r.ok) {
        toUI({ type: 'error', id, message: r.error });
        return;
    }
    toUI({ type: 'video_done', id, path: r.video.path, url: videoMaker.mediaUrl(ORIGIN, r.video.path), thumb: r.video.thumb ?? null, thumbUrl: r.video.thumb ? videoMaker.mediaUrl(ORIGIN, r.video.thumb) : null, width: r.video.width, height: r.video.height, fps: r.video.fps, duration: r.video.duration, bytes: r.video.bytes, codec: r.video.codec, audio: r.video.audio, seed: m.seed ?? 0, ms: m.ms ?? 0 });
}
async function runVideoTool(m) {
    const a = m.args ?? {};
    const action = String(a.action ?? 'render').trim().toLowerCase();
    const ws = m.workspace && fsSync.existsSync(m.workspace) ? m.workspace : videosDir();
    const inProjects = path.resolve(ws).toLowerCase().startsWith(path.resolve(videoProjectsDir()).toLowerCase() + path.sep);
    let r;
    try {
        if (action === 'play' || action === 'open' || action === 'show') {
            const arg = String(a.path ?? '').trim().replace(/^["']|["']$/g, '');
            let p = path.resolve(ws, arg);
            if (!fsSync.existsSync(p))
                p = path.resolve(videosDir(), path.basename(arg));
            const url = videoMaker.mediaUrl(ORIGIN, p);
            r = url ? { ok: true, text: `Opened ${path.basename(p)} in the player.`, title: `Opened ${path.basename(p)}`, path: p } : { ok: false, text: `${path.basename(p) || 'That'} is not a video file that exists. Render the script first.`, title: 'Video not found' };
            if (url)
                toUI({ type: 'video_open', id: m.id, path: p, url });
        }
        else {
            r = await videoMaker.render(String(a.path ?? a.script ?? ''), ws, (pct) => toUI({ type: 'video_progress', id: m.id, call: m.call, pct }), inProjects ? videosDir() : undefined, { size: FORMAT_SIZES[videoPrefs.fmt], format: videoPrefs.fmt, voice: videoPrefs.voice, sound: videoPrefs.sound !== 'off', length: videoPrefs.len === 'auto' ? undefined : Number(videoPrefs.len) });
            if (r.ok && r.video)
                toUI({ type: 'video_done', id: m.id, call: m.call, video: r.video, url: videoMaker.mediaUrl(ORIGIN, r.video.path), thumbUrl: r.video.thumb ? videoMaker.mediaUrl(ORIGIN, r.video.thumb) : null });
        }
    }
    catch (e) {
        r = { ok: false, text: `Rendering failed: ${e instanceof Error ? e.message : String(e)}`, title: 'Video not rendered' };
    }
    engine?.send({ type: 'tool_output', id: m.id, call: m.call, ok: r.ok, text: r.text, title: r.title, model: r.model, path: r.path, added: 0, removed: 0, shots: r.shots });
}
let wiping = false;
async function panic() {
    const none = { files: [], empty: [] };
    const own = await Promise.race([downloads.ownFiles().catch(() => none), new Promise((r) => setTimeout(() => r(none), 5000))]);
    const job = { trees: [electron_1.app.getPath('userData')], ...own };
    if (process.platform === 'darwin' && electron_1.app.isPackaged) {
        const home = defaultModelsDir();
        const old = settings.modelsDir ? await downloads.ownFiles(home).catch(() => none) : none;
        job.files.push(...old.files);
        job.empty.push(...old.empty, home, path.dirname(home));
        job.keep = [home];
    }
    else if (!settings.modelsDir && electron_1.app.isPackaged)
        job.trees.push(defaultModelsDir());
    const targets = [...job.trees, ...job.files];
    if (process.env.LMX_PANIC_DRYRUN) {
        console.log(`[panic] dry run, would erase:\n${targets.join('\n')}`);
        return targets;
    }
    if (wiping)
        return targets;
    wiping = true;
    downloads.pauseAll();
    vault.lock();
    engine?.stop();
    engine = null;
    closeBrowsers();
    const bots = await fs.readdir(path.join(electron_1.app.getPath('userData'), 'Partitions')).then((l) => l.filter((n) => n.startsWith('lmx-bot-'))).catch(() => []);
    for (const s of [electron_1.session.defaultSession, electron_1.session.fromPartition('persist:lmx-agent'), ...bots.map((n) => electron_1.session.fromPartition(`persist:${n}`))]) {
        await Promise.allSettled([s.clearStorageData(), s.clearCache()]);
    }
    (0, vault_1.scheduleWipe)(job);
    const helper = `
const { spawn } = require('child_process');
const job = JSON.parse(process.argv[process.argv.length - 1]);
const alive = () => { try { process.kill(job.pid, 0); return true; } catch { return false; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 150 && alive(); i++) await wait(100);
  await wait(700);
  try {
    const { wipeNow } = require(job.vault);
    for (let k = 0; k < 12 && !wipeNow(); k++) await wait(500);
  } catch {}
  delete process.env.ELECTRON_RUN_AS_NODE;
  spawn(job.exe, job.args, { detached: true, stdio: 'ignore' }).unref();
})();`;
    const payload = JSON.stringify({ pid: process.pid, vault: path.join(__dirname, 'vault.js'), exe: process.execPath, args: process.argv.slice(1) });
    const { spawn } = await Promise.resolve().then(() => __importStar(require('node:child_process')));
    spawn(process.execPath, ['-e', helper, payload], { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }).unref();
    setTimeout(() => electron_1.app.exit(0), 300);
    return targets;
}
function keepPage(html) {
    const dir = path.join(electron_1.app.getPath('userData'), 'pages');
    fsSync.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${crypto.createHash('sha256').update(html).digest('hex').slice(0, 16)}.html`);
    fsSync.writeFileSync(file, html);
    const old = fsSync.readdirSync(dir).filter((f) => /^[0-9a-f]{16}\.html$/.test(f)).map((f) => ({ f, at: fsSync.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.at - a.at);
    for (const x of old.slice(20))
        fsSync.rmSync(path.join(dir, x.f), { force: true });
    return file;
}
function defaultWorkspace() {
    const dir = path.join(electron_1.app.getPath('documents'), 'THP Gateway');
    try {
        fsSync.mkdirSync(dir, { recursive: true });
    }
    catch {
    }
    return dir;
}
async function runBrowserTool(m) {
    let r;
    const a = m.args ?? {};
    try {
        if ((m.name === 'read' || m.name === 'write') && m.resolved) {
            const num = (v) => (v && Number.isFinite(Number(v)) ? Number(v) : undefined);
            r = m.name === 'read' ? (0, docs_1.readDoc)(m.resolved, num(a.offset), num(a.limit), m.room) : await (0, docs_1.writeDoc)(m.resolved, a.content ?? '');
        }
        else {
            const args = m.name === 'web_search' ? { action: 'search', query: a.query ?? '' } : m.name === 'web_fetch' ? { action: 'open', url: a.url ?? '' } : a;
            const limit = String(args.action ?? '').toLowerCase() === 'download' ? 150_000 : 60_000;
            r = await Promise.race([
                browserOf(owners.get(m.id) ?? '').run(args, { workspace: m.workspace, focus: m.focus }),
                new Promise((resolve) => setTimeout(() => resolve({ ok: false, text: 'The page took too long and was skipped. Try another page or answer with what you have.', title: 'Page timed out' }), limit)),
            ]);
        }
    }
    catch (e) {
        r = { ok: false, text: e instanceof Error ? e.message : String(e), title: m.name === 'browser' ? 'Browser error' : 'File error' };
    }
    engine?.send({ type: 'tool_output', id: m.id, call: m.call, ok: r.ok, text: r.text, title: r.title, model: r.model, path: r.path, added: r.added ?? 0, removed: r.removed ?? 0 });
}
function enginePath() {
    if (process.env.LMX_ENGINE)
        return process.env.LMX_ENGINE;
    const exe = process.platform === 'win32' ? 'lmx-engine.exe' : 'lmx-engine';
    return electron_1.app.isPackaged
        ? path.join(process.resourcesPath, 'engine', exe)
        : path.resolve(__dirname, '..', '..', '..', 'engine', 'target', 'release', exe);
}
function toUI(msg) {
    if (win && !win.isDestroyed())
        win.webContents.send('lmx:event', msg);
}
function fromOurUI(frameUrl) {
    return typeof frameUrl === 'string' && frameUrl.startsWith(ORIGIN + '/');
}
async function serveUI(request) {
    const url = new URL(request.url);
    if (url.host !== 'app')
        return new Response('not found', { status: 404 });
    let rel = decodeURIComponent(url.pathname);
    if (rel.startsWith('/__media/'))
        return videoMaker.serveMedia(rel, request);
    if (rel === '/' || rel === '')
        rel = '/index.html';
    const file = path.resolve(UI_ROOT, '.' + rel);
    if (!file.startsWith(UI_ROOT + path.sep))
        return new Response('forbidden', { status: 403 });
    try {
        const data = await fs.readFile(file);
        return new Response(data, {
            status: 200,
            headers: {
                'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
                'Content-Security-Policy': CSP,
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'no-cache',
            },
        });
    }
    catch {
        return new Response('not found', { status: 404 });
    }
}
function createWindow() {
    const mac = process.platform === 'darwin';
    const first = themeColors();
    const iconFile = ['icon.ico', 'icon.png'].map((n) => path.resolve(__dirname, '..', '..', 'assets', n)).find((p) => fsSync.existsSync(p) && (process.platform === 'win32' || p.endsWith('.png')));
    win = new electron_1.BrowserWindow({
        width: 1320,
        height: 860,
        minWidth: 980,
        minHeight: 660,
        show: false,
        title: 'THP Gateway',
        ...(iconFile ? { icon: iconFile } : {}),
        backgroundColor: first.back,
        titleBarStyle: mac ? 'hiddenInset' : 'hidden',
        ...(mac ? { trafficLightPosition: { x: 14, y: 13 } } : { titleBarOverlay: { color: first.bar, symbolColor: first.symbols, height: BAR_HEIGHT } }),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            additionalArguments: [...(process.env.LMX_DEMO === '1' ? ['--lmx-demo'] : []), ...(process.env.LMX_ONBOARD === '1' ? ['--lmx-onboard'] : [])],
            contextIsolation: true,
            sandbox: true,
            nodeIntegration: false,
            webviewTag: false,
            spellcheck: false,
            devTools: !electron_1.app.isPackaged,
        },
    });
    win.once('ready-to-show', () => win?.show());
    const uiLog = path.join(electron_1.app.getPath('userData'), 'ui.log');
    try {
        fsSync.writeFileSync(uiLog, '');
    }
    catch {
    }
    const note = (line) => {
        try {
            fsSync.appendFileSync(uiLog, `[${new Date().toISOString()}] ${line}\n`);
        }
        catch {
        }
    };
    win.webContents.on('console-message', (e) => {
        if (e.level === 'warning' || e.level === 'error')
            note(`${e.level}: ${e.message} (${e.sourceId}:${e.lineNumber})`);
    });
    win.webContents.on('render-process-gone', (_e, d) => note(`renderer gone: ${d.reason}`));
    win.webContents.on('unresponsive', () => note('renderer unresponsive'));
    for (const b of browsers.values())
        b.setHost(win);
    for (const ev of ['minimize', 'restore', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'])
        win.on(ev, () => browsers.get(viewing)?.relayout());
    pcOverlay.setHost(win);
    win.on('closed', () => {
        closeBrowsers();
        pcOverlay.setHost(null);
        pcOverlay.close();
        win = null;
    });
    void win.loadURL(`${ORIGIN}/index.html`);
}
const FORMAT_SIZES = { tiktok: { width: 1080, height: 1920 }, youtube: { width: 1920, height: 1080 }, square: { width: 1080, height: 1080 } };
const VOICE_IDS = new Set(['off', 'us-male', 'us-female', 'uk-male', 'uk-female']);
const videoPrefs = { fmt: 'tiktok', len: 'auto', sound: 'on', voice: 'off' };
const ttsWait = new Map();
function speak(voice, lines, files) {
    return new Promise((resolve, reject) => {
        if (!engine)
            return reject('The engine is not running.');
        const id = `tts-${crypto.randomBytes(6).toString('hex')}`;
        const timer = setTimeout(() => {
            ttsWait.delete(id);
            reject('The narrator took too long.');
        }, 15 * 60 * 1000);
        ttsWait.set(id, {
            resolve: (m) => {
                clearTimeout(timer);
                resolve(m);
            },
            reject: (e) => {
                clearTimeout(timer);
                reject(e);
            },
        });
        engine.send({ type: 'tts', id, voice, lines, files });
    });
}
let ranFull = true;
let speedStart;
const CHAT_CACHE = () => path.join(electron_1.app.getPath('userData'), 'chat-cache');
function keepsChats() {
    if (vault.state().enabled) {
        fsSync.rmSync(CHAT_CACHE(), { recursive: true, force: true });
        return {};
    }
    try {
        const s = fsSync.statfsSync(electron_1.app.getPath('userData'));
        const free = (s.bavail * s.bsize) / 2 ** 30;
        return free > 5 ? { LMX_CHATS: CHAT_CACHE(), LMX_CHATS_KEEP: free > 12 ? '3' : '0' } : {};
    }
    catch {
        return {};
    }
}
function pruneChats(text) {
    try {
        for (const f of fsSync.readdirSync(CHAT_CACHE())) {
            const id = /^chat-(\w+)\./.exec(f)?.[1];
            if (id && !text.includes(`"${id}"`))
                fsSync.rmSync(path.join(CHAT_CACHE(), f), { force: true });
        }
    }
    catch {
    }
}
function startEngine() {
    ranFull = fullSpeed();
    engine = new engine_1.EngineProcess(enginePath(), { LMX_MODELS: modelsDir(), LMX_HOST: path.basename(process.execPath), LMX_HOST_PID: String(process.pid), ...keepsChats(), ...(fullSpeed() ? { LMX_ALLCORES: '1' } : { LMX_NOPIPE: '1' }) });
    engine.on('message', (m) => {
        if (m && typeof m === 'object')
            pcOverlay.engineMessage(m);
        if (m && typeof m.id === 'string' && ttsWait.has(m.id)) {
            const w = ttsWait.get(m.id);
            if (m.type === 'tts_done') {
                ttsWait.delete(m.id);
                w?.resolve(m);
            }
            else if (m.type === 'error') {
                ttsWait.delete(m.id);
                w?.reject(String(m.message ?? 'The narrator failed.'));
            }
            return;
        }
        if (m && typeof m.id === 'string' && engineWait.has(m.id)) {
            const w = engineWait.get(m.id);
            if (w.types.includes(String(m.type)) || m.type === 'error') {
                engineWait.delete(m.id);
                w.done(m);
            }
            return;
        }
        if (m && typeof m.id === 'string' && pcOverlay.owns(m.id)) {
            const hidden = pcOverlay.hides(m.id);
            pcOverlay.onEngine(m);
            if (hidden)
                return;
        }
        if (m && (m.type === 'done' || m.type === 'error') && typeof m.id === 'string')
            owners.delete(m.id);
        if (m && m.type === 'tool_exec')
            void (m.name === 'video' ? runVideoTool(m) : runBrowserTool(m));
        if (m && m.type === 'video_frames' && typeof m.raw === 'string') {
            void finishClip(m);
            return;
        }
        if (m && m.type === 'image_done' && typeof m.path === 'string') {
            void finishImage(m).then(() => toUI(m));
            return;
        }
        if (m && m.type === 'error' && typeof m.message === 'string' && m.message.startsWith('model-damaged:')) {
            const model = m.message.slice(14);
            toUI({ ...m, message: 'A model file on your drive is damaged. Checking the files now and repairing the damaged part. Send your message again when that is done.' });
            void downloads.repair(model);
            return;
        }
        toUI(m);
    });
    const logFile = path.join(electron_1.app.getPath('userData'), 'engine.log');
    try {
        fsSync.writeFileSync(logFile, '');
    }
    catch {
    }
    engine.on('log', (line) => {
        console.log(`[engine] ${line}`);
        pcOverlay.engineLog(line);
        try {
            if (fsSync.statSync(logFile).size < 4_000_000)
                fsSync.appendFileSync(logFile, `[${new Date().toISOString()}] ${line}\n`);
        }
        catch {
        }
    });
    engine.on('status', (s) => {
        engineStatus = s;
        if (!s.running && pcOverlay.running())
            pcOverlay.close();
        toUI({ type: 'engine_status', ...s });
    });
    engine.start();
}
electron_1.app.setName('THP Gateway');
if (process.platform === 'win32')
    electron_1.app.setAppUserModelId('THP Gateway');
electron_1.app.commandLine.appendSwitch('disable-features', 'MediaRouter,DialMediaRouteProvider,CastMediaRouteProvider,WebRtcHideLocalIpsWithMdns,GlobalMediaControls');
electron_1.app.commandLine.appendSwitch('force-webrtc-ip-handling-policy', 'disable_non_proxied_udp');
const PURGE_FLAG = () => path.join(electron_1.app.getPath('userData'), 'purge-local-storage');
const RESTORE_FILE = () => path.join(electron_1.app.getPath('userData'), 'restore-settings.json');
const BLOB_DIR = () => path.join(electron_1.app.getPath('userData'), 'attachments');
const BLOB_ID = /^[a-z0-9_-]{6,48}$/i;
const blobFiles = () => {
    try {
        return fsSync.readdirSync(BLOB_DIR()).filter((n) => n.endsWith('.bin')).map((n) => path.join(BLOB_DIR(), n));
    }
    catch {
        return [];
    }
};
try {
    if (fsSync.existsSync(PURGE_FLAG())) {
        fsSync.rmSync(path.join(electron_1.app.getPath('userData'), 'Local Storage'), { recursive: true, force: true });
        fsSync.rmSync(path.join(electron_1.app.getPath('userData'), 'Session Storage'), { recursive: true, force: true });
        fsSync.rmSync(PURGE_FLAG(), { force: true });
    }
}
catch {
}
const gotLock = electron_1.app.requestSingleInstanceLock();
if (!gotLock) {
    electron_1.app.quit();
}
else {
    electron_1.app.on('second-instance', () => {
        if (win) {
            if (win.isMinimized())
                win.restore();
            win.focus();
        }
    });
    electron_1.app.whenReady().then(() => {
        settings = loadSettings();
        i18n_1.load();
        i18n_1.setLang(settings.lang ?? (electron_1.app.getLocale().toLowerCase().startsWith('fr') ? 'fr' : 'en'));
        electron_1.protocol.handle('lmx', serveUI);
        videoMaker.init();
        electron_1.ipcMain.handle('lmx:mediaUrl', (e, p) => (fromOurUI(e.senderFrame?.url) && typeof p === 'string' ? videoMaker.mediaUrl(ORIGIN, p) : null));
        electron_1.ipcMain.handle('lmx:existing', (e, list) => (fromOurUI(e.senderFrame?.url) && Array.isArray(list) ? list.filter((p) => typeof p === 'string' && fsSync.existsSync(p)) : []));
        electron_1.ipcMain.handle('lmx:videosDir', (e) => (fromOurUI(e.senderFrame?.url) ? videosDir() : null));
        electron_1.ipcMain.handle('lmx:videoPrefs', (e, p) => {
            if (!fromOurUI(e.senderFrame?.url) || !p || typeof p !== 'object')
                return false;
            const q = p;
            if (q.sound === 'on' || q.sound === 'off')
                videoPrefs.sound = q.sound;
            if (typeof q.len === 'string' && (q.len === 'auto' || (/^\d+$/.test(q.len) && Number(q.len) >= 1 && Number(q.len) <= 300)))
                videoPrefs.len = q.len;
            if (typeof q.fmt === 'string' && FORMAT_SIZES[q.fmt])
                videoPrefs.fmt = q.fmt;
            if (typeof q.voice === 'string' && VOICE_IDS.has(q.voice))
                videoPrefs.voice = q.voice;
            return true;
        });
        electron_1.ipcMain.handle('lmx:imagesDir', (e) => (fromOurUI(e.senderFrame?.url) ? imagesDir() : null));
        electron_1.ipcMain.handle('lmx:copyImage', async (e, p) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof p !== 'string' || !/\.(png|jpe?g|webp)$/i.test(p) || !fsSync.existsSync(p))
                return false;
            const img = electron_1.nativeImage.createFromPath(p);
            if (img.isEmpty())
                return false;
            try {
                await electron_1.clipboard.write([new electron_1.ClipboardItem({ 'image/png': new Blob([new Uint8Array(img.toPNG())], { type: 'image/png' }) })]);
                return true;
            }
            catch {
                return false;
            }
        });
        electron_1.ipcMain.handle('lmx:deleteVideo', async (e, req) => {
            if (!fromOurUI(e.senderFrame?.url) || !req || typeof req !== 'object')
                return 0;
            const { files, folder } = req;
            const under = (p, root) => path.resolve(p).toLowerCase().startsWith(path.resolve(root).toLowerCase() + path.sep);
            const thumbs = path.join(electron_1.app.getPath('userData'), 'video-thumbs');
            let n = 0;
            for (const f of Array.isArray(files) ? files : []) {
                if (typeof f !== 'string' || !fsSync.existsSync(f))
                    continue;
                const ithumbs = path.join(electron_1.app.getPath('userData'), 'image-thumbs');
                const ok = (saveRoots('Videos').some((d) => under(f, d)) && /\.(mp4|webm|m4v|mov)$/i.test(f)) || (saveRoots('Images').some((d) => under(f, d)) && /\.(png|jpe?g|webp)$/i.test(f)) || (under(f, thumbs) && /\.jpg$/i.test(f)) || (under(f, ithumbs) && /\.jpg$/i.test(f)) || under(f, videoProjectsDir());
                if (!ok)
                    continue;
                try {
                    if (under(f, thumbs) || under(f, ithumbs))
                        fsSync.rmSync(f, { force: true });
                    else
                        await electron_1.shell.trashItem(path.resolve(f));
                    if (/\.png$/i.test(f) && saveRoots('Images').some((d) => under(f, d)))
                        for (const home of ['', 'pictures'])
                            fsSync.rmSync(latentOf(f, home), { force: true });
                    n += 1;
                }
                catch {
                }
            }
            if (typeof folder === 'string' && under(folder, videoProjectsDir()) && fsSync.existsSync(folder)) {
                try {
                    await electron_1.shell.trashItem(path.resolve(folder));
                    n += 1;
                }
                catch {
                }
            }
            return n;
        });
        electron_1.ipcMain.handle('lmx:videoWorkspace', (e, id) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id))
                return null;
            const dir = path.join(videoProjectsDir(), id);
            try {
                fsSync.mkdirSync(dir, { recursive: true });
                return dir;
            }
            catch {
                return null;
            }
        });
        electron_1.session.defaultSession.setPermissionRequestHandler((_wc, perm, cb, details) => {
            const audioOnly = perm === 'media' && (details.mediaTypes ?? []).every((t) => t === 'audio');
            cb(audioOnly && (details.requestingUrl ?? '').startsWith(ORIGIN));
        });
        electron_1.session.defaultSession.setPermissionCheckHandler((_wc, perm, origin) => perm === 'media' && (origin ?? '').startsWith(ORIGIN));
        electron_1.ipcMain.handle('lmx:send', async (e, msg) => {
            if (!fromOurUI(e.senderFrame?.url))
                return false;
            if (!msg || typeof msg !== 'object')
                return false;
            const type = msg.type;
            if (typeof type !== 'string' || !ALLOWED.has(type))
                return false;
            if (type === 'video') {
                const v = msg;
                if (typeof v.id === 'string') {
                    clipPrompts.set(v.id, String(v.prompt ?? ''));
                    if (v.sound === false)
                        clipQuiet.add(v.id);
                }
            }
            if (type === 'image') {
                const im = msg;
                if (typeof im.out === 'string' && im.out)
                    im.latent_out = latentOf(im.out, im.model);
                if (typeof im.edit_of === 'string' && im.edit_of) {
                    const l = latentOf(im.edit_of, im.model);
                    if (fsSync.existsSync(l))
                        im.init = l;
                }
                delete im.edit_of;
            }
            if (type === 'generate') {
                try {
                    await (0, pictures_1.framed)(msg, path.join(electron_1.app.getPath('userData'), 'eyes'));
                }
                catch (err) {
                    console.error('a picture could not be prepared', err);
                }
                const g = msg;
                if (typeof g.id === 'string')
                    owners.set(g.id, typeof g.agent?.browser === 'string' && /^[\w-]{1,40}$/.test(g.agent.browser) ? g.agent.browser : '');
                if (g.agent?.pc === true && typeof g.id === 'string') {
                    const quiet = g.agent.quiet === true;
                    delete g.agent.quiet;
                    const ok = engine?.send(msg) ?? false;
                    if (ok && !quiet)
                        pcOverlay.start(g.id);
                    return ok;
                }
            }
            if (type === 'forecast')
                delete msg.paths;
            if (type === 'tool_answer')
                pcOverlay.answered(msg.id);
            return engine?.send(msg) ?? false;
        });
        electron_1.ipcMain.handle('lmx:status', (e) => (fromOurUI(e.senderFrame?.url) ? engineStatus : null));
        electron_1.ipcMain.handle('lmx:downloads', async (e) => {
            if (!fromOurUI(e.senderFrame?.url))
                return null;
            return { dir: modelsDir(), items: await downloads.list() };
        });
        electron_1.ipcMain.handle('lmx:hubSearch', async (e, q) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof q !== 'string' || q.length > 120)
                return null;
            try {
                return { hits: await (0, hub_1.hubSearch)(q.trim() || 'MoE GGUF') };
            }
            catch (err) {
                return { error: err instanceof Error ? err.message : String(err) };
            }
        });
        const tmpDir = () => path.join(electron_1.app.getPath('userData'), 'model-heads');
        const asked = async (msg) => {
            const r = await engineRequest({ ...msg, id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}` }, ['forecast_result', 'sees_result', 'error'], 30_000);
            if (r.type === 'error')
                throw new Error(String(r.message));
            return r;
        };
        const speedUp = async (info, size, fit, card, near) => {
            const has = downloads.drafter(info.model);
            if (has) {
                void downloads.start(has.model, has.id);
                return;
            }
            const d = near ?? (await (0, drafters_1.findDrafter)(info.model, info.repo).catch(() => null));
            if (!d || !(0, drafters_1.worthIt)(d, size, fit, card, info.moe) || downloads.drafter(info.model))
                return;
            downloads.register(d);
            void downloads.start(d.model, d.id);
        };
        const speedUpOld = async () => {
            const file = path.join(electron_1.app.getPath('userData'), 'drafters.json');
            const seen = await fs.readFile(file, 'utf8').then((t) => JSON.parse(t)).catch(() => ({}));
            for (const it of await downloads.list()) {
                const { info } = it;
                if (!info || it.drafter || it.status !== 'done' || info.tuned || info.media || !/^[\w.-]+\/[\w.-]+$/.test(info.repo) || downloads.drafter(it.model) || Date.now() - (seen[it.model] ?? 0) < 14 * 86_400_000)
                    continue;
                const spec = downloads.find(it.model, it.variant);
                if (!spec)
                    continue;
                try {
                    const paths = spec.from ?? spec.files.map((f) => path.join(it.dir, path.basename(f.path)));
                    const got = await asked({ type: 'forecast', paths, sizes: [it.total] });
                    const eyes = downloads.helpers(it.model).some((x) => x.id === 'eyes') ? null : await (0, finder_1.findEyes)(it.model, info.repo, null, (0, finder_1.eyeCheck)(tmpDir(), asked)).catch(() => null);
                    if (eyes) {
                        downloads.register(eyes);
                        downloads.register({ ...spec, info: { ...info, sees: true } });
                    }
                    if (got.ahead !== true)
                        await speedUp(info, it.total, got.each[0], Number(got.free_vram_gb ?? 0) + Number(got.held_vram_gb ?? 0), null);
                    seen[it.model] = Date.now();
                    await fs.writeFile(file, JSON.stringify(seen));
                }
                catch {
                    return;
                }
            }
        };
        electron_1.ipcMain.handle('lmx:look', (e, q, kind) => (fromOurUI(e.senderFrame?.url) && typeof q === 'string' && q.length <= 600 ? (!q.trim() && (kind === 'image' || kind === 'video') ? (0, media_1.mediaList)(kind) : (0, finder_1.look)(q, typeof kind === 'string' ? kind : '')) : null));
        electron_1.ipcMain.handle('lmx:face', (e, name) => (fromOurUI(e.senderFrame?.url) && typeof name === 'string' ? (0, finder_1.face)(name, path.join(electron_1.app.getPath('userData'), 'model-logos')) : null));
        const openAny = (repo, media) => (media === 'image' || media === 'video' ? (0, media_1.openMedia)(repo, media) : (0, finder_1.openRepo)(repo, tmpDir(), asked));
        electron_1.ipcMain.handle('lmx:openRepo', async (e, repo, media) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof repo !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(repo))
                return null;
            try {
                const o = await openAny(repo, media);
                return { info: o.info, versions: o.versions, downloads: o.downloads, likes: o.likes, free: o.free };
            }
            catch (err) {
                return { error: err instanceof Error ? err.message : String(err) };
            }
        });
        electron_1.ipcMain.handle('lmx:getModel', async (e, repo, variant, media) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof repo !== 'string' || typeof variant !== 'string')
                return { ok: false, error: 'bad request' };
            try {
                const o = await openAny(repo, media);
                const v = o.specs.find((x) => x.id === variant);
                const v2 = o.versions.find((x) => x.id === variant);
                if (!v || !v2)
                    return { ok: false, error: 'That version is no longer on Hugging Face.' };
                if (!o.info.runs)
                    return { ok: false, error: o.info.why ?? 'This model does not run yet.' };
                downloads.register({ ...v, info: o.info });
                void downloads.start(v.model, v.id);
                const size = v.files.reduce((s, f) => s + f.bytes, 0);
                if (!o.info.tuned && !o.info.media && !o.ahead)
                    void speedUp(o.info, size, v2, o.card ?? 0, o.drafter ?? null);
                if (o.eyes) {
                    downloads.register(o.eyes);
                    void downloads.start(o.eyes.model, o.eyes.id);
                }
                if (o.info.media)
                    for (const part of downloads.sideParts(v.model))
                        void downloads.start(v.model, part);
                return { ok: true, model: v.model };
            }
            catch (err) {
                return { ok: false, error: err instanceof Error ? err.message : String(err) };
            }
        });
        electron_1.ipcMain.handle('lmx:modelRepos', async (e, model) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof model !== 'string')
                return null;
            const spec = MODEL_REPOS[model];
            if (!spec)
                return { repos: [] };
            if (spec.repos)
                return { repos: spec.repos };
            try {
                const hits = await (0, hub_1.hubSearch)(spec.query ?? model, 40);
                const ok = hits.filter((h) => TRUSTED.includes(h.repo.split('/')[0]) && /gguf/i.test(h.repo));
                return { repos: (ok.length ? ok : hits).slice(0, 4).map((h) => h.repo) };
            }
            catch (err) {
                return { repos: [], error: err instanceof Error ? err.message : String(err) };
            }
        });
        electron_1.ipcMain.handle('lmx:hubRepo', async (e, repo, model) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof repo !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(repo))
                return null;
            const id = typeof model === 'string' && model ? model : hfModelId(repo);
            try {
                const info = await repoInfo(repo, id);
                const states = await downloads.list();
                return {
                    repo, model: id, probe: info.probe, error: info.error,
                    variants: info.variants.map((v) => ({ id: v.id, label: v.label, note: v.note, bytes: v.files.reduce((s, f) => s + f.bytes, 0), parts: v.files.length, status: states.find((s) => s.model === id && s.variant === v.id)?.status ?? 'missing' })),
                };
            }
            catch (err) {
                return { repo, model: id, error: err instanceof Error ? err.message : String(err), variants: [], probe: null };
            }
        });
        electron_1.ipcMain.handle('lmx:hubAdd', async (e, repo, variant, model) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof repo !== 'string' || typeof variant !== 'string')
                return { ok: false, error: 'bad request' };
            const id = typeof model === 'string' && model ? model : hfModelId(repo);
            try {
                const info = await repoInfo(repo, id);
                const v = info.variants.find((x) => x.id === variant);
                if (!v)
                    return { ok: false, error: 'That version is no longer in the repository.' };
                downloads.register(v);
                void downloads.start(id, v.id);
                return { ok: true, model: id };
            }
            catch (err) {
                return { ok: false, error: err instanceof Error ? err.message : String(err) };
            }
        });
        electron_1.ipcMain.handle('lmx:importModel', async (e, file, again) => {
            if (!fromOurUI(e.senderFrame?.url) || !win)
                return null;
            let p = typeof file === 'string' && file ? file : '';
            if (!p) {
                const r = await electron_1.dialog.showOpenDialog(win, { title: i18n_1.tr('Choose a GGUF file'), filters: [{ name: 'GGUF models', extensions: ['gguf'] }], properties: ['openFile'] });
                if (r.canceled || !r.filePaths[0])
                    return null;
                p = r.filePaths[0];
            }
            return (0, importer_1.importModel)(p, downloads, asked, typeof again === 'string' ? again : undefined);
        });
        electron_1.ipcMain.handle('lmx:download', async (e, req) => {
            if (!fromOurUI(e.senderFrame?.url) || !req || typeof req !== 'object')
                return false;
            const { action, model, variant } = req;
            if (typeof model !== 'string' || typeof variant !== 'string' || !downloads.find(model, variant))
                return false;
            if (action === 'start') {
                void downloads.start(model, variant);
                for (const extra of downloads.helpers(model))
                    if (extra.id !== variant)
                        void downloads.start(extra.model, extra.id);
            }
            else if (action === 'pause')
                downloads.pause(model, variant);
            else if (action === 'remove') {
                engine?.send({ type: 'unload', model });
                await new Promise((r) => setTimeout(r, 1500));
                await downloads.remove(model, variant);
                const sides = downloads.sideParts(model);
                if (sides.length && !sides.includes(variant) && !(await downloads.list()).some((x) => x.model === model && !sides.includes(x.variant) && x.status !== 'missing'))
                    for (const part of sides)
                        await downloads.remove(model, part);
                for (const extra of downloads.helpers(model))
                    if (extra.id !== variant && !(await downloads.list()).some((x) => extra.users.includes(x.model) && !x.drafter && x.status !== 'missing'))
                        await downloads.remove(extra.model, extra.id);
            }
            else
                return false;
            return true;
        });
        let buttons = { bar: '#00000000', symbols: '#00000000' };
        let covered = false;
        let coverEnd;
        const dressButtons = () => {
            if (!win || win.isDestroyed())
                return;
            if (process.platform === 'darwin')
                win.setWindowButtonVisibility(!covered);
            else
                win.setTitleBarOverlay({ color: covered ? '#00000000' : buttons.bar, symbolColor: covered ? '#00000000' : buttons.symbols, height: BAR_HEIGHT });
        };
        electron_1.ipcMain.handle('lmx:cover', (e, on) => {
            if (!fromOurUI(e.senderFrame?.url))
                return false;
            clearTimeout(coverEnd);
            covered = on === true;
            dressButtons();
            if (covered)
                coverEnd = setTimeout(() => {
                    covered = false;
                    dressButtons();
                }, 45_000);
            return true;
        });
        electron_1.ipcMain.handle('lmx:theme', (e, colors) => {
            if (!fromOurUI(e.senderFrame?.url) || !win || !colors || typeof colors !== 'object')
                return false;
            const { bar, symbols, back } = colors;
            if (!isColor(bar) || !isColor(symbols) || !isColor(back))
                return false;
            buttons = { bar, symbols };
            dressButtons();
            win.setBackgroundColor(back);
            lightTheme = parseInt(back.slice(1, 3), 16) > 127;
            return true;
        });
        electron_1.ipcMain.handle('lmx:agentSettings', (e, patch) => {
            if (!fromOurUI(e.senderFrame?.url))
                return null;
            if (patch && typeof patch === 'object') {
                const p = patch;
                if (p.browser === 'hidden' || p.browser === 'visible')
                    settings.agentBrowser = p.browser;
                if ((0, agentBrowser_1.isEngine)(p.search))
                    settings.agentSearch = p.search;
                if (typeof p.workspace === 'string' && fsSync.existsSync(p.workspace))
                    settings.agentWorkspace = p.workspace;
                saveSettings(settings);
            }
            for (const b of browsers.values())
                b.engine = settings.agentSearch ?? 'mixed';
            return { browser: settings.agentBrowser ?? 'hidden', search: settings.agentSearch ?? 'mixed', workspace: settings.agentWorkspace ?? defaultWorkspace() };
        });
        electron_1.ipcMain.handle('lmx:perf', (e, patch) => {
            if (!fromOurUI(e.senderFrame?.url))
                return null;
            if (patch && typeof patch === 'object' && typeof patch.maxSpeed === 'boolean') {
                const { maxSpeed: want, later } = patch;
                if (want !== fullSpeed()) {
                    settings = { ...settings, maxSpeed: want };
                    saveSettings(settings);
                }
                if (!later && want !== ranFull) {
                    ranFull = want;
                    const old = engine;
                    engine = null;
                    old?.removeAllListeners();
                    old?.stop();
                    clearTimeout(speedStart);
                    speedStart = setTimeout(startEngine, 900);
                }
            }
            return { maxSpeed: fullSpeed() };
        });
        electron_1.ipcMain.handle('lmx:chooseWorkspace', async (e) => {
            if (!fromOurUI(e.senderFrame?.url) || !win)
                return null;
            const r = await electron_1.dialog.showOpenDialog(win, { title: i18n_1.tr('Choose the folder the agent works in'), defaultPath: settings.agentWorkspace ?? defaultWorkspace(), properties: ['openDirectory', 'createDirectory'] });
            if (r.canceled || !r.filePaths[0])
                return null;
            return r.filePaths[0];
        });
        electron_1.ipcMain.handle('lmx:showAgentBrowser', (e) => fromOurUI(e.senderFrame?.url));
        electron_1.ipcMain.handle('lmx:blobPut', (e, id, data) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof id !== 'string' || !BLOB_ID.test(id) || typeof data !== 'string')
                return false;
            if (vault.state().enabled && !vault.state().unlocked)
                return false;
            fsSync.mkdirSync(BLOB_DIR(), { recursive: true });
            fsSync.writeFileSync(path.join(BLOB_DIR(), `${id}.bin`), vault.seal(Buffer.from(data, 'utf8')));
            return true;
        });
        electron_1.ipcMain.handle('lmx:blobGet', (e, id) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof id !== 'string' || !BLOB_ID.test(id))
                return null;
            try {
                return vault.open(fsSync.readFileSync(path.join(BLOB_DIR(), `${id}.bin`)))?.toString('utf8') ?? null;
            }
            catch {
                return null;
            }
        });
        electron_1.ipcMain.handle('lmx:blobDrop', (e, ids) => {
            if (!fromOurUI(e.senderFrame?.url) || !Array.isArray(ids))
                return false;
            for (const id of ids)
                if (typeof id === 'string' && BLOB_ID.test(id))
                    fsSync.rmSync(path.join(BLOB_DIR(), `${id}.bin`), { force: true });
            return true;
        });
        let lastUpdate = null;
        electron_1.ipcMain.handle('lmx:version', (e) => (fromOurUI(e.senderFrame?.url) ? (0, update_js_1.version)() : null));
        electron_1.ipcMain.handle('lmx:setLang', (e, l) => {
            if (!fromOurUI(e.senderFrame?.url) || (l !== 'en' && l !== 'fr'))
                return false;
            settings = { ...settings, lang: l };
            saveSettings(settings);
            i18n_1.setLang(l);
            return true;
        });
        electron_1.ipcMain.handle('lmx:updateCheck', async (e) => {
            if (!fromOurUI(e.senderFrame?.url))
                return null;
            lastUpdate = await (0, update_js_1.checkUpdate)();
            return lastUpdate;
        });
        electron_1.ipcMain.handle('lmx:updateInstall', async (e) => {
            if (!fromOurUI(e.senderFrame?.url) || !lastUpdate)
                return 'Check for updates first.';
            return (0, update_js_1.installUpdate)(lastUpdate, (done, total) => toUI({ type: 'update_progress', done, total }));
        });
        electron_1.ipcMain.handle('lmx:pickFiles', async (e) => {
            if (!fromOurUI(e.senderFrame?.url) || !win)
                return [];
            const r = await electron_1.dialog.showOpenDialog(win, { title: i18n_1.tr('Add files to the chat'), properties: ['openFile', 'multiSelections'] });
            if (r.canceled)
                return [];
            return r.filePaths.slice(0, 20).map(attach_js_1.readAttachment);
        });
        const alerts = new botAlert_1.BotAlerts(ORIGIN, (id) => {
            if (win && !win.isDestroyed()) {
                if (win.isMinimized())
                    win.restore();
                win.show();
                win.focus();
            }
            toUI({ type: 'bot_open', bot: id });
        });
        electron_1.app.on('before-quit', () => alerts.clear());
        electron_1.ipcMain.handle('lmx:alert', (e, a) => {
            if (!fromOurUI(e.senderFrame?.url) || !a || typeof a !== 'object')
                return false;
            const x = a;
            if (typeof x.id !== 'string' || typeof x.name !== 'string' || typeof x.text !== 'string')
                return false;
            const l = (x.look ?? {});
            const n = (k) => (typeof l[k] === 'number' ? l[k] : 0);
            alerts.show({ id: x.id, name: x.name.slice(0, 60), label: String(x.label ?? '').slice(0, 80), look: { color: n('color') }, text: x.text.slice(0, 40000), theme: lightTheme ? 'light' : 'dark', trial: x.trial === true, ask: x.ask === true });
            return true;
        });
        electron_1.ipcMain.handle('lmx:botFolder', async (e, id, name) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof id !== 'string' || typeof name !== 'string')
                return null;
            const root = path.join(electron_1.app.getPath('documents'), 'THP Gateway', 'THP Bots');
            const plain = name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'Bot';
            for (let i = 1; i < 200; i++) {
                const dir = path.join(root, i === 1 ? plain : `${plain} ${i}`);
                try {
                    await fs.mkdir(root, { recursive: true });
                    await fs.mkdir(dir);
                    return dir;
                }
                catch (err) {
                    if (err.code !== 'EEXIST')
                        return null;
                }
            }
            return null;
        });
        electron_1.ipcMain.handle('lmx:skillSave', (e, id, text) => (fromOurUI(e.senderFrame?.url) && typeof text === 'string' ? skills.write(typeof id === 'string' ? id : null, text) : null));
        electron_1.ipcMain.handle('lmx:skillRaw', (e, id) => (fromOurUI(e.senderFrame?.url) && typeof id === 'string' ? skills.raw(id) : null));
        electron_1.ipcMain.handle('lmx:skills', (e) => (fromOurUI(e.senderFrame?.url) ? skills.list() : null));
        electron_1.ipcMain.handle('lmx:skillPick', async (e) => {
            if (!fromOurUI(e.senderFrame?.url) || !win)
                return null;
            const r = await electron_1.dialog.showOpenDialog(win, { title: i18n_1.tr('Choose a skill file'), filters: [{ name: i18n_1.tr('Skill files'), extensions: ['md', 'markdown', 'mdx', 'txt'] }], properties: ['openFile', 'multiSelections'] });
            return r.canceled ? null : r.filePaths.slice(0, 20);
        });
        electron_1.ipcMain.handle('lmx:skillImport', (e, p) => (fromOurUI(e.senderFrame?.url) && typeof p === 'string' ? skills.add(p) : null));
        electron_1.ipcMain.handle('lmx:skillTexts', (e, ids) => (fromOurUI(e.senderFrame?.url) && Array.isArray(ids) ? skills.texts(ids.filter((x) => typeof x === 'string').slice(0, 20)) : null));
        electron_1.ipcMain.handle('lmx:skillRemove', async (e, id) => {
            const dir = fromOurUI(e.senderFrame?.url) && typeof id === 'string' ? skills.folder(id) : null;
            if (!dir || !fsSync.existsSync(dir))
                return false;
            await electron_1.shell.trashItem(dir).catch(() => fs.rm(dir, { recursive: true, force: true }));
            return !fsSync.existsSync(dir);
        });
        electron_1.ipcMain.handle('lmx:readFiles', (e, paths) => {
            if (!fromOurUI(e.senderFrame?.url) || !Array.isArray(paths))
                return [];
            return paths.filter((p) => typeof p === 'string' && path.isAbsolute(p)).slice(0, 20).map(attach_js_1.readAttachment);
        });
        electron_1.ipcMain.handle('lmx:lockState', (e) => (fromOurUI(e.senderFrame?.url) ? vault.state() : null));
        electron_1.ipcMain.handle('lmx:unlock', (e, pin) => {
            if (!fromOurUI(e.senderFrame?.url) || !(0, vault_1.validPin)(pin))
                return { ok: false, left: vault.state().max - vault.state().fails, wipe: false };
            const r = vault.unlock(pin);
            if (!r.ok && r.wipe)
                setTimeout(() => void panic(), 900);
            return r;
        });
        electron_1.ipcMain.handle('lmx:lockEnable', (e, pin, data, plain) => {
            if (!fromOurUI(e.senderFrame?.url) || !(0, vault_1.validPin)(pin) || !data || typeof data !== 'object')
                return false;
            vault.enable(pin, data, blobFiles());
            dropBook();
            fsSync.rmSync(CHAT_CACHE(), { recursive: true, force: true });
            fsSync.writeFileSync(RESTORE_FILE(), JSON.stringify(plain && typeof plain === 'object' ? plain : {}));
            fsSync.writeFileSync(PURGE_FLAG(), '1');
            setTimeout(() => {
                electron_1.app.relaunch();
                electron_1.app.exit(0);
            }, 1600);
            return true;
        });
        electron_1.ipcMain.handle('lmx:bookLoad', (e) => {
            if (!fromOurUI(e.senderFrame?.url) || vault.state().enabled)
                return null;
            return loadBook();
        });
        electron_1.ipcMain.handle('lmx:bookSave', (e, text) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof text !== 'string' || vault.state().enabled)
                return false;
            pruneChats(text);
            return saveBook(text);
        });
        electron_1.ipcMain.on('lmx:bookSaveNow', (e, text) => {
            e.returnValue = fromOurUI(e.senderFrame?.url) && typeof text === 'string' && !vault.state().enabled ? saveBook(text) : false;
        });
        electron_1.ipcMain.handle('lmx:lsRestore', (e) => {
            if (!fromOurUI(e.senderFrame?.url))
                return null;
            try {
                const v = JSON.parse(fsSync.readFileSync(RESTORE_FILE(), 'utf8'));
                fsSync.rmSync(RESTORE_FILE(), { force: true });
                return v;
            }
            catch {
                return null;
            }
        });
        electron_1.ipcMain.handle('lmx:lockDisable', (e, pin) => {
            if (!fromOurUI(e.senderFrame?.url) || !(0, vault_1.validPin)(pin))
                return { ok: false, left: 0, wipe: false };
            const r = vault.disable(pin, blobFiles(), (data) => saveBook(JSON.stringify(data)));
            if (!r.ok && r.wipe)
                setTimeout(() => void panic(), 900);
            return r;
        });
        electron_1.ipcMain.handle('lmx:vaultSave', (e, data) => {
            if (!fromOurUI(e.senderFrame?.url) || !data || typeof data !== 'object')
                return false;
            return vault.save(data);
        });
        electron_1.ipcMain.handle('lmx:lockNow', (e) => {
            if (!fromOurUI(e.senderFrame?.url) || !vault.state().enabled)
                return false;
            vault.lock();
            closeBrowsers();
            win?.webContents.reload();
            return true;
        });
        electron_1.ipcMain.handle('lmx:panic', async (e) => {
            if (!fromOurUI(e.senderFrame?.url))
                return null;
            return panic();
        });
        let awake = -1;
        electron_1.ipcMain.handle('lmx:keepAwake', (e, on) => {
            if (!fromOurUI(e.senderFrame?.url))
                return false;
            if (on === true && awake < 0)
                awake = electron_1.powerSaveBlocker.start('prevent-app-suspension');
            if (on !== true && awake >= 0) {
                electron_1.powerSaveBlocker.stop(awake);
                awake = -1;
            }
            return true;
        });
        electron_1.ipcMain.handle('lmx:browserBounds', (e, r) => {
            if (!fromOurUI(e.senderFrame?.url) || !win)
                return false;
            const ok = r && typeof r === 'object' && ['x', 'y', 'width', 'height'].every((k) => typeof r[k] === 'number');
            viewBox = ok ? { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) } : null;
            browserOf(viewing).show(viewBox);
            return true;
        });
        electron_1.ipcMain.handle('lmx:browserView', (e, owner) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof owner !== 'string' || !/^[\w-]{0,40}$/.test(owner))
                return false;
            if (owner !== viewing) {
                browsers.get(viewing)?.show(null);
                viewing = owner;
                browserOf(owner).show(viewBox);
            }
            return true;
        });
        electron_1.ipcMain.handle('lmx:browserDrop', async (e, owner) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof owner !== 'string' || !/^[\w-]{1,40}$/.test(owner))
                return false;
            await browserOf(owner).wipe();
            return true;
        });
        electron_1.ipcMain.handle('lmx:browserNav', (e, action, arg) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof action !== 'string')
                return false;
            if (action === 'page')
                return typeof arg === 'string' && arg.length < 20_000_000 ? browserOf(viewing).userNav('preview', keepPage(arg)) : false;
            return browserOf(viewing).userNav(action, typeof arg === 'number' || typeof arg === 'string' ? arg : undefined);
        });
        electron_1.ipcMain.handle('lmx:showItem', (e, p) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof p !== 'string' || !fsSync.existsSync(p))
                return false;
            electron_1.shell.showItemInFolder(p);
            return true;
        });
        electron_1.ipcMain.handle('lmx:pcPermission', (e) => {
            if (!fromOurUI(e.senderFrame?.url))
                return null;
            const mac = process.platform === 'darwin';
            return {
                platform: process.platform,
                accessibility: mac ? electron_1.systemPreferences.isTrustedAccessibilityClient(false) : true,
                microphone: mac ? electron_1.systemPreferences.getMediaAccessStatus('microphone') : 'granted',
                wayland: process.platform === 'linux' && (process.env.XDG_SESSION_TYPE === 'wayland' || (!!process.env.WAYLAND_DISPLAY && !process.env.DISPLAY)),
            };
        });
        electron_1.ipcMain.handle('lmx:pcPermissionAsk', async (e, kind) => {
            if (!fromOurUI(e.senderFrame?.url) || process.platform !== 'darwin')
                return false;
            const pane = (p) => void electron_1.shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${p}`);
            if (kind === 'accessibility') {
                const ok = electron_1.systemPreferences.isTrustedAccessibilityClient(true);
                if (!ok)
                    pane('Privacy_Accessibility');
                return ok;
            }
            if (kind === 'microphone') {
                if (['denied', 'restricted'].includes(electron_1.systemPreferences.getMediaAccessStatus('microphone'))) {
                    pane('Privacy_Microphone');
                    return false;
                }
                return electron_1.systemPreferences.askForMediaAccess('microphone');
            }
            if (kind === 'input') {
                pane('Privacy_ListenEvent');
                return true;
            }
            return false;
        });
        electron_1.ipcMain.handle('lmx:pcVoice', (e, cfg) => {
            if (!fromOurUI(e.senderFrame?.url) || !cfg || typeof cfg !== 'object')
                return false;
            const c = cfg;
            const g = c.gen ?? {};
            if (typeof c.whisper !== 'string' || !/^[\w.-]{1,40}$/.test(c.whisper) || typeof g.model !== 'string' || !/^[\w.-]{1,80}$/.test(g.model))
                return false;
            return pcOverlay.startVoice({
                whisper: c.whisper,
                lang: typeof c.lang === 'string' ? c.lang.slice(0, 12) : 'auto',
                mic: typeof c.mic === 'string' ? c.mic.slice(0, 200) : 'default',
                gen: {
                    model: g.model,
                    variant: typeof g.variant === 'string' ? g.variant.slice(0, 80) : undefined,
                    context: typeof g.context === 'number' && g.context > 0 ? Math.min(g.context, 1_048_576) : 32768,
                    turbo: g.turbo === true,
                    think_limit: typeof g.think_limit === 'number' ? g.think_limit : undefined,
                },
            });
        });
        electron_1.ipcMain.handle('lmx:openMediaDir', async (e, kind) => {
            if (!fromOurUI(e.senderFrame?.url) || (kind !== 'videos' && kind !== 'images'))
                return false;
            const dir = kind === 'videos' ? videosDir() : imagesDir();
            try {
                fsSync.mkdirSync(dir, { recursive: true });
            }
            catch {
                return false;
            }
            return (await electron_1.shell.openPath(dir)) === '';
        });
        electron_1.ipcMain.handle('lmx:openLink', async (e, url) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof url !== 'string' || url.length > 8000)
                return false;
            try {
                const to = new URL(url);
                if (to.protocol !== 'https:' && to.protocol !== 'http:')
                    return false;
                await electron_1.shell.openExternal(to.toString());
                return true;
            }
            catch {
                return false;
            }
        });
        electron_1.ipcMain.handle('lmx:copy', (e, text) => {
            if (!fromOurUI(e.senderFrame?.url) || typeof text !== 'string' || text.length > 8_000_000)
                return false;
            electron_1.clipboard.writeText(text);
            return true;
        });
        electron_1.ipcMain.handle('lmx:reveal', async (e, req) => {
            if (!fromOurUI(e.senderFrame?.url) || !req || typeof req !== 'object')
                return false;
            const { model, variant } = req;
            if (typeof model !== 'string' || typeof variant !== 'string')
                return false;
            const dir = downloads.folder(model, variant);
            if (!dir)
                return false;
            const own = downloads.find(model, variant)?.from?.[0];
            if (own) {
                electron_1.shell.showItemInFolder(own);
                return true;
            }
            const target = fsSync.existsSync(dir) ? dir : modelsDir();
            return (await electron_1.shell.openPath(target)) === '';
        });
        electron_1.ipcMain.handle('lmx:chooseModelsDir', async (e) => {
            if (!fromOurUI(e.senderFrame?.url) || !win)
                return null;
            const r = await electron_1.dialog.showOpenDialog(win, { title: i18n_1.tr('Choose a folder for model files'), defaultPath: modelsDir(), properties: ['openDirectory', 'createDirectory'] });
            if (r.canceled || !r.filePaths[0] || path.resolve(r.filePaths[0]) === path.resolve(modelsDir()))
                return { dir: modelsDir(), error: null };
            downloads.pauseAll();
            for (let i = 0; i < 80 && downloads.busy(); i++)
                await new Promise((done) => setTimeout(done, 100));
            if (downloads.busy())
                return { dir: modelsDir(), error: 'A download is still saving its last part. Try again in a moment.' };
            settings = { ...settings, modelsDir: r.filePaths[0] };
            saveSettings(settings);
            const old = engine;
            engine = null;
            old?.removeAllListeners();
            old?.stop();
            setTimeout(startEngine, 900);
            return { dir: modelsDir(), error: null };
        });
        downloads.on('state', (s) => toUI({ type: 'download', ...s }));
        electron_1.ipcMain.handle('lmx:setIcon', (e, dataUrl) => {
            if (!fromOurUI(e.senderFrame?.url) || !win)
                return false;
            if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,') || dataUrl.length > 2_000_000)
                return false;
            const img = electron_1.nativeImage.createFromDataURL(dataUrl);
            if (img.isEmpty())
                return false;
            win.setIcon(img);
            return true;
        });
        startEngine();
        createWindow();
        void downloads.resume().then(() => downloads.list()).then((items) => {
            for (const it of items) {
                if (it.drafter || it.status !== 'done')
                    continue;
                for (const extra of downloads.helpers(it.model)) {
                    if (extra.id === 'eyes')
                        continue;
                    const t = items.find((x) => x.model === extra.model && x.variant === extra.id);
                    if (!t || (t.status !== 'done' && t.status !== 'downloading'))
                        void downloads.start(extra.model, extra.id);
                }
            }
        }).then(() => new Promise((r) => setTimeout(r, 20_000))).then(speedUpOld).catch(() => undefined);
    });
    electron_1.app.on('web-contents-created', (_e, contents) => {
        contents.on('will-navigate', (ev, url) => {
            const web = agentBrowser_1.agentSessions.has(contents.session);
            const open = /^https?:/i.test(url) || (/^file:/i.test(url) && /^file:/i.test(contents.getURL()));
            const reach = (0, agentBrowser_1.onThisPc)(url) && !(0, agentBrowser_1.onThisPc)(contents.getURL());
            if (web ? !open || reach : !url.startsWith(ORIGIN + '/'))
                ev.preventDefault();
        });
        contents.setWindowOpenHandler(() => ({ action: 'deny' }));
        contents.on('will-attach-webview', (ev) => ev.preventDefault());
        contents.on('context-menu', (_ev, p) => {
            const f = p.editFlags;
            const items = [];
            if (p.isEditable) {
                items.push({ role: 'undo', enabled: f.canUndo }, { role: 'redo', enabled: f.canRedo }, { type: 'separator' });
                items.push({ role: 'cut', enabled: f.canCut }, { role: 'copy', enabled: f.canCopy }, { role: 'paste', enabled: f.canPaste }, { type: 'separator' }, { role: 'selectAll' });
            }
            else if (p.selectionText.trim()) {
                items.push({ role: 'copy' }, { type: 'separator' }, { role: 'selectAll' });
            }
            else {
                items.push({ role: 'selectAll' });
            }
            electron_1.Menu.buildFromTemplate(items).popup();
        });
    });
    electron_1.app.on('before-quit', () => {
        closeBrowsers();
        engine?.stop();
    });
    electron_1.app.on('will-quit', () => engine?.killNow());
    electron_1.app.on('window-all-closed', () => electron_1.app.quit());
}
