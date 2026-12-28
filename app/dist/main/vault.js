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
exports.Vault = void 0;
exports.validPin = validPin;
exports.scheduleWipe = scheduleWipe;
exports.wipeNow = wipeNow;
exports.runPendingWipe = runPendingWipe;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const MAX_FAILS = 3;
const MARKER = process.platform === 'linux' ? path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'localmaxxer-panic.json') : process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support', 'localmaxxer-panic.json') : path.join(os.tmpdir(), 'localmaxxer-panic.json');
const MAX_WIPES = 3;
function derive(pin, salt) {
    return crypto.scryptSync(pin, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 });
}
function checkOf(key) {
    return crypto.createHmac('sha256', key).update('localmaxxer-pin-check-v1').digest('hex');
}
function writeAtomic(file, data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, file);
}
function validPin(pin) {
    return typeof pin === 'string' && /^\d{4,8}$/.test(pin);
}
class Vault {
    dir;
    key = null;
    constructor(dir) {
        this.dir = dir;
    }
    get lockPath() {
        return path.join(this.dir(), 'lock.json');
    }
    get vaultPath() {
        return path.join(this.dir(), 'vault.bin');
    }
    readLock() {
        try {
            const l = JSON.parse(fs.readFileSync(this.lockPath, 'utf8'));
            return l && l.v === 1 && l.salt && l.check ? l : null;
        }
        catch {
            return null;
        }
    }
    state() {
        const l = this.readLock();
        return { enabled: !!l, unlocked: !!l && !!this.key, fails: l?.fails ?? 0, max: MAX_FAILS };
    }
    encrypt(data) {
        if (!this.key)
            throw new Error('locked');
        const iv = crypto.randomBytes(12);
        const c = crypto.createCipheriv('aes-256-gcm', this.key, iv);
        const ct = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
        return Buffer.concat([Buffer.from('LMXV1'), iv, c.getAuthTag(), ct]);
    }
    decrypt(buf, key) {
        if (buf.subarray(0, 5).toString() !== 'LMXV1')
            throw new Error('not a THP Gateway vault');
        const iv = buf.subarray(5, 17);
        const tag = buf.subarray(17, 33);
        const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
        d.setAuthTag(tag);
        return JSON.parse(Buffer.concat([d.update(buf.subarray(33)), d.final()]).toString('utf8'));
    }
    seal(buf) {
        if (!this.key)
            return Buffer.concat([Buffer.from('LMXP1'), buf]);
        const iv = crypto.randomBytes(12);
        const c = crypto.createCipheriv('aes-256-gcm', this.key, iv);
        const ct = Buffer.concat([c.update(buf), c.final()]);
        return Buffer.concat([Buffer.from('LMXF1'), iv, c.getAuthTag(), ct]);
    }
    open(buf) {
        const head = buf.subarray(0, 5).toString();
        if (head === 'LMXP1')
            return buf.subarray(5);
        if (head !== 'LMXF1' || !this.key)
            return null;
        try {
            const d = crypto.createDecipheriv('aes-256-gcm', this.key, buf.subarray(5, 17));
            d.setAuthTag(buf.subarray(17, 33));
            return Buffer.concat([d.update(buf.subarray(33)), d.final()]);
        }
        catch {
            return null;
        }
    }
    reseal(files, encrypt) {
        for (const f of files) {
            try {
                const plain = this.open(fs.readFileSync(f));
                if (!plain)
                    continue;
                const k = this.key;
                if (!encrypt)
                    this.key = null;
                writeAtomic(f, this.seal(plain));
                this.key = k;
            }
            catch {
            }
        }
    }
    enable(pin, data, files = []) {
        const salt = crypto.randomBytes(16);
        const key = derive(pin, salt);
        this.key = key;
        this.reseal(files, true);
        writeAtomic(this.vaultPath, this.encrypt(data));
        writeAtomic(this.lockPath, JSON.stringify({ v: 1, salt: salt.toString('base64'), check: checkOf(key), fails: 0 }));
    }
    unlock(pin) {
        const l = this.readLock();
        if (!l)
            return { ok: true, data: {} };
        const key = derive(pin, Buffer.from(l.salt, 'base64'));
        const good = crypto.timingSafeEqual(Buffer.from(checkOf(key), 'hex'), Buffer.from(l.check, 'hex'));
        if (!good) {
            l.fails += 1;
            writeAtomic(this.lockPath, JSON.stringify(l));
            return { ok: false, left: Math.max(0, MAX_FAILS - l.fails), wipe: l.fails >= MAX_FAILS };
        }
        let data = {};
        try {
            data = this.decrypt(fs.readFileSync(this.vaultPath), key);
        }
        catch (e) {
            if (e.code !== 'ENOENT')
                throw e;
        }
        this.key = key;
        if (l.fails)
            writeAtomic(this.lockPath, JSON.stringify({ ...l, fails: 0 }));
        return { ok: true, data };
    }
    save(data) {
        if (!this.key)
            return false;
        writeAtomic(this.vaultPath, this.encrypt(data));
        return true;
    }
    disable(pin, files = [], keep = () => true) {
        const r = this.unlock(pin);
        if (!r.ok)
            return r;
        if (!keep(r.data))
            return { ok: false, left: MAX_FAILS, wipe: false, unsaved: true };
        this.reseal(files, false);
        fs.rmSync(this.lockPath, { force: true });
        fs.rmSync(this.vaultPath, { force: true });
        this.key = null;
        return r;
    }
    lock() {
        this.key = null;
    }
}
exports.Vault = Vault;
function ownTree(t) {
    if (!path.isAbsolute(t))
        return false;
    const dir = path.resolve(t);
    const home = path.resolve(os.homedir());
    const holds = (p) => p === dir || p.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
    if (holds(home) || holds(path.resolve(os.tmpdir())) || holds(process.execPath))
        return false;
    if (process.env.LMX_PROFILE && path.resolve(process.env.LMX_PROFILE) === dir)
        return true;
    return dir.split(path.sep).some((x) => ['localmaxxer', 'thp gateway', 'thp-gateway'].includes(x.toLowerCase()));
}
function readWipe() {
    try {
        const m = JSON.parse(fs.readFileSync(MARKER, 'utf8'));
        if (m.v !== 2)
            return null;
        const list = (x) => (Array.isArray(x) ? x.filter((p) => typeof p === 'string' && path.isAbsolute(p)) : []);
        return { trees: list(m.trees), files: list(m.files), empty: list(m.empty), keep: list(m.keep), tries: Number(m.tries) || 0 };
    }
    catch {
        return null;
    }
}
function writeWipe(job, tries) {
    fs.mkdirSync(path.dirname(MARKER), { recursive: true });
    fs.writeFileSync(MARKER, JSON.stringify({ v: 2, ...job, tries }), { mode: 0o600 });
}
function erase(job) {
    const left = { trees: [], files: [], empty: [], keep: job.keep };
    for (const f of job.files) {
        try {
            fs.rmSync(f, { force: true });
        }
        catch {
            left.files.push(f);
        }
    }
    for (const d of job.empty) {
        try {
            fs.rmdirSync(d);
        }
        catch {
        }
    }
    if (left.files.length)
        left.empty = job.empty;
    for (const t of job.trees) {
        if (!ownTree(t))
            continue;
        try {
            const kept = (job.keep ?? []).filter((k) => path.dirname(k) === path.resolve(t) && fs.existsSync(k));
            const gone = kept.length ? fs.readdirSync(t).map((n) => path.join(t, n)).filter((p) => !kept.includes(p)) : [t];
            for (const g of gone)
                fs.rmSync(g, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
        }
        catch {
            left.trees.push(t);
        }
    }
    return left;
}
function scheduleWipe(job) {
    writeWipe(job, 0);
}
function wipeNow() {
    const job = readWipe();
    if (!job)
        return true;
    const left = erase(job);
    return !left.trees.length && !left.files.length;
}
function runPendingWipe() {
    const job = readWipe();
    try {
        if (job) {
            const left = erase(job);
            if ((left.trees.length || left.files.length) && job.tries + 1 < MAX_WIPES) {
                writeWipe(left, job.tries + 1);
                return;
            }
        }
        fs.rmSync(MARKER, { force: true });
    }
    catch {
    }
}
