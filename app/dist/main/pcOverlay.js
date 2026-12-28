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
exports.PcOverlay = void 0;
const electron_1 = require("electron");
const crypto = __importStar(require("node:crypto"));
const path = __importStar(require("node:path"));
const FORWARD = process.platform !== 'linux';
const WIDE_W = 520;
const VOICE_W = FORWARD ? WIDE_W : 240;
const TEXT_W = FORWARD ? WIDE_W : 280;
const ORB_H = 88;
const CAP_W = 760;
const CAP_H = 140;
const MEMORY_CHARS = 2400;
const PRIME_WAIT = 60_000;
const NOISE = /^(?:\[.*\]|\(.*\)|[\s.!?…]*|(?:thank you|thanks for watching|you|bye|uh+|um+|hm+|mm+)[\s.!?]*)$/i;
const VOICE_NOTE = 'THP Pilot (Voice): the user speaks to you and sees your reply as a small caption on their screen. Do the task on the computer. When done, reply with at most 8 plain words, like: Done, Paint has a red circle. No markdown, lists or emoji. Any question to the user must be under 10 words.';
const webPrefs = (preload) => ({
    ...(preload ? { preload: path.join(__dirname, 'pcOverlayPreload.js') } : {}),
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    devTools: false,
    spellcheck: false,
    autoplayPolicy: 'no-user-gesture-required',
    backgroundThrottling: false,
});
function plain(s) {
    return s
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[*_`#>]+/g, '')
        .replace(/\[(.*?)\]\(.*?\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
}
function short(s, words) {
    const t = plain(s);
    const first = t.split(/(?<=[.!?])\s+/)[0] ?? t;
    const w = first.split(' ').filter(Boolean);
    if (w.length <= words)
        return first;
    return `${w.slice(0, words).join(' ').replace(/[,;:–-]+$/, '')}…`;
}
function squash(acts) {
    const out = [];
    for (const a of acts) {
        const last = out[out.length - 1];
        if (last && last.a === a)
            last.n++;
        else
            out.push({ a, n: 1 });
    }
    return out.map((x) => (x.n > 1 ? `${x.a} ×${x.n}` : x.a));
}
class PcOverlay {
    origin;
    send;
    request;
    notify;
    id = null;
    voiceRun = false;
    voiceIds = new Set();
    orb = null;
    orbFor = 'voice';
    caption = null;
    glows = [];
    host = null;
    closer = null;
    voice = null;
    orbPos = null;
    wide = false;
    narrowTimer = null;
    notes = [];
    acts = [];
    lastWindow = '';
    reply = '';
    lastReply = '';
    heardText = '';
    state = { phase: 'start' };
    voiceShown = '';
    model = { id: null, context: null, variant: null };
    loading = null;
    lastLoadMs = 100_000;
    primes = 0;
    session = '';
    readying = null;
    part = null;
    constructor(origin, send, request, notify) {
        this.origin = origin;
        this.send = send;
        this.request = request;
        this.notify = notify;
        electron_1.ipcMain.on('pcx:stop', (e) => {
            if (this.fromUs(e.sender) && this.id)
                this.send({ type: 'cancel', id: this.id });
        });
        electron_1.ipcMain.on('pcx:speech', (e) => {
            if (this.fromUs(e.sender) && this.state.phase === 'listen')
                this.prime();
        });
        electron_1.ipcMain.on('pcx:early', (e, pcm, n) => {
            if (this.fromUs(e.sender) && typeof pcm === 'string' && pcm.length < 8_000_000 && typeof n === 'number')
                this.readEarly(pcm, n);
        });
        electron_1.ipcMain.on('pcx:commit', (e, n) => {
            if (this.fromUs(e.sender) && typeof n === 'number')
                void this.heard(n);
        });
        electron_1.ipcMain.on('pcx:new', (e) => {
            if (this.fromUs(e.sender))
                this.newInstruction();
        });
        electron_1.ipcMain.on('pcx:end', (e) => {
            if (this.fromUs(e.sender))
                this.endVoice(true);
        });
        electron_1.ipcMain.on('pcx:drag', (e, dx, dy) => {
            if (this.fromUs(e.sender) && typeof dx === 'number' && typeof dy === 'number' && Number.isFinite(dx) && Number.isFinite(dy))
                this.drag(dx, dy);
        });
        electron_1.ipcMain.on('pcx:hit', (e, on) => {
            if (FORWARD && this.fromUs(e.sender) && this.orb && !this.orb.isDestroyed() && e.sender.id === this.orb.webContents.id) {
                if (on === true)
                    this.orb.setIgnoreMouseEvents(false);
                else
                    this.orb.setIgnoreMouseEvents(true, { forward: true });
            }
            else if (!FORWARD && this.fromUs(e.sender) && this.orb && !this.orb.isDestroyed() && e.sender.id === this.orb.webContents.id) {
                if (this.narrowTimer)
                    clearTimeout(this.narrowTimer);
                this.narrowTimer = null;
                if (on === true) {
                    if (!this.wide) {
                        this.wide = true;
                        this.place();
                    }
                }
                else {
                    this.narrowTimer = setTimeout(() => {
                        this.narrowTimer = null;
                        if (!this.wide)
                            return;
                        this.wide = false;
                        this.place();
                    }, 150);
                }
            }
        });
        electron_1.ipcMain.handle('pcx:state', (e) => (this.fromUs(e.sender) ? this.state : null));
    }
    setHost(w) {
        this.host = w;
    }
    running() {
        return this.id;
    }
    owns(id) {
        return typeof id === 'string' && (id === this.id || this.voiceIds.has(id));
    }
    hides(id) {
        return typeof id === 'string' && this.voiceIds.has(id);
    }
    fromUs(wc) {
        return [this.orb, this.caption].some((w) => !!w && !w.isDestroyed() && w.webContents.id === wc.id);
    }
    overlayWindow(o) {
        const win = new electron_1.BrowserWindow({
            width: o.w,
            height: o.h,
            frame: false,
            transparent: true,
            backgroundColor: '#00000000',
            resizable: false,
            maximizable: false,
            minimizable: false,
            fullscreenable: false,
            focusable: o.focusable,
            skipTaskbar: true,
            hasShadow: false,
            thickFrame: false,
            alwaysOnTop: true,
            type: process.platform === 'darwin' ? 'panel' : 'toolbar',
            ...(process.platform === 'darwin' ? { enableLargerThanScreen: true } : {}),
            show: false,
            title: o.title ?? 'THP Pilot',
            webPreferences: webPrefs(o.preload),
        });
        win.setAlwaysOnTop(true, 'screen-saver');
        if (process.platform === 'darwin')
            win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        if (o.clickThrough)
            win.setIgnoreMouseEvents(true);
        win.on('page-title-updated', (e) => e.preventDefault());
        win.once('ready-to-show', () => win.showInactive());
        void win.loadURL(`${this.origin}/${o.url}`);
        return win;
    }
    start(id) {
        if (this.voice)
            return;
        if (this.closer)
            clearTimeout(this.closer);
        this.closer = null;
        this.id = id;
        this.voiceRun = false;
        this.state = { phase: 'start' };
        this.hideHost();
        this.openGlows();
        this.openOrb('text');
        this.push();
    }
    answered(id) {
        if (!this.id || id !== this.id || this.voiceRun || this.state.phase !== 'question')
            return;
        this.hideHost();
        this.update({ phase: 'act', call: undefined });
    }
    startVoice(cfg) {
        if (this.id && !this.voiceRun)
            return false;
        if (this.closer)
            clearTimeout(this.closer);
        this.closer = null;
        if (!this.voice) {
            this.notes = [];
            this.session = crypto.randomBytes(6).toString('hex');
            this.lastWindow = '';
        }
        this.voice = cfg;
        this.voiceUi(true, false);
        this.hideHost();
        this.openOrb('voice');
        this.openCaption();
        if (this.loading || this.readying) {
            this.push();
            return true;
        }
        if (this.needsLoad(cfg)) {
            this.beginLoad(cfg);
            return true;
        }
        if (this.id) {
            this.voiceUi(true, true);
            this.push();
            return true;
        }
        this.state = { phase: 'load', mic: cfg.mic, progress: 0.9 };
        this.push();
        this.getReady();
        return true;
    }
    getReady() {
        this.say('Getting ready…', 'status');
        const id = this.prime();
        if (!id) {
            this.ready();
            return;
        }
        this.readying = { id, timer: setTimeout(() => this.ready(), PRIME_WAIT) };
    }
    ready() {
        if (this.readying)
            clearTimeout(this.readying.timer);
        this.readying = null;
        if (!this.voice)
            return;
        this.voiceUi(true, true);
        if (this.state.phase !== 'load')
            return;
        this.update({ phase: 'listen', progress: 1, listenAt: Date.now() });
        this.say('Ready. Tell me what to do.', 'note');
    }
    prime() {
        if (!this.voice || this.id || this.loading)
            return null;
        const id = `pcv-p${++this.primes}`;
        const ok = this.send({ type: 'pc_prime', id, session: this.session, effort: 'off', messages: [{ role: 'system', content: VOICE_NOTE + this.memory() }] });
        return ok === false ? null : id;
    }
    needsLoad(cfg) {
        const m = this.model;
        return m.id !== cfg.gen.model || (!!cfg.gen.variant && m.variant !== cfg.gen.variant);
    }
    beginLoad(cfg) {
        const t0 = Date.now();
        const tick = () => {
            if (!this.loading)
                return;
            const p = Math.max(this.loading.floor, Math.min(0.95, ((Date.now() - t0) / this.lastLoadMs) * 0.95));
            this.update({ phase: 'load', progress: p });
            this.say(`Loading Qwen 4 · ${Math.round(p * 100)}%`, 'status');
        };
        this.loading = { t0, floor: 0.02, timer: setInterval(tick, 700) };
        this.state = { phase: 'load', mic: cfg.mic, progress: 0.02 };
        this.push();
        this.say('Loading Qwen 4 · 2%', 'status');
        this.notify({ type: 'load_start' });
        const ok = this.send({ type: 'load', id: 'pcv-load', model: cfg.gen.model, context: cfg.gen.context, variant: cfg.gen.variant, turbo: cfg.gen.turbo });
        if (ok === false)
            this.loadFailed('The engine is not running.');
    }
    finishLoad() {
        if (!this.loading)
            return;
        clearInterval(this.loading.timer);
        this.lastLoadMs = Math.max(20_000, Date.now() - this.loading.t0);
        this.loading = null;
        if (!this.voice)
            return;
        this.update({ phase: 'load', progress: 0.96 });
        this.getReady();
    }
    loadFailed(msg) {
        if (!this.loading)
            return;
        clearInterval(this.loading.timer);
        this.loading = null;
        this.update({ phase: 'error', progress: 0 });
        this.say(msg.length > 90 ? 'Qwen 4 could not load. Try again.' : msg, 'status');
    }
    engineMessage(m) {
        if (m.type === 'pc_primed') {
            if (this.readying && m.id === this.readying.id)
                this.ready();
        }
        else if (m.type === 'model_state') {
            this.model = { id: m.loaded ? String(m.model ?? '') : null, context: typeof m.context === 'number' ? m.context : null, variant: typeof m.variant === 'string' ? m.variant : null };
            if (this.loading && this.voice) {
                if (!this.needsLoad(this.voice))
                    this.finishLoad();
                else if (m.id === 'pcv-load')
                    this.loadFailed('Qwen 4 could not load. Try again.');
            }
        }
        else if (m.type === 'error' && m.id === 'pcv-load') {
            this.loadFailed(String(m.message ?? 'Qwen 4 could not load.'));
        }
    }
    engineLog(line) {
        if (!this.loading)
            return;
        const f = /turbo drafter loaded/i.test(line) ? 0.85 : /^GPU:|GPU: /.test(line) ? 0.6 : /loading .*\.gguf/i.test(line) ? 0.12 : 0;
        if (f > this.loading.floor)
            this.loading.floor = f;
    }
    voiceUi(on, ready) {
        const now = on ? (ready ? 'ready' : 'load') : '';
        if (this.voiceShown === now)
            return;
        this.voiceShown = now;
        this.notify({ type: 'pc_voice', on, ready });
    }
    hideHost() {
        if (this.host && !this.host.isDestroyed() && !this.host.isMinimized())
            this.host.minimize();
    }
    showHost() {
        if (!this.host || this.host.isDestroyed())
            return;
        if (this.host.isMinimized())
            this.host.restore();
        this.host.show();
        this.host.focus();
    }
    openGlows() {
        this.closeGlows();
        for (const d of electron_1.screen.getAllDisplays()) {
            const g = this.overlayWindow({ w: d.bounds.width, h: d.bounds.height, focusable: false, clickThrough: true, url: 'pc-overlay.html?glow=1', preload: false });
            g.setBounds(d.bounds);
            this.glows.push(g);
        }
        if (this.orb && !this.orb.isDestroyed())
            this.orb.moveTop();
        if (this.caption && !this.caption.isDestroyed())
            this.caption.moveTop();
    }
    closeGlows() {
        for (const g of this.glows)
            if (!g.isDestroyed())
                g.destroy();
        this.glows = [];
    }
    openOrb(kind) {
        if (this.orb && !this.orb.isDestroyed()) {
            if (this.orbFor === kind)
                return;
            this.orb.destroy();
        }
        this.orbFor = kind;
        this.wide = false;
        const o = this.overlayWindow({ w: this.orbWidth(), h: ORB_H, focusable: true, clickThrough: false, url: `pc-overlay.html?orb=${kind}`, preload: true, title: kind === 'voice' ? 'THP Pilot (Voice)' : 'THP Pilot (Text)' });
        if (FORWARD)
            o.setIgnoreMouseEvents(true, { forward: true });
        o.on('closed', () => {
            if (this.orb === o)
                this.orb = null;
        });
        this.orb = o;
        this.place();
    }
    openCaption() {
        if (this.caption && !this.caption.isDestroyed())
            return;
        const c = this.overlayWindow({ w: CAP_W, h: CAP_H, focusable: false, clickThrough: true, url: 'pc-overlay.html?caption=1', preload: true });
        c.on('closed', () => {
            if (this.caption === c)
                this.caption = null;
        });
        this.caption = c;
        this.place();
    }
    orbWidth() {
        if (this.wide)
            return WIDE_W;
        return this.orbFor === 'voice' ? VOICE_W : TEXT_W;
    }
    orbBounds() {
        if (!this.orbPos) {
            const wa = electron_1.screen.getPrimaryDisplay().workArea;
            this.orbPos = { x: Math.round(wa.x + wa.width / 2), y: wa.y + 8 };
        }
        const width = this.orbWidth();
        return { x: this.orbPos.x - width / 2, y: this.orbPos.y, width, height: ORB_H };
    }
    captionUp() {
        const b = this.orbBounds();
        const wa = electron_1.screen.getDisplayNearestPoint({ x: b.x + b.width / 2, y: b.y + ORB_H / 2 }).workArea;
        return b.y + ORB_H + CAP_H > wa.y + wa.height;
    }
    place() {
        const b = this.orbBounds();
        if (this.orb && !this.orb.isDestroyed())
            this.orb.setBounds(b);
        if (this.caption && !this.caption.isDestroyed()) {
            const wa = electron_1.screen.getDisplayNearestPoint({ x: b.x + b.width / 2, y: b.y + ORB_H / 2 }).workArea;
            const x = Math.max(wa.x, Math.min(wa.x + wa.width - CAP_W, Math.round(b.x + b.width / 2 - CAP_W / 2)));
            const y = this.captionUp() ? b.y - CAP_H + 10 : b.y + ORB_H - 10;
            this.caption.setBounds({ x, y, width: CAP_W, height: CAP_H });
        }
    }
    drag(dx, dy) {
        const b = this.orbBounds();
        const all = electron_1.screen.getAllDisplays().map((d) => d.bounds);
        const mid = b.x + b.width / 2;
        const minX = Math.min(...all.map((r) => r.x));
        const maxX = Math.max(...all.map((r) => r.x + r.width));
        const minY = Math.min(...all.map((r) => r.y));
        const maxY = Math.max(...all.map((r) => r.y + r.height)) - ORB_H / 2;
        this.orbPos = { x: Math.round(Math.max(minX, Math.min(maxX, mid + dx))), y: Math.round(Math.max(minY, Math.min(maxY, b.y + dy))) };
        this.place();
    }
    update(p) {
        this.state = { ...this.state, ...p };
        this.push();
    }
    push() {
        this.place();
        if (this.orb && !this.orb.isDestroyed())
            this.orb.webContents.send('pcx:state', this.state);
    }
    say(text, kind = 'ai') {
        const t = kind === 'ai' ? short(text, 10) : kind === 'ask' ? short(text, 14) : plain(text).slice(0, 120);
        if (t && this.caption && !this.caption.isDestroyed())
            this.caption.webContents.send('pcx:caption', { text: t, kind, up: this.captionUp() });
    }
    memory() {
        if (!this.notes.length)
            return '';
        return `\n\nEarlier in this voice session (oldest first). Use it to continue, fix or undo earlier work when the user refers to it:\n${this.notes.join('\n')}`;
    }
    remember(status) {
        if (!this.heardText)
            return;
        const steps = squash(this.acts).slice(-14).join(', ');
        const what = steps ? `${status}. Steps: ${steps}` : status === 'done' ? 'answered, nothing was changed on the computer' : status;
        this.notes.push(`- User: "${this.heardText.slice(0, 200)}" → ${what}${this.lastWindow ? `. Active window after: "${this.lastWindow.slice(0, 80)}"` : ''}`);
        while (this.notes.length > 1 && (this.notes.length > 8 || this.notes.join('\n').length > MEMORY_CHARS))
            this.notes.shift();
    }
    async transcribe(pcm) {
        const v = this.voice;
        if (!v)
            return '';
        try {
            const r = await this.request({ type: 'transcribe', id: `pcv-t-${crypto.randomBytes(4).toString('hex')}`, variant: v.whisper, pcm, lang: v.lang }, ['transcript'], 90_000);
            return r.type === 'transcript' ? String(r.text ?? '').trim() : '';
        }
        catch {
            return '';
        }
    }
    readEarly(pcm, n) {
        const before = this.part?.text ?? Promise.resolve('');
        this.part = { n, text: before.then(() => (this.part?.n === n ? this.transcribe(pcm) : '')) };
    }
    async heard(n) {
        if (!this.voice || this.part?.n !== n)
            return;
        const answering = this.state.phase === 'question' && !!this.state.call;
        if (this.id && !answering)
            return;
        const call = this.state.call;
        const runId = this.id;
        this.update({ phase: 'hear' });
        const text = await this.part.text;
        if (!this.voice || this.id !== runId || this.state.phase !== 'hear')
            return;
        if (NOISE.test(text)) {
            this.update({ phase: answering ? 'question' : 'listen', listenAt: Date.now() });
            if (!text)
                this.say('Didn’t catch that. Try again.', 'note');
            return;
        }
        if (answering && this.id && call) {
            this.send({ type: 'tool_answer', id: this.id, call, text });
            this.acts.push(`you asked and the user answered "${text.slice(0, 60)}"`);
            this.say(`“${text}”`, 'note');
            this.update({ phase: 'act', call: undefined });
            return;
        }
        this.runVoice(text);
    }
    runVoice(text) {
        const v = this.voice;
        if (!v)
            return;
        const id = `pcv-${crypto.randomBytes(6).toString('hex')}`;
        this.id = id;
        this.voiceRun = true;
        this.voiceIds.add(id);
        this.reply = '';
        this.lastReply = '';
        this.acts = [];
        this.heardText = text;
        this.update({ phase: 'think' });
        this.say(`“${text}”`, 'note');
        this.openGlows();
        const messages = [{ role: 'system', content: VOICE_NOTE + this.memory() }, { role: 'user', content: text }];
        const ok = this.send({
            type: 'generate',
            id,
            messages,
            effort: 'off',
            model: v.gen.model,
            variant: v.gen.variant,
            context: v.gen.context,
            turbo: v.gen.turbo,
            think_limit: v.gen.think_limit,
            agent: { pc: true, bypass: true, session: this.session },
        });
        if (ok === false) {
            this.voiceIds.delete(id);
            this.id = null;
            this.voiceRun = false;
            this.closeGlows();
            this.update({ phase: 'listen', listenAt: Date.now() });
            this.say('The engine is not running.', 'note');
        }
    }
    newInstruction() {
        if (!this.voice || this.loading || this.readying)
            return;
        if (this.id && this.voiceRun) {
            this.send({ type: 'cancel', id: this.id });
            this.remember('interrupted by the user for a new instruction');
            this.id = null;
            this.voiceRun = false;
            this.heardText = '';
            this.closeGlows();
        }
        this.update({ phase: 'listen', call: undefined, listenAt: Date.now() });
        this.say('Listening. What next?', 'note');
        this.prime();
    }
    endVoice(offload) {
        if (this.id && this.voiceRun)
            this.send({ type: 'cancel', id: this.id });
        const wasVoice = !!this.voice;
        this.voice = null;
        this.notes = [];
        this.close();
        if (offload && wasVoice)
            setTimeout(() => this.send({ type: 'unload' }), 400);
    }
    onEngine(m) {
        if (typeof m.id === 'string' && m.id !== this.id) {
            if ((m.type === 'done' || m.type === 'error') && this.voiceIds.has(m.id))
                this.voiceIds.delete(m.id);
            return;
        }
        if (!this.id)
            return;
        const t = m.type;
        const ask = this.state.phase === 'question' || this.state.phase === 'hear';
        if (t === 'tokens') {
            if (!m.think && typeof m.text === 'string')
                this.reply += m.text;
            if (this.state.phase !== 'think' && !ask)
                this.update({ phase: 'think' });
        }
        else if (t === 'tool_prep' && m.state === 'start') {
            if (!ask)
                this.update({ phase: 'think' });
        }
        else if (t === 'turn_end') {
            if (this.voiceRun && this.reply.trim() && !m.retry) {
                this.lastReply = this.reply.trim();
                this.say(this.lastReply);
            }
            this.reply = '';
        }
        else if (t === 'tool_call') {
            this.update({ phase: 'act' });
        }
        else if (t === 'tool_question') {
            this.update({ phase: 'question', call: String(m.call ?? ''), listenAt: Date.now() });
            if (this.voiceRun)
                this.say(String(m.question ?? ''), 'ask');
            else
                this.showHost();
        }
        else if (t === 'tool_result') {
            const detail = String(m.detail ?? '').split('\n')[0];
            const title = String(m.title ?? '');
            const win = /Active window: "([^"]*)"/.exec(String(m.model ?? ''));
            if (win)
                this.lastWindow = win[1];
            if (m.ok && title && !/^Looked at|^Waited/.test(title))
                this.acts.push(title.replace(/[“”]/g, '"').slice(0, 70));
            if (!m.ok)
                this.acts.push(`failed: ${detail.slice(0, 60)}`);
            this.update({ phase: 'act', call: undefined });
        }
        else if (t === 'done') {
            if (this.voiceRun)
                this.voiceDone(!!m.cancelled, '');
            else
                this.finish(m.cancelled ? 'stopped' : 'done');
        }
        else if (t === 'error') {
            if (this.voiceRun)
                this.voiceDone(false, String(m.message ?? 'Something went wrong.'));
            else
                this.finish('error');
        }
    }
    voiceDone(cancelled, error) {
        this.closeGlows();
        if (this.id)
            this.voiceIds.delete(this.id);
        this.remember(cancelled ? 'stopped by the user' : error ? `failed (${error.slice(0, 80)})` : 'done');
        if (cancelled)
            this.say('Stopped.', 'note');
        else if (error)
            this.say(error.length > 80 ? 'Something went wrong. Try again.' : error, 'note');
        else if (!this.lastReply)
            this.say('Done.');
        this.id = null;
        this.voiceRun = false;
        this.reply = '';
        this.heardText = '';
        if (this.voice) {
            this.update({ phase: 'listen', call: undefined, listenAt: Date.now() });
            this.prime();
        }
    }
    finish(phase) {
        this.update({ phase, call: undefined });
        this.id = null;
        this.closeGlows();
        if (this.closer)
            clearTimeout(this.closer);
        this.closer = setTimeout(() => this.close(), 600);
    }
    close() {
        if (this.loading) {
            clearInterval(this.loading.timer);
            this.loading = null;
        }
        if (this.readying)
            clearTimeout(this.readying.timer);
        this.readying = null;
        this.part = null;
        this.closer = null;
        this.id = null;
        this.voiceRun = false;
        this.voice = null;
        this.voiceUi(false, false);
        this.closeGlows();
        for (const w of [this.orb, this.caption])
            if (w && !w.isDestroyed())
                w.destroy();
        this.orb = null;
        this.caption = null;
        this.showHost();
    }
}
exports.PcOverlay = PcOverlay;
