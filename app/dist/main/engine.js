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
exports.EngineProcess = void 0;
const node_child_process_1 = require("node:child_process");
const node_events_1 = require("node:events");
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const MAX_FRAME = 16 * 1024 * 1024;
const read = (p) => {
    try {
        return fs.readFileSync(p, 'utf8').replace(/\0/g, '').trim();
    }
    catch {
        return null;
    }
};
const apparmorLabel = () => {
    const own = read('/proc/self/attr/apparmor/current');
    if (own !== null)
        return own;
    return read('/sys/module/apparmor/parameters/enabled') === 'Y' ? read('/proc/self/attr/current') ?? '' : '';
};
const onPath = (name) => {
    for (const dir of (process.env.PATH ?? '/usr/bin:/bin').split(':')) {
        const p = path.join(dir || '.', name);
        try {
            fs.accessSync(p, fs.constants.X_OK);
            return p;
        }
        catch {
        }
    }
    return null;
};
const userSystemd = () => {
    if (process.platform !== 'linux')
        return null;
    const label = apparmorLabel();
    if (!label || label === 'unconfined')
        return null;
    const runtime = process.env.XDG_RUNTIME_DIR;
    if (!runtime || !fs.existsSync(path.join(runtime, 'systemd', 'private')))
        return null;
    return onPath('systemd-run');
};
class EngineProcess extends node_events_1.EventEmitter {
    exe;
    env;
    child = null;
    buf = Buffer.alloc(0);
    restarts = 0;
    stopping = false;
    unit = null;
    heard = false;
    plain = false;
    constructor(exe, env = {}) {
        super();
        this.exe = exe;
        this.env = env;
    }
    get running() {
        return this.child !== null;
    }
    start() {
        if (!fs.existsSync(this.exe)) {
            this.emit('status', { running: false, error: `Engine not found at ${this.exe}. Build it with tools\\dev.ps1.` });
            return;
        }
        this.stopping = false;
        this.heard = false;
        const env = { ...process.env, ...this.env };
        const args = ['serve', '--parent-pid', String(process.pid)];
        const runner = this.plain ? null : userSystemd();
        let child;
        if (runner) {
            const unit = `localmaxxer-engine-${process.pid}-${Date.now()}`;
            const pass = Object.entries(env)
                .filter((e) => typeof e[1] === 'string' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(e[0]) && !/[\n\0]/.test(e[1]))
                .map(([k, v]) => `--setenv=${k}=${v}`);
            child = (0, node_child_process_1.spawn)(runner, ['--user', '--pipe', '--quiet', '--collect', '--property=KillMode=process', `--unit=${unit}`, `--working-directory=${process.cwd()}`, ...pass, this.exe, ...args], { stdio: ['pipe', 'pipe', 'pipe'], env });
            this.unit = unit;
        }
        else {
            child = (0, node_child_process_1.spawn)(this.exe, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env });
            this.unit = null;
        }
        this.child = child;
        this.buf = Buffer.alloc(0);
        child.stdout.on('data', (d) => this.onData(d));
        child.stderr.on('data', (d) => this.emit('log', d.toString('utf8').trimEnd()));
        child.on('error', (err) => this.emit('status', { running: false, error: String(err) }));
        child.on('exit', (code) => {
            this.child = null;
            if (this.unit && !this.heard && !this.stopping) {
                this.plain = true;
                this.emit('log', 'could not start the engine through systemd; starting it directly');
            }
            this.emit('status', { running: false, error: this.stopping ? null : `Engine exited (code ${code})` });
            if (!this.stopping && this.restarts < 5) {
                this.restarts += 1;
                setTimeout(() => this.start(), 400 * this.restarts);
            }
        });
        this.emit('status', { running: true, error: null });
    }
    onData(chunk) {
        this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
        while (this.buf.length >= 4) {
            const n = this.buf.readUInt32LE(0);
            if (n > MAX_FRAME) {
                this.emit('log', 'engine sent an oversized frame; restarting it');
                this.halt();
                return;
            }
            if (this.buf.length < 4 + n)
                break;
            this.heard = true;
            const body = this.buf.subarray(4, 4 + n).toString('utf8');
            this.buf = this.buf.subarray(4 + n);
            try {
                this.emit('message', JSON.parse(body));
            }
            catch {
                this.emit('log', 'engine sent invalid JSON');
            }
        }
    }
    send(msg) {
        if (!this.child)
            return false;
        const body = Buffer.from(JSON.stringify(msg), 'utf8');
        if (body.length > MAX_FRAME)
            return false;
        const head = Buffer.alloc(4);
        head.writeUInt32LE(body.length, 0);
        this.child.stdin.write(Buffer.concat([head, body]));
        return true;
    }
    stop() {
        this.stopping = true;
        const child = this.child;
        if (!child)
            return;
        this.send({ type: 'shutdown' });
        child.stdin.end();
        setTimeout(() => {
            if (child.exitCode === null)
                this.halt(child);
        }, 800);
    }
    killNow() {
        this.stopping = true;
        if (this.child && this.child.exitCode === null)
            this.halt();
    }
    halt(child = this.child) {
        if (this.unit) {
            const systemctl = onPath('systemctl');
            if (systemctl)
                (0, node_child_process_1.spawn)(systemctl, ['--user', 'kill', '--kill-whom=main', this.unit], { stdio: 'ignore' }).on('error', () => { });
        }
        child?.kill();
    }
}
exports.EngineProcess = EngineProcess;
