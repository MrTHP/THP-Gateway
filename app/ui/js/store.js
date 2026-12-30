const SECURE = new Set(['chats', 'jobs', 'cycles', 'lastFolder', 'tasksCleared']);
let vault = null;
let pin = false;
let dirty = false;
let failed = null;
let flushTimer;
async function write() {
    if (!vault)
        return;
    dirty = false;
    const ok = pin ? await window.lmx.vaultSave(JSON.parse(JSON.stringify(vault))) : await window.lmx.bookSave(JSON.stringify(vault));
    if (!ok) {
        dirty = true;
        failed?.();
    }
}
function flush() {
    dirty = true;
    window.clearTimeout(flushTimer);
    flushTimer = window.setTimeout(() => void write(), 400);
}
export function onSaveFailed(cb) {
    failed = cb;
}
export async function openBook() {
    const text = await window.lmx.bookLoad();
    if (text) {
        vault = JSON.parse(text);
        return;
    }
    const old = {};
    for (const k of SECURE) {
        const raw = localStorage.getItem(`lmx.${k}`);
        if (raw !== null)
            old[k] = JSON.parse(raw);
    }
    const next = JSON.stringify(old);
    if (!(await window.lmx.bookSave(next)) || (await window.lmx.bookLoad()) !== next)
        return;
    vault = old;
    for (const k of SECURE) {
        const raw = localStorage.getItem(`lmx.${k}`);
        if (raw === null)
            continue;
        localStorage.removeItem(`lmx.${k}`);
        try {
            localStorage.setItem(`lmx-before-0.3.${k}`, raw);
        }
        catch {
        }
    }
}
window.addEventListener('pagehide', () => {
    if (vault && dirty && !pin)
        window.lmx.bookSaveNow(JSON.stringify(vault));
});
export function load(key, fallback) {
    if (vault && SECURE.has(key))
        return key in vault ? vault[key] : fallback;
    try {
        const raw = localStorage.getItem(`lmx.${key}`);
        return raw === null ? fallback : JSON.parse(raw);
    }
    catch {
        return fallback;
    }
}
export function save(key, value) {
    if (vault && SECURE.has(key)) {
        vault[key] = value;
        flush();
        return;
    }
    try {
        localStorage.setItem(`lmx.${key}`, JSON.stringify(value));
    }
    catch {
    }
}
export function remove(key) {
    if (vault && SECURE.has(key)) {
        delete vault[key];
        flush();
        return;
    }
    try {
        localStorage.removeItem(`lmx.${key}`);
    }
    catch {
    }
}
export function secureData() {
    const out = {};
    for (const k of SECURE) {
        const v = load(k, undefined);
        if (v !== undefined)
            out[k] = v;
    }
    return out;
}
export function useVault(data) {
    vault = { ...data };
    pin = true;
    for (const k of SECURE) {
        try {
            localStorage.removeItem(`lmx.${k}`);
            localStorage.removeItem(`lmx-before-0.3.${k}`);
        }
        catch {
        }
    }
}
export function leaveVault(data) {
    vault = { ...data };
    pin = false;
    flushNow();
}
export function vaultOn() {
    return vault !== null && pin;
}
export function flushNow() {
    window.clearTimeout(flushTimer);
    void write();
}
export function plainSnapshot() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('lmx.') || SECURE.has(k.slice(4)))
            continue;
        const v = localStorage.getItem(k);
        if (v !== null)
            out[k] = v;
    }
    return out;
}
export function restorePlain(map) {
    for (const [k, v] of Object.entries(map)) {
        if (typeof v === 'string' && k.startsWith('lmx.') && !SECURE.has(k.slice(4)))
            localStorage.setItem(k, v);
    }
}
