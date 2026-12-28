import * as store from './store.js';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set();
export function themePref() {
    const p = store.load('theme', 'dark');
    return p === 'light' ? 'light' : 'dark';
}
export function effectiveTheme() {
    const p = themePref();
    return p === 'system' ? (media.matches ? 'dark' : 'light') : p;
}
export function applyTheme() {
    const t = effectiveTheme();
    document.documentElement.dataset.theme = t;
    const css = getComputedStyle(document.documentElement);
    const color = (name) => css.getPropertyValue(name).trim();
    void window.lmx.setTheme({ bar: color('--sidebar'), symbols: color('--text-2'), back: color('--bg') });
    listeners.forEach((l) => l());
}
export function setThemePref(p) {
    store.save('theme', p);
    applyTheme();
}
export function onTheme(cb) {
    listeners.add(cb);
}
media.addEventListener('change', () => {
    if (themePref() === 'system')
        applyTheme();
});
