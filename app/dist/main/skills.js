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
exports.Skills = void 0;
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const MAX_BYTES = 256 * 1024;
const MAX_EXTRA_BYTES = 8 * 1024 * 1024;
const MAX_EXTRA_FILES = 200;
const EXTRA_DIRS = ['scripts', 'references', 'assets'];
const TYPES = new Set(['.md', '.markdown', '.mdx', '.txt']);
const unquote = (v) => {
    const t = v.trim();
    const q = t[0];
    return (q === '"' || q === "'") && t.endsWith(q) && t.length > 1 ? t.slice(1, -1).replace(/\\"/g, '"') : t;
};
function split(text) {
    const m = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
    if (!m)
        return { head: {}, body: text.replace(/^\uFEFF/, '') };
    const head = {};
    const lines = m[1].split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(lines[i]);
        if (!kv)
            continue;
        const more = [];
        while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1]))
            more.push(lines[++i].trim());
        head[kv[1].toLowerCase()] = /^[>|][+-]?$/.test(kv[2].trim()) ? more.join(' ') : unquote([kv[2], ...more].join(' '));
    }
    return { head, body: text.slice(m[0].length) };
}
function describe(file, text) {
    const { head, body } = split(text);
    const base = path.basename(file, path.extname(file));
    const title = /^#\s+(.+)$/m.exec(body)?.[1].replace(/[*_`]/g, '').trim();
    const name = head.name || title || (/^(skill|readme)$/i.test(base) ? path.basename(path.dirname(file)) : base);
    const first = body.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).find((p) => p && !/^(#|```|\||<|---|[-*] )/.test(p)) ?? '';
    const clean = (s, n) => {
        const t = s.replace(/\s+/g, ' ').trim();
        return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
    };
    return { name: clean(name, 64), description: clean(head.description || first.replace(/[*_`]/g, ''), 400) };
}
async function sizeOf(dir) {
    let files = 0;
    let bytes = 0;
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
            const s = await sizeOf(p);
            files += s.files;
            bytes += s.bytes;
        }
        else if (e.isFile()) {
            files += 1;
            bytes += (await fs.stat(p)).size;
        }
        if (files > MAX_EXTRA_FILES || bytes > MAX_EXTRA_BYTES)
            break;
    }
    return { files, bytes };
}
class Skills {
    root;
    constructor(root) {
        this.root = root;
    }
    async read(id) {
        if (!/^[a-z0-9-]{1,64}$/.test(id))
            return null;
        const dir = path.join(this.root(), id);
        const file = path.join(dir, 'SKILL.md');
        try {
            const text = await fs.readFile(file, 'utf8');
            const meta = JSON.parse(await fs.readFile(path.join(dir, 'skill.json'), 'utf8'));
            return { info: { id, name: meta.name, description: meta.description, tokens: Math.ceil(split(text).body.length / 3.8), file, dir, extras: meta.extras ?? 0, added: meta.added ?? 0 }, text: split(text).body.trim() };
        }
        catch {
            return null;
        }
    }
    async list() {
        const names = await fs.readdir(this.root()).catch(() => []);
        const all = await Promise.all(names.map((n) => this.read(n)));
        return all.flatMap((s) => (s ? [s.info] : [])).sort((a, b) => a.name.localeCompare(b.name));
    }
    async texts(ids) {
        const all = await Promise.all(ids.map((id) => this.read(id)));
        return all.flatMap((s) => (s ? [{ ...s.info, text: s.text }] : []));
    }
    async add(from) {
        const file = path.resolve(from);
        if (!TYPES.has(path.extname(file).toLowerCase()))
            return { error: 'Skills are text files. Pick a file that ends in .md' };
        let bytes;
        try {
            const st = await fs.stat(file);
            if (!st.isFile())
                return { error: 'That is not a file.' };
            if (st.size > MAX_BYTES)
                return { error: `This file is ${Math.round(st.size / 1024)} KB. A skill can be up to ${MAX_BYTES / 1024} KB.` };
            bytes = await fs.readFile(file);
        }
        catch {
            return { error: 'That file could not be read.' };
        }
        if (bytes.includes(0))
            return { error: 'This does not look like a text file.' };
        const text = bytes.toString('utf8');
        if (!split(text).body.trim())
            return { error: 'This file is empty, so there is nothing for the AI to follow.' };
        const { name, description } = describe(file, text);
        const id = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || `skill-${Date.now().toString(36)}`;
        const dir = path.join(this.root(), id);
        const inside = path.relative(this.root(), file);
        if (inside && !inside.startsWith('..') && !path.isAbsolute(inside))
            return { error: 'This skill is already in your list.' };
        const fresh = `${dir}.new`;
        try {
            await fs.rm(fresh, { recursive: true, force: true });
            await fs.mkdir(fresh, { recursive: true });
            await fs.writeFile(path.join(fresh, 'SKILL.md'), bytes);
            let extras = 0;
            if (/^skill\.md$/i.test(path.basename(file))) {
                for (const d of EXTRA_DIRS) {
                    const src = path.join(path.dirname(file), d);
                    const s = await sizeOf(src).catch(() => null);
                    if (!s || !s.files || s.files + extras > MAX_EXTRA_FILES || s.bytes > MAX_EXTRA_BYTES)
                        continue;
                    await fs.cp(src, path.join(fresh, d), { recursive: true, verbatimSymlinks: true });
                    extras += s.files;
                }
            }
            await fs.writeFile(path.join(fresh, 'skill.json'), JSON.stringify({ name, description, added: Date.now(), extras }, null, 2));
            await fs.rm(dir, { recursive: true, force: true });
            await fs.rename(fresh, dir);
        }
        catch (e) {
            await fs.rm(fresh, { recursive: true, force: true }).catch(() => { });
            return { error: `The skill could not be saved: ${e instanceof Error ? e.message : String(e)}` };
        }
        const saved = await this.read(id);
        return saved ? { skill: saved.info } : { error: 'The skill was saved but could not be opened again.' };
    }
    async raw(id) {
        if (!/^[a-z0-9-]{1,64}$/.test(id))
            return null;
        return fs.readFile(path.join(this.root(), id, 'SKILL.md'), 'utf8').catch(() => null);
    }
    async write(id, text) {
        const body = text.replace(/\r\n/g, '\n').trim();
        if (!split(body).body.trim())
            return { error: 'The skill is empty, so there is nothing for the bot to follow.' };
        if (Buffer.byteLength(body) > MAX_BYTES)
            return { error: `A skill can be up to ${MAX_BYTES / 1024} KB.` };
        const { name, description } = describe('skill.md', body);
        let to = id && /^[a-z0-9-]{1,64}$/.test(id) ? id : null;
        if (!to) {
            const plain = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'skill';
            const taken = new Set(await fs.readdir(this.root()).catch(() => []));
            to = plain;
            for (let i = 2; taken.has(to); i++)
                to = `${plain}-${i}`;
        }
        const dir = path.join(this.root(), to);
        try {
            await fs.mkdir(dir, { recursive: true });
            const old = JSON.parse(await fs.readFile(path.join(dir, 'skill.json'), 'utf8').catch(() => '{}'));
            await fs.writeFile(path.join(dir, 'SKILL.md'), body + '\n');
            await fs.writeFile(path.join(dir, 'skill.json'), JSON.stringify({ name, description, added: old.added ?? Date.now(), extras: old.extras ?? 0 }, null, 2));
        }
        catch (e) {
            return { error: `The skill could not be saved: ${e instanceof Error ? e.message : String(e)}` };
        }
        const saved = await this.read(to);
        return saved ? { skill: saved.info } : { error: 'The skill was saved but could not be opened again.' };
    }
    folder(id) {
        return /^[a-z0-9-]{1,64}$/.test(id) ? path.join(this.root(), id) : null;
    }
}
exports.Skills = Skills;
