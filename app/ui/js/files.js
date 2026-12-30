import { h, icon } from './dom.js';
const cache = new Map();
const IMG_SIDE = 1344;
const THUMB_SIDE = 320;
function blobId() {
    return `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
function loadImage(src) {
    return new Promise((res) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = src;
    });
}
function scaled(img, side, quality) {
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const hh = Math.max(1, Math.round(img.naturalHeight * k));
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = hh;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, hh);
    g.drawImage(img, 0, 0, w, hh);
    return cv.toDataURL('image/jpeg', quality);
}
export async function ingest(list) {
    const out = [];
    for (const a of list) {
        const ref = { id: blobId(), name: a.name, path: a.path, kind: a.kind, size: a.size, truncated: a.truncated, error: a.error };
        let payload = null;
        if (a.kind === 'image' && a.data && !a.error) {
            const img = await loadImage(a.data);
            if (!img) {
                ref.error = 'This image could not be opened';
            }
            else {
                const big = Math.max(img.naturalWidth, img.naturalHeight) > IMG_SIDE || a.data.length > 600000;
                payload = big ? scaled(img, IMG_SIDE, 0.88) : a.data;
                ref.thumb = scaled(img, THUMB_SIDE, 0.8);
            }
        }
        else if ((a.kind === 'text' || a.kind === 'doc') && a.text) {
            payload = a.text;
        }
        if (payload !== null) {
            cache.set(ref.id, payload);
            if (!(await window.lmx.blobPut(ref.id, payload)))
                ref.error = ref.error ?? 'Could not save this file';
        }
        out.push(ref);
    }
    return out;
}
export async function fromDataUrl(name, data) {
    return ingest([{ name, path: '', kind: 'image', size: Math.round((data.length * 3) / 4), data }]);
}
export async function prefetch(refs) {
    await Promise.all(refs
        .filter((r) => !r.error && r.kind !== 'other' && !cache.has(r.id))
        .map(async (r) => cache.set(r.id, (await window.lmx.blobGet(r.id)) ?? '')));
}
export function missing(refs) {
    return refs.some((r) => !r.error && r.kind !== 'other' && !cache.has(r.id));
}
export function drop(refs) {
    const ids = refs.map((r) => r.id);
    for (const id of ids)
        cache.delete(id);
    if (ids.length)
        void window.lmx.blobDrop(ids);
}
export function sizeLabel(n) {
    if (n < 1024)
        return `${n} B`;
    if (n < 1024 * 1024)
        return `${Math.round(n / 1024)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
export function forModel(text, refs, vision, tools) {
    if (!refs.length)
        return { content: text, images: [] };
    const parts = [];
    const images = [];
    for (const r of refs) {
        const where = r.path ? ` path="${r.path}"` : '';
        if (r.error) {
            parts.push(`<file name="${r.name}"${where}>\n(The file could not be read: ${r.error}.)\n</file>`);
        }
        else if (r.kind === 'image') {
            const data = cache.get(r.id) ?? '';
            if (vision && data) {
                images.push(data);
                parts.push(`<image name="${r.name}"${where}/>`);
            }
            else {
                parts.push(`<image name="${r.name}"${where}>\n(An image is attached, but this model cannot see images.)\n</image>`);
            }
        }
        else if (r.kind === 'other') {
            parts.push(`<file name="${r.name}"${where} size="${sizeLabel(r.size)}">\n(Binary file, contents not shown.${tools && r.path ? ' Use your tools on the path if needed.' : ''})\n</file>`);
        }
        else {
            const body = cache.get(r.id) ?? '';
            const more = r.truncated ? `\n… (only the start of this file is shown${tools && r.path ? '; read the rest with your tools' : ''})` : '';
            parts.push(`<file name="${r.name}"${where}>\n${body}${more}\n</file>`);
        }
    }
    return { content: `${parts.join('\n\n')}\n\n${text}`.trim(), images };
}
function kindIcon(r) {
    if (r.kind === 'image')
        return 'image';
    if (r.kind === 'doc')
        return 'doc';
    return 'file';
}
export async function openPicture(r) {
    const full = cache.get(r.id) || (await window.lmx.blobGet(r.id)) || r.thumb;
    if (!full || document.querySelector('.pv'))
        return;
    const was = document.activeElement;
    const close = () => {
        document.removeEventListener('keydown', keys, true);
        box.remove();
        was?.focus?.({ preventScroll: true });
    };
    const keys = (e) => {
        if (e.key !== 'Escape')
            return;
        e.preventDefault();
        e.stopPropagation();
        close();
    };
    const x = h('button', { class: 'pv-x', type: 'button', 'aria-label': 'Close', onclick: close }, icon('close', 18));
    const box = h('div', { class: 'pv', role: 'dialog', tabindex: '-1', 'aria-modal': 'true', 'aria-label': 'Picture', onclick: (e) => { if (e.target === box)
            close(); } }, h('img', { class: 'pv-img', src: full, alt: r.name }), x);
    document.addEventListener('keydown', keys, true);
    document.body.append(box);
    box.focus({ preventScroll: true });
}
function pictureChip(r, opts) {
    return h('div', { class: `pic ${opts.note ? 'warn' : ''}` }, h('button', { class: 'pic-open', type: 'button', 'aria-label': `Open ${r.name}`, onclick: () => void openPicture(r) }, h('img', { src: r.thumb, alt: '' })), opts.note ? h('span', { class: 'pic-note', title: opts.note }, opts.sub ?? opts.note) : null, opts.onRemove ? h('button', { class: 'pic-x', type: 'button', 'aria-label': 'Remove', onclick: opts.onRemove }, icon('close', 11)) : null);
}
export function fileChip(r, opts = {}) {
    if (r.kind === 'image' && r.thumb && !r.error)
        return pictureChip(r, opts);
    const tip = r.error ? `${r.name}: ${r.error}` : opts.note ? `${r.name} · ${opts.note}` : r.path || r.name;
    return h('div', { class: `fchip ${r.error || opts.note ? 'warn' : ''} ${r.thumb ? 'has-thumb' : ''}`, [opts.onRemove ? 'title' : 'data-tip']: tip }, r.thumb ? h('img', { class: 'fchip-thumb', src: r.thumb, alt: '' }) : h('span', { class: 'fchip-ic' }, icon(kindIcon(r), 15)), h('span', { class: 'fchip-text', onclick: opts.onOpen ?? null }, h('span', { class: 'fchip-name' }, r.name), h('span', { class: 'fchip-sub' }, r.error ? 'Could not read' : (opts.note && opts.sub) ?? opts.note ?? (r.kind === 'image' ? 'Image' : sizeLabel(r.size)))), opts.onRemove ? h('button', { class: 'fchip-x', type: 'button', title: 'Remove', onclick: opts.onRemove }, icon('close', 12)) : null);
}
