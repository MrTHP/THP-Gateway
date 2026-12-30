"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findDrafter = findDrafter;
exports.worthIt = worthIt;
const electron_1 = require("electron");
const node_crypto_1 = require("node:crypto");
const downloads_1 = require("./downloads");
const finder_1 = require("./finder");
const hub_1 = require("./hub");
const HUB = 'https://huggingface.co';
const MAKERS = new Set(['z-lab', 'incoai', 'RadixArk', 'nvidia', 'LiquidAI', 'ornith-ai', 'Nanbeige']);
const KNOWN = [[/nemochonk[-_. ]?nano[-_. ]?95b/i, downloads_1.NANO_DRAFT], [/muse[-_. ]?glimmer[-_. ]?1\.5[-_. ]?30b/i, downloads_1.MUSE_DRAFT]];
const GIB = 1024 ** 3;
const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bare = (repo) => (repo.split('/')[1] ?? repo).replace(/[-_.]?(i1-)?GGUF.*$/i, '');
function belongs(id, name) {
    const n = flat(id.split('/')[1] ?? '');
    const whole = flat(name);
    return [whole, whole.replace(/-(it|instruct|chat|bf16|base)$/, '')].some((x) => x && n.startsWith(`${x}-`) && /^dflash2?(-(b\d+|gguf|q\d[a-z0-9-]*))*$/.test(n.slice(x.length + 1)));
}
async function parent(repo) {
    const r = await (0, finder_1.getJson)(`${HUB}/api/models/${repo}`).catch(() => null);
    const tags = r?.tags ?? [];
    const t = tags.find((x) => /^base_model:(quantized|finetune|merge):/.test(x)) ?? tags.find((x) => /^base_model:[^:]+\/[^:]+$/.test(x));
    return t ? t.slice(t.lastIndexOf(':') + 1) : '';
}
async function plainFiles(model, l) {
    const f = l.files.find((x) => x.path === 'model.safetensors');
    if (!f)
        return null;
    const r = await electron_1.net.fetch(`${HUB}/${l.repo}/resolve/${l.sha}/config.json`, { headers: { 'User-Agent': 'THP Gateway' }, credentials: 'omit' });
    if (!r.ok)
        return null;
    const raw = Buffer.from(await r.arrayBuffer());
    const c = JSON.parse(raw.toString('utf8'));
    const d = c.dflash_config;
    const turn = c.rope_scaling?.rope_type ?? c.rope_scaling?.type ?? 'default';
    if (!d || (d.block_size ?? c.block_size ?? 16) > 16 || (d.conv_kernel_size ?? 2) !== 2 || (d.tap_mode ?? 'readout') !== 'readout' || !['default', 'yarn'].includes(turn))
        return null;
    const config = { path: 'config.json', bytes: raw.length, sha256: (0, node_crypto_1.createHash)('sha256').update(raw).digest('hex') };
    return { model, id: 'turbo', drafter: true, label: 'Turbo drafter', note: `${(f.bytes / 1e9).toFixed(1)} GB`, repo: l.repo, revision: l.sha, dir: 'turbo', files: [config, f] };
}
const rank = (h) => (/dflash[-_]?2/i.test(h.id) ? 4 : 0) + (/gguf/i.test(h.id) ? 2 : 0) + (MAKERS.has(h.id.split('/')[0]) ? 1 : 0);
async function findDrafter(model, repo) {
    let at = repo;
    for (let step = 0; step < 4 && at; step++) {
        const known = KNOWN.find(([re]) => re.test(at));
        if (known)
            return { model, ...known[1] };
        const name = bare(at);
        const hits = await (0, finder_1.getJson)(`${HUB}/api/models?search=${encodeURIComponent(`${name}-DFlash`)}&sort=downloads&direction=-1&limit=40`);
        const list = hits.filter((h) => belongs(h.id, name) && !h.gated && (MAKERS.has(h.id.split('/')[0]) || (h.downloads ?? 0) >= 500)).sort((a, b) => rank(b) - rank(a) || (b.downloads ?? 0) - (a.downloads ?? 0));
        for (const h of list.slice(0, 5)) {
            const l = await (0, hub_1.repoListing)(h.id).catch(() => null);
            const v = l && ((0, hub_1.drafterOf)(model, l) ?? (await plainFiles(model, l).catch(() => null)));
            if (v)
                return v;
        }
        at = await parent(at);
    }
    return null;
}
function worthIt(v, size, f, card, moe) {
    const bytes = v.files.reduce((s, x) => s + x.bytes, 0);
    const need = v.files.some((x) => x.path.endsWith('.safetensors')) ? (bytes * 2) / 7 : bytes;
    if (need * 3 > card * GIB || need > size / 3 || bytes > size * 0.6 || f.place === 'ram' || f.place === 'disk')
        return false;
    if (!moe && f.place === 'both' && need > size * 0.15)
        return false;
    return f.place !== 'gpu' || f.vram_gb * GIB + need < card * GIB;
}
