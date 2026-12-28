import { getLang, setLang } from './i18n.js';
import { chosenImage, modelIdOf, modelNameOf } from './images.js';
import { initEvents, on, send } from './api.js';
import { demoHw, demoPlan, withBits } from './tiers.js';
import { runMain } from './chat.js';
import { hasQwen4, initDownloads, onDownloads } from './downloads.js';
import { h, icon, logo, pcMark, themeMark } from './dom.js';
import { playIntro } from './intro.js';
import { lockScreen } from './lock.js';
import { askUpdate, inTime, showNewVersion } from './newver.js';
import { runOnboarding } from './onboarding.js';
import { initTips } from './tips.js';
import * as store from './store.js';
import { applyTheme, effectiveTheme, onTheme, setThemePref } from './theme.js';
function titlebar() {
    let loaded = null;
    let variant = null;
    let busy = false;
    let offline = false;
    let image = false;
    let imaging = false;
    const pcIc = pcMark(18);
    pcIc.classList.add('dim');
    const pcBtn = h('button', { class: 'tb-btn tb-pc', type: 'button', 'data-tip': 'THP Pilot (Voice): talk, and Qwen 4 uses your computer', 'aria-label': 'THP Pilot (Voice)', onclick: () => window.dispatchEvent(new CustomEvent('lmx:pcvoice')) });
    let picked = /^qwen4/i.test(store.load('model', ''));
    const pcReady = () => {
        const ok = hasQwen4() && picked;
        pcBtn.disabled = !ok;
        pcBtn.dataset.tip = ok ? 'THP Pilot (Voice): talk, and Qwen 4 uses your computer' : hasQwen4() ? 'THP Pilot works with Qwen 4 only. Pick Qwen 4 first.' : 'THP Pilot needs Qwen 4. Download it in Settings.';
    };
    window.addEventListener('lmx:picked', (e) => {
        picked = e.detail;
        pcReady();
    });
    onDownloads(pcReady);
    pcReady();
    const dot = h('span', { class: 'status-dot' });
    const label = h('span', { class: 'tb-label' }, 'No model loaded');
    const nameOf = (id) => {
        const plan = store.load('plan', null);
        const m = plan?.models.find((x) => x.id === id);
        return m?.short ?? m?.name ?? id ?? '';
    };
    const render = () => {
        const on = !!loaded || image;
        pill.classList.toggle('ok', on && !offline);
        pill.classList.toggle('bad', offline);
        pill.classList.toggle('busy', busy || imaging);
        label.textContent = offline ? 'Engine offline' : imaging ? 'Making an image…' : busy ? 'Loading…' : loaded ? `${withBits(nameOf(loaded), variant)} loaded` : image ? `${modelNameOf(chosenImage())} loaded` : 'No model loaded';
    };
    on((m) => {
        if (m.type === 'hello')
            offline = false;
        if (m.type === 'engine_status')
            offline = !m.running;
        if (m.type === 'model_state') {
            loaded = m.loaded ? m.model : null;
            variant = m.loaded ? (m.variant ?? null) : null;
            image = !!m.image && !m.loaded;
            imaging = !!m.image_busy;
            busy = false;
        }
        if (m.type === 'load_start')
            busy = true;
        if (m.type === 'image_progress') {
            imaging = true;
            image = true;
        }
        if (m.type === 'image_done') {
            imaging = false;
            if (modelIdOf(chosenImage()) !== 'qwen-image-2.1-turbo')
                image = false;
        }
        if (m.type === 'pc_voice') {
            pcIc.classList.toggle('dim', !m.on || !m.ready);
            pcBtn.classList.toggle('on', !!m.on && !!m.ready);
            pcBtn.classList.toggle('wait', !!m.on && !m.ready);
        }
        if (m.type === 'error')
            busy = false;
        render();
    });
    window.lmx.status().then((s) => {
        if (s && !s.running && s.error) {
            offline = true;
            render();
        }
    });
    const openMenu = () => window.dispatchEvent(new CustomEvent('lmx:model-menu', { detail: pill }));
    const pill = h('div', {
        class: 'status-pill', role: 'button', tabindex: '0', title: 'Load or offload a model',
        onclick: openMenu,
        onkeydown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openMenu();
            }
        },
    }, dot, label, h('span', { class: 'tb-chev' }, icon('chevron', 12)));
    const themeBtn = h('button', { class: 'tb-btn', type: 'button' });
    const renderTheme = () => {
        const t = effectiveTheme();
        themeBtn.replaceChildren(themeMark(t === 'dark'));
        themeBtn.dataset.tip = t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
        themeBtn.setAttribute('aria-label', themeBtn.dataset.tip);
    };
    themeBtn.addEventListener('click', () => setThemePref(effectiveTheme() === 'dark' ? 'light' : 'dark'));
    onTheme(renderTheme);
    renderTheme();
    const langBtn = h('button', { class: 'tb-btn tb-lang', type: 'button', 'data-i18n': 'off', onclick: () => setLang(getLang() === 'fr' ? 'en' : 'fr') });
    const renderLang = () => {
        const fr = getLang() === 'fr';
        const tip = fr ? 'Changer la langue' : 'Switch language';
        langBtn.textContent = fr ? 'FR' : 'EN';
        langBtn.dataset.tip = tip;
        langBtn.setAttribute('aria-label', tip);
    };
    window.addEventListener('lmx:lang', renderLang);
    renderLang();
    render();
    void send({ type: 'hello' });
    pcBtn.append(pcIc);
    return h('header', { class: 'titlebar' }, h('div', { class: 'brand' }, logo(20), h('span', { class: 'brand-name' }, 'THP ', h('b', null, 'Gateway'))), h('div', { class: 'tb-spacer' }), pill, pcBtn, langBtn, themeBtn);
}
document.documentElement.classList.add(`os-${window.lmx.platform === 'darwin' ? 'mac' : window.lmx.platform === 'win32' ? 'win' : 'linux'}`);
function setWindowIcon() {
    const img = new Image();
    img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const g = c.getContext('2d');
        if (!g)
            return;
        g.drawImage(img, 0, 0, 256, 256);
        void window.lmx.setIcon(c.toDataURL('image/png'));
    };
    img.src = 'logo.svg';
}
async function boot() {
    const restore = await window.lmx.lsRestore();
    if (restore)
        store.restorePlain(restore);
    applyTheme();
    initTips();
    initEvents();
    const shell = document.getElementById('shell');
    const root = h('div', { class: 'root' });
    shell.append(titlebar(), root);
    const known = store.load('onboarded', false) && !window.lmx.onboard && !window.lmx.demo;
    const early = known ? askUpdate() : null;
    const intro = playIntro(() => {
        const seen = Array.from(document.querySelectorAll('.start-inner > .logo, .iv-empty > .logo, .lock-logo .logo, .hero-logo .logo')).map((e) => e.getBoundingClientRect());
        return seen.find((r) => r.width > 0) ?? null;
    });
    setWindowIcon();
    const lock = await window.lmx.lockState();
    if (lock?.enabled)
        store.useVault(await lockScreen(root, lock.max, lock.fails));
    else
        await store.openBook();
    void initDownloads();
    const start = (step) => runOnboarding(root, step, (r) => {
        runMain(root, r, () => start('scan'));
    });
    const hw = store.load('hw', null);
    const plan = store.load('plan', null);
    const bench = store.load('bench', null);
    if (store.load('onboarded', false) && hw && plan && !window.lmx.onboard) {
        runMain(root, { hw: demoHw(hw), bench, plan: demoPlan(plan), modelId: store.load('model', null) }, () => start('scan'));
        if (!window.lmx.demo)
            void intro.then(() => inTime(early ?? askUpdate())).then(async (u) => {
                if (u && (await showNewVersion(u)))
                    window.dispatchEvent(new CustomEvent('lmx:update-now', { detail: u }));
            });
    }
    else {
        start('welcome');
    }
}
void boot();
