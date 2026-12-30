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
exports.framed = framed;
const electron_1 = require("electron");
const crypto = __importStar(require("crypto"));
const fs = __importStar(require("fs/promises"));
const path = __importStar(require("path"));
const CELL = 32;
const MOST = 1500;
const LEAST = 64;
const KEPT = 60;
function fit(w, h) {
    const area = w * h;
    let s = Math.min(1, Math.sqrt((MOST * CELL * CELL) / area));
    if (area * s * s < LEAST * CELL * CELL)
        s = Math.sqrt((LEAST * CELL * CELL) / area);
    const side = (v) => Math.max(1, Math.round((v * s) / CELL)) * CELL;
    let [a, b] = [side(w), side(h)];
    while (a * b > MOST * CELL * CELL * 1.04)
        if (a > b)
            a -= CELL;
        else
            b -= CELL;
    return [Math.max(CELL, a), Math.max(CELL, b)];
}
async function ready(url, dir) {
    const key = crypto.createHash('sha256').update(url).digest('hex').slice(0, 24);
    const old = (await fs.readdir(dir).catch(() => [])).find((f) => f.startsWith(key));
    const known = old && /-(\d+)x(\d+)\.rgb$/.exec(old);
    if (old && known) {
        const now = new Date();
        await fs.utimes(path.join(dir, old), now, now).catch(() => undefined);
        return { file: path.join(dir, old), w: Number(known[1]), h: Number(known[2]) };
    }
    const img = electron_1.nativeImage.createFromDataURL(url);
    if (img.isEmpty())
        return null;
    const size = img.getSize();
    const [w, h] = fit(size.width, size.height);
    const px = img.resize({ width: w, height: h, quality: 'best' }).toBitmap();
    if (px.length !== w * h * 4)
        return null;
    const out = Buffer.alloc(w * h * 3);
    for (let i = 0, o = 0; i < px.length; i += 4, o += 3) {
        const lift = 255 - px[i + 3];
        out[o] = Math.min(255, px[i + 2] + lift);
        out[o + 1] = Math.min(255, px[i + 1] + lift);
        out[o + 2] = Math.min(255, px[i] + lift);
    }
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, `${key}-${w}x${h}.rgb`);
    await fs.writeFile(file, out);
    return { file, w, h };
}
async function framed(msg, dir) {
    let any = false;
    for (const m of msg.messages ?? []) {
        if (!m.images?.length)
            continue;
        any = true;
        const done = await Promise.all(m.images.map((i) => (typeof i === 'string' ? ready(i, dir) : i)));
        m.images = done.filter((d) => !!d);
    }
    if (!any)
        return;
    const all = await Promise.all((await fs.readdir(dir)).filter((f) => f.endsWith('.rgb')).map(async (f) => ({ f: path.join(dir, f), at: (await fs.stat(path.join(dir, f))).mtimeMs })));
    for (const x of all.sort((a, b) => b.at - a.at).slice(KEPT))
        await fs.rm(x.f, { force: true });
}
