"use strict";
// Z-Image-Turbo backend: runs stable-diffusion.cpp (bundled in resources/sd)
// as a second image engine next to lmx-engine's Qwen-Image support.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const FILES = {
    "z-dit": { dir: "z-dit", file: "z-image-turbo-Q4_K_M.gguf" },
    "z-dit-q8": { dir: "z-dit-q8", file: "z-image-turbo-Q8_0.gguf" },
};
const TE = { dir: "z-te", file: "Qwen3-4B-Instruct-2507-Q4_K_M.gguf" };
const VAE = { dir: "z-vae", file: "ae.safetensors" };
const STEPS = 8;
class SdImage {
    constructor(sdDir, modelsDir) {
        this.sdDir = sdDir;
        this.modelsDir = modelsDir;
        this.cur = null;
    }
    get binary() {
        const exe = path.join(this.sdDir, process.platform === "win32" ? "sd-cli.exe" : "sd-cli");
        return fs.existsSync(exe) ? exe : null;
    }
    get busy() {
        return !!this.cur;
    }
    files(variant) {
        if (!FILES[variant])
            return null;
        const base = path.join(this.modelsDir(), "z-image-turbo");
        const pick = (spec) => path.join(base, spec.dir, spec.file);
        const dit = pick(FILES[variant]);
        const te = pick(TE);
        const vae = pick(VAE);
        return fs.existsSync(dit) && fs.existsSync(te) && fs.existsSync(vae) ? { dit, te, vae } : null;
    }
    start(job, h) {
        if (this.cur) {
            h.onError("An image is already being made. Wait for it or stop it.");
            return false;
        }
        const bin = this.binary;
        if (!bin) {
            h.onError("Z-Image needs the image engine that ships with THP Gateway. Reinstall THP Gateway to get it back.");
            return false;
        }
        const f = this.files(job.variant);
        if (!f) {
            h.onError("The image model is not downloaded yet.");
            return false;
        }
        const out = job.out;
        if (!out) {
            h.onError("image needs an output path");
            return false;
        }
        try {
            fs.mkdirSync(path.dirname(out), { recursive: true });
        }
        catch {
        }
        const args = [
            "-M", "img_gen",
            "--diffusion-model", f.dit,
            "--llm", f.te,
            "--vae", f.vae,
            "-p", String(job.prompt ?? ""),
            "-W", String(Math.max(64, job.width | 0)),
            "-H", String(Math.max(64, job.height | 0)),
            "--steps", String(STEPS),
            "--cfg-scale", "1.0",
            "--sampling-method", "euler",
            "-s", String(job.seed ?? 0),
            "--offload-to-cpu",
            "-o", out,
        ];
        const env = { ...process.env };
        const libPath = this.sdDir;
        env.LD_LIBRARY_PATH = env.LD_LIBRARY_PATH ? `${libPath}:${env.LD_LIBRARY_PATH}` : libPath;
        const started = Date.now();
        const child = spawn(bin, args, { cwd: this.sdDir, env, stdio: ["ignore", "pipe", "pipe"] });
        const cur = { id: job.id, child, cancelled: false, done: false, killTimer: null };
        this.cur = cur;
        let phase = "text";
        let steps = 0;
        let buf = "";
        let tail = [];
        const progress = (stage, value) => {
            if (!cur.done && !cur.cancelled)
                h.onProgress(stage, Math.max(0, Math.min(1, value)));
        };
        const finish = (err, extra) => {
            if (cur.done)
                return;
            cur.done = true;
            if (cur.killTimer)
                clearTimeout(cur.killTimer);
            if (this.cur === cur)
                this.cur = null;
            if (cur.cancelled) {
                try {
                    fs.rmSync(out, { force: true });
                }
                catch {
                }
                h.onDone({ type: "image_done", id: job.id, cancelled: true });
            }
            else if (err) {
                h.onError(err);
            }
            else if (!fs.existsSync(out)) {
                h.onError(tail.filter(Boolean).slice(-3).join(" ") || "The image could not be made.");
            }
            else {
                h.onDone({ type: "image_done", id: job.id, path: out, width: job.width, height: job.height, seed: job.seed, ms: Date.now() - started, ...extra });
            }
        };
        const feed = (raw) => {
            buf += raw;
            const parts = buf.split(/\r|\n/);
            buf = parts.pop() ?? "";
            for (const line of parts)
                onLine(line);
        };
        const onLine = (line) => {
            const t = line.trim();
            if (!t)
                return;
            tail.push(t);
            if (tail.length > 40)
                tail.shift();
            if (/loading .*tensors|model_loader/i.test(t))
                phase = "load";
            if (/loading [\d,]+\/[\d,]+ tensors/.test(t))
                phase = "load";
            let m = /\|\s*([\d,]+)\/([\d,]+)\s*-/.exec(t);
            if (m) {
                const a = Number(m[1].replace(/,/g, ""));
                const b = Number(m[2].replace(/,/g, "")) || 1;
                if (phase === "load" && b > STEPS)
                    progress("load", a / b);
                else if (b === STEPS || phase === "denoise")
                    progress("denoise", a / b);
            }
            if (/encode_prompt completed/i.test(t)) {
                progress("text", 1);
                phase = "load";
            }
            if (/loading tensors completed|model_loader.*completed/i.test(t)) {
                if (phase === "load")
                    progress("load", 1);
            }
            m = /sampling started:.*steps=(\d+)/i.exec(t);
            if (m) {
                steps = Number(m[1]) || STEPS;
                phase = "denoise";
                progress("load", 1);
                progress("denoise", 0);
            }
            if (/sample completed/i.test(t)) {
                progress("denoise", 1);
                phase = "decode";
            }
            if (/vae_decode completed|save result image/i.test(t))
                progress("decode", 1);
            if (/^error|failed to|out of memory|unable to/i.test(t))
                tail.push(t);
        };
        child.stderr.on("data", (d) => feed(d.toString("utf8")));
        child.stdout.on("data", (d) => feed(d.toString("utf8")));
        child.on("error", (err) => finish(String(err && err.message ? err.message : err)));
        child.on("close", () => {
            if (cur.cancelled)
                return finish(null);
            if (fs.existsSync(out))
                return finish(null);
            const last = tail.filter((l) => /error|failed|not found|invalid|unsupported/i.test(l)).slice(-2);
            finish(last.join(" ") || "The image could not be made.");
        });
        progress("text", 0.05);
        return true;
    }
    cancel(id) {
        const cur = this.cur;
        if (!cur)
            return false;
        if (id && cur.id !== id)
            return false;
        cur.cancelled = true;
        try {
            cur.child.kill("SIGTERM");
        }
        catch {
        }
        cur.killTimer = setTimeout(() => {
            try {
                cur.child.kill("SIGKILL");
            }
            catch {
            }
        }, 2000);
        return true;
    }
    cancelAll() {
        this.cancel(null);
    }
}
module.exports = { SdImage };
