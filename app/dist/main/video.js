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
exports.VideoMaker = void 0;
const electron_1 = require("electron");
const crypto = __importStar(require("node:crypto"));
const fsSync = __importStar(require("node:fs"));
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const node_stream_1 = require("node:stream");
const scriptCheck_1 = require("./scriptCheck");
const RUNNER_FILES = {
    '/video.html': 'text/html; charset=utf-8',
    '/js/videoRunner.js': 'text/javascript; charset=utf-8',
    '/js/mp4.js': 'text/javascript; charset=utf-8',
    '/js/videoKit.js': 'text/javascript; charset=utf-8',
    '/js/videoCheck.js': 'text/javascript; charset=utf-8',
    '/js/videoAudio.js': 'text/javascript; charset=utf-8',
};
const RUNNER_CSP = "default-src 'none'; script-src 'self' 'unsafe-eval'; img-src blob: data:; media-src blob: data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
const ASSET_TYPES = {
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.bmp': 'image/bmp',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.opus': 'audio/ogg',
};
const MEDIA_TYPES = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
const SCRIPT_EXT = ['.js', '.mjs'];
const MAX_SCRIPT = 600_000;
const MAX_ASSET = 80 * 1024 * 1024;
const START_LIMIT_MS = 30_000;
const IDLE_LIMIT_MS = 90_000;
const NOT_THE_SCRIPT = 'The script is fine and was not even read, so do not change it. Render it once more. If that fails too, tell the user that the video renderer of the app did not start.';
const TOTAL_LIMIT_MS = 20 * 60_000;
const inside = (root, p) => {
    const r = path.resolve(root).toLowerCase();
    const q = path.resolve(p).toLowerCase();
    return q === r || q.startsWith(r.endsWith(path.sep) ? r : r + path.sep);
};
const human = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
class VideoMaker {
    uiRoot;
    thumbsDir;
    preload;
    ses = null;
    jobs = new Map();
    tokens = new Map();
    byPath = new Map();
    constructor(uiRoot, thumbsDir, preload) {
        this.uiRoot = uiRoot;
        this.thumbsDir = thumbsDir;
        this.preload = preload;
    }
    init() {
        const ses = electron_1.session.fromPartition('lmx-video');
        this.ses = ses;
        ses.protocol.handle('lmxv', (req) => this.serveRunner(req));
        ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(lmxv:|blob:|data:)/i.test(d.url) }));
        ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
        ses.setPermissionCheckHandler(() => false);
        electron_1.ipcMain.handle('lmxv:job', (e) => {
            const j = this.jobs.get(e.sender.id);
            j?.begun();
            return j ? { script: j.script, name: j.name, size: j.size ?? null, format: j.format ?? null, voice: j.voice ?? 'off', length: j.length ?? null, sound: j.sound !== false, raw: j.raw ? { width: j.raw.width, height: j.raw.height, frames: j.raw.frames, fps: j.raw.fps, audio: j.raw.wav ? path.basename(j.raw.wav) : null } : null } : null;
        });
        electron_1.ipcMain.handle('lmxv:frame', async (e, i) => {
            const r = this.jobs.get(e.sender.id)?.raw;
            const n = Number(i);
            if (!r || !Number.isInteger(n) || n < 0 || n >= r.frames)
                return { error: 'no such frame' };
            const size = r.width * r.height * 3;
            let fh = null;
            try {
                fh = await fs.open(r.raw, 'r');
                const buf = Buffer.alloc(size);
                await fh.read(buf, 0, size, n * size);
                return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + size) };
            }
            catch {
                return { error: 'the frame could not be read' };
            }
            finally {
                await fh?.close();
            }
        });
        electron_1.ipcMain.handle('lmxv:read', (e, name) => this.readAsset(e.sender.id, name));
        electron_1.ipcMain.handle('lmxv:speak', (e, req) => this.speak(e.sender.id, req));
        electron_1.ipcMain.on('lmxv:progress', (e, p) => this.jobs.get(e.sender.id)?.touch(Number(p) || 0));
        electron_1.ipcMain.handle('lmxv:done', (e, r) => {
            this.jobs.get(e.sender.id)?.resolve(r);
        });
    }
    async serveRunner(req) {
        const url = new URL(req.url);
        const type = url.host === 'render' ? RUNNER_FILES[url.pathname] : undefined;
        const lost = () => {
            if (/\.js$/.test(url.pathname))
                for (const j of this.jobs.values())
                    j.missing(url.pathname.split('/').pop() ?? '');
            return new Response('not found', { status: 404 });
        };
        if (!type)
            return lost();
        try {
            const data = await fs.readFile(path.join(this.uiRoot, url.pathname));
            return new Response(data, { status: 200, headers: { 'Content-Type': type, 'Content-Security-Policy': RUNNER_CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' } });
        }
        catch {
            return lost();
        }
    }
    async readAsset(id, name) {
        const j = this.jobs.get(id);
        if (!j)
            return { error: 'no render in progress' };
        if (typeof name !== 'string' || !name.trim())
            return { error: 'no file name given' };
        const p = path.resolve(j.dir, name.trim());
        if (!inside(j.workspace, p) && !inside(j.dir, p))
            return { error: 'only files inside the working folder can be used' };
        const type = ASSET_TYPES[path.extname(p).toLowerCase()];
        if (!type)
            return { error: 'only images (png, jpg, webp, gif, svg) and audio (mp3, wav, ogg, m4a, flac) can be used' };
        try {
            const st = await fs.stat(p);
            if (!st.isFile())
                return { error: 'not a file' };
            if (st.size > MAX_ASSET)
                return { error: 'the file is larger than 80 MB' };
            const buf = await fs.readFile(p);
            return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), type };
        }
        catch {
            return { error: 'the file does not exist' };
        }
    }
    mediaUrl(origin, p) {
        if (typeof p !== 'string' || !p)
            return null;
        const abs = path.resolve(p);
        if (!MEDIA_TYPES[path.extname(abs).toLowerCase()])
            return null;
        let mtime = 0;
        try {
            const st = fsSync.statSync(abs);
            if (!st.isFile())
                return null;
            mtime = Math.round(st.mtimeMs);
        }
        catch {
            return null;
        }
        let tok = this.byPath.get(abs);
        if (!tok) {
            tok = crypto.randomBytes(12).toString('hex');
            this.tokens.set(tok, abs);
            this.byPath.set(abs, tok);
        }
        return `${origin}/__media/${tok}${path.extname(abs).toLowerCase()}?v=${mtime}`;
    }
    async serveMedia(rel, req) {
        const tok = rel.replace(/^\/__media\//, '').replace(/\.[a-z0-9]+$/i, '');
        const p = this.tokens.get(tok);
        if (!p)
            return new Response('not found', { status: 404 });
        const type = MEDIA_TYPES[path.extname(p).toLowerCase()] ?? 'application/octet-stream';
        const rangeHeader = req.headers.get('range');
        if (!rangeHeader) {
            try {
                const st = await fs.stat(p);
                const body = node_stream_1.Readable.toWeb(fsSync.createReadStream(p));
                return new Response(body, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(st.size), 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' } });
            }
            catch {
                return new Response('not found', { status: 404 });
            }
        }
        try {
            const size = (await fs.stat(p)).size;
            const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
            let start = 0;
            let end = size - 1;
            if (m) {
                if (m[1])
                    start = Number(m[1]);
                if (m[2])
                    end = Math.min(size - 1, Number(m[2]));
                if (!m[1] && m[2]) {
                    start = Math.max(0, size - Number(m[2]));
                    end = size - 1;
                }
            }
            if (start >= size || end < start)
                return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
            const body = node_stream_1.Readable.toWeb(fsSync.createReadStream(p, { start, end }));
            return new Response(body, {
                status: 206,
                headers: {
                    'Content-Type': type,
                    'Content-Length': String(end - start + 1),
                    'Accept-Ranges': 'bytes',
                    'Content-Range': `bytes ${start}-${end}/${size}`,
                    'Cache-Control': 'no-cache',
                    'X-Content-Type-Options': 'nosniff',
                },
            });
        }
        catch {
            return new Response('not found', { status: 404 });
        }
    }
    speaker = null;
    async speak(id, req) {
        const j = this.jobs.get(id);
        if (!j)
            return { error: 'no render in progress' };
        const voice = j.voice ?? 'off';
        if (voice === 'off')
            return { error: 'off' };
        const lines = (Array.isArray(req?.lines) ? (req.lines) : []).map((l) => String(l ?? '').slice(0, 600)).slice(0, 80);
        if (!lines.length)
            return { lines: [] };
        const cache = path.join(j.dir, '.voice');
        try {
            await fs.mkdir(cache, { recursive: true });
        }
        catch {
            return { error: 'the narration folder could not be created' };
        }
        const keys = lines.map((l) => crypto.createHash('sha1').update(`${voice}|${l}`).digest('hex').slice(0, 16));
        const metas = await Promise.all(keys.map(async (k) => {
            try {
                await fs.stat(path.join(cache, `${k}.wav`));
                return JSON.parse(await fs.readFile(path.join(cache, `${k}.json`), 'utf8'));
            }
            catch {
                return null;
            }
        }));
        const todo = keys.map((k, i) => ({ k, i })).filter((x) => !metas[x.i]);
        if (todo.length) {
            if (!this.speaker)
                return { error: 'the narrator is not available' };
            const beat = setInterval(() => j.touch(0), 4000);
            try {
                const res = await this.speaker(voice, todo.map((x) => lines[x.i]), todo.map((x) => path.join(cache, `${x.k}.wav`)));
                const out = Array.isArray(res.lines) ? res.lines : [];
                for (let n = 0; n < todo.length; n++) {
                    const r = out[n];
                    if (!r)
                        continue;
                    const meta = { dur: Number(r.dur) || 0, words: Array.isArray(r.words) ? r.words : [] };
                    metas[todo[n].i] = meta;
                    await fs.writeFile(path.join(cache, `${todo[n].k}.json`), JSON.stringify(meta)).catch(() => { });
                }
            }
            catch (e) {
                return { error: String(e) };
            }
            finally {
                clearInterval(beat);
            }
        }
        return { lines: keys.map((k, i) => ({ name: `.voice/${k}.wav`, dur: metas[i]?.dur ?? 0, words: metas[i]?.words ?? [] })) };
    }
    owners = null;
    ownersFile() {
        return path.join(this.thumbsDir(), 'owners.json');
    }
    async outputPath(dir, base, script) {
        if (!this.owners) {
            try {
                this.owners = JSON.parse(await fs.readFile(this.ownersFile(), 'utf8'));
            }
            catch {
                this.owners = {};
            }
        }
        const me = script.toLowerCase();
        for (let i = 1; i < 200; i++) {
            const cand = path.join(dir, `${base}${i > 1 ? `-${i}` : ''}.mp4`);
            const key = cand.toLowerCase();
            if (this.owners[key] === me || !fsSync.existsSync(cand)) {
                this.owners[key] = me;
                try {
                    fsSync.mkdirSync(this.thumbsDir(), { recursive: true });
                    await fs.writeFile(this.ownersFile(), JSON.stringify(this.owners));
                }
                catch {
                }
                return cand;
            }
        }
        return path.join(dir, `${base}-${Date.now()}.mp4`);
    }
    async render(scriptArg, workspace, onProgress, outDir, opts = {}) {
        const ws = path.resolve(workspace);
        const said = scriptArg.trim().replace(/^["']|["']$/g, '');
        let script = path.resolve(ws, process.platform === 'win32' ? said.replace(/([^\\/.])\.+(?=[\\/])/g, '$1') : said);
        if (!fsSync.existsSync(script)) {
            const near = path.join(ws, path.basename(said));
            if (fsSync.existsSync(near))
                script = near;
        }
        const fail = (text) => ({ ok: false, text, title: 'Video not rendered' });
        if (!SCRIPT_EXT.includes(path.extname(script).toLowerCase()))
            return fail('Give the path of the .js animation script to render, for example video(action="render", path="intro.js").');
        let text;
        try {
            const st = await fs.stat(script);
            if (st.size > MAX_SCRIPT)
                return fail('The script is larger than 600 KB. Keep video scripts short.');
            text = await fs.readFile(script, 'utf8');
        }
        catch {
            return fail(`The script ${path.basename(script)} does not exist. Write it first with the write tool, then render it.`);
        }
        if (!this.ses)
            return fail('The video renderer is not ready yet.');
        const problem = (0, scriptCheck_1.syntaxProblem)(text);
        if (problem)
            return fail(problem);
        const dir = path.dirname(script);
        const base = path.basename(script).replace(/\.(video\.)?m?js$/i, '');
        const started = Date.now();
        const result = await this.runWindow({ script: text, name: path.basename(script), dir, workspace: ws, size: opts.size, format: opts.format, voice: opts.voice, length: opts.length, sound: opts.sound }, onProgress);
        if (!result.ok || !result.mp4) {
            const why = result.error ?? 'Rendering failed.';
            const line = Number(/\(line (\d+)\)/.exec(why)?.[1] ?? 0);
            return fail(line ? `${why}${(0, scriptCheck_1.showLine)(text, line)}` : why);
        }
        const out = outDir ? await this.outputPath(outDir, base, script) : path.join(dir, `${base}.mp4`);
        try {
            await fs.writeFile(out, Buffer.from(result.mp4));
        }
        catch (e) {
            return fail(`The video could not be saved: ${e instanceof Error ? e.message : String(e)}`);
        }
        const thumb = await this.saveThumb(out, result.thumb);
        const bytes = result.mp4.byteLength;
        const info = { path: out, name: path.basename(out), script, thumb, width: result.width ?? 0, height: result.height ?? 0, fps: result.fps ?? 0, duration: result.duration ?? 0, bytes, codec: result.codec ?? '', audio: !!result.audio, created: Date.now() };
        const secs = ((result.ms ?? Date.now() - started) / 1000).toFixed(1);
        const warn = result.warnings?.length ? ` Notes: ${result.warnings.join(' ')}` : '';
        const model = `Rendered ${info.name}: ${info.duration.toFixed(1)} s, ${info.width}×${info.height}, ${info.fps} fps, ${info.codec}${info.audio ? ' with sound' : ', no sound'}, ${human(bytes)}, in ${secs} s. It is open in the player for the user.${warn}`;
        const shots = result.sheet ? await this.saveSheet(result.sheet) : [];
        return { ok: true, text: model, model, title: `Rendered ${info.name}`, path: out, video: info, shots };
    }
    sheets = null;
    async saveSheet(s) {
        if (!this.sheets || s.data.byteLength !== s.w * s.h * 3)
            return [];
        try {
            const dir = this.sheets();
            await fs.mkdir(dir, { recursive: true });
            const buf = Buffer.from(s.data);
            const file = path.join(dir, `${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 24)}-${s.w}x${s.h}.rgb`);
            await fs.writeFile(file, buf);
            return [{ file, w: s.w, h: s.h }];
        }
        catch {
            return [];
        }
    }
    async saveThumb(out, data) {
        if (!data)
            return undefined;
        try {
            fsSync.mkdirSync(this.thumbsDir(), { recursive: true });
            const thumb = path.join(this.thumbsDir(), `${crypto.createHash('sha1').update(out.toLowerCase()).digest('hex').slice(0, 16)}.jpg`);
            await fs.writeFile(thumb, Buffer.from(data));
            return thumb;
        }
        catch {
            return undefined;
        }
    }
    async encodeRaw(clip, out, prompt, onProgress) {
        if (!this.ses)
            return { ok: false, error: 'The video encoder is not ready yet.' };
        const dir = path.dirname(clip.raw);
        const result = await this.runWindow({ script: '', name: path.basename(out), dir, workspace: dir, raw: clip }, onProgress);
        if (!result.ok || !result.mp4)
            return { ok: false, error: result.error ?? 'The video could not be encoded.' };
        try {
            await fs.mkdir(path.dirname(out), { recursive: true });
            await fs.writeFile(out, Buffer.from(result.mp4));
        }
        catch (e) {
            return { ok: false, error: `The video could not be saved: ${e instanceof Error ? e.message : String(e)}` };
        }
        const thumb = await this.saveThumb(out, result.thumb);
        return { ok: true, video: { path: out, name: path.basename(out), script: prompt, thumb, width: result.width ?? clip.width, height: result.height ?? clip.height, fps: result.fps ?? clip.fps, duration: result.duration ?? clip.frames / clip.fps, bytes: result.mp4.byteLength, codec: result.codec ?? '', audio: !!result.audio, created: Date.now() } };
    }
    async runWindow(job, onProgress) {
        const win = new electron_1.BrowserWindow({
            show: false,
            width: 320,
            height: 240,
            skipTaskbar: true,
            webPreferences: { session: this.ses ?? undefined, preload: this.preload, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false, devTools: false, webviewTag: false },
        });
        win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
        win.webContents.on('will-navigate', (e) => e.preventDefault());
        const id = win.webContents.id;
        const started = Date.now();
        let last = Date.now();
        let ready = false;
        let hint = '';
        try {
            return await new Promise((resolve) => {
                const done = (r) => {
                    clearInterval(watch);
                    resolve(r);
                };
                const watch = setInterval(() => {
                    if (!ready && Date.now() - started > START_LIMIT_MS) {
                        done({ ok: false, error: `The video renderer did not start${hint ? ` (${hint})` : ''}. ${NOT_THE_SCRIPT}` });
                        return;
                    }
                    if (Date.now() - last > IDLE_LIMIT_MS)
                        done({ ok: false, error: 'Rendering stopped responding. draw() may contain an endless loop or be far too slow; simplify it and render again.' });
                    else if (Date.now() - started > TOTAL_LIMIT_MS)
                        done({ ok: false, error: 'Rendering took longer than 20 minutes and was stopped. Make the video shorter or simpler.' });
                }, 1000);
                win.webContents.on('preload-error', (_e, _p, err) => { hint ||= err.message.slice(0, 200); });
                win.webContents.on('console-message', (d) => { if (!ready && d.level === 'error')
                    hint ||= d.message.slice(0, 200); });
                win.webContents.on('render-process-gone', (_e, d) => done({ ok: false, error: `The renderer crashed (${d.reason}). The script may use too much memory.` }));
                this.jobs.set(id, {
                    ...job,
                    resolve: done,
                    begun: () => {
                        ready = true;
                        last = Date.now();
                    },
                    missing: (file) => {
                        if (!ready)
                            done({ ok: false, error: `The video renderer could not start because ${file} is missing. ${NOT_THE_SCRIPT}` });
                    },
                    touch: (p) => {
                        last = Date.now();
                        onProgress(Math.max(0, Math.min(1, p)));
                    },
                });
                void win.loadURL('lmxv://render/video.html').catch(() => done({ ok: false, error: `The video renderer could not start. ${NOT_THE_SCRIPT}` }));
            });
        }
        finally {
            this.jobs.delete(id);
            if (!win.isDestroyed())
                win.destroy();
        }
    }
}
exports.VideoMaker = VideoMaker;
