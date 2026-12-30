import { h, icon } from './dom.js';
let openClose = null;
export function select(choices, value, onChange, opts = {}) {
    let cur = value;
    const label = h('span', { class: 'sel-label' });
    const pic = h('span', { class: 'sel-pic' });
    const btn = h('button', { class: `sel-btn ${opts.cls ?? ''}`, type: 'button', title: opts.title ?? null, 'aria-haspopup': 'listbox', 'aria-expanded': 'false', disabled: !!opts.disabled }, opts.icon ? icon(opts.icon, 14) : null, choices.some((c) => c.pic) ? pic : null, label, h('span', { class: 'sel-chev' }, icon('chevron', 13)));
    const menu = h('div', { class: 'sel-menu hidden', role: 'listbox' });
    const root = h('div', { class: `sel ${opts.up ? 'up' : ''}` }, btn, menu);
    if (opts.width)
        menu.style.setProperty('min-width', `${opts.width}px`);
    let focus = -1;
    const items = () => Array.from(menu.querySelectorAll('.sel-item:not(:disabled)'));
    const render = () => {
        const c = choices.find((x) => x.value === cur);
        label.textContent = c?.label ?? '—';
        pic.replaceChildren(...(c?.pic ? [c.pic()] : []));
        menu.replaceChildren(...choices.map((ch) => h('button', {
            class: `sel-item ${ch.value === cur ? 'on' : ''}`,
            type: 'button',
            role: 'option',
            'aria-selected': String(ch.value === cur),
            disabled: !!ch.disabled,
            onclick: () => pick(ch.value),
        }, ch.pic ? ch.pic() : null, h('span', { class: 'sel-text' }, h('span', { class: 'sel-name' }, ch.label, ch.tag ? h('span', { class: 'sel-tag' }, ch.tag) : null), ch.sub ? h('span', { class: 'sel-sub' }, ch.sub) : null), ch.sees ? h('span', { class: 'sel-eye', 'data-tip': 'Understands pictures', 'aria-label': 'Understands pictures' }, icon('eye', 15)) : null, h('span', { class: 'sel-check' }, ch.value === cur ? icon('check', 14) : null))));
    };
    const pick = (v) => {
        close();
        if (v === cur)
            return;
        cur = v;
        render();
        onChange(v);
    };
    const onDoc = (e) => {
        if (!root.contains(e.target))
            close();
    };
    const onKey = (e) => {
        const list = items();
        if (e.key === 'Escape') {
            e.stopPropagation();
            close();
            btn.focus();
        }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            focus = (focus + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
            list[focus]?.focus();
        }
        else if (e.key === 'Tab')
            close();
    };
    function open() {
        if (openClose)
            openClose();
        render();
        menu.classList.remove('hidden');
        const r = btn.getBoundingClientRect();
        const below = window.innerHeight - r.bottom;
        root.classList.toggle('flip', !opts.up && below < 280 && r.top > below);
        btn.setAttribute('aria-expanded', 'true');
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onKey, true);
        openClose = close;
        const list = items();
        focus = Math.max(0, list.findIndex((x) => x.classList.contains('on')));
        list[focus]?.focus();
    }
    function close() {
        menu.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
        document.removeEventListener('mousedown', onDoc);
        document.removeEventListener('keydown', onKey, true);
        if (openClose === close)
            openClose = null;
    }
    btn.addEventListener('click', () => (menu.classList.contains('hidden') ? open() : close()));
    render();
    return root;
}
