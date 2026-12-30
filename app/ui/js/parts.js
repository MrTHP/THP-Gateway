const sigs = new WeakMap();
export function settle(el, want) {
    const old = new Map();
    for (const c of Array.from(el.children))
        if (c.dataset.key)
            old.set(c.dataset.key, c);
    const parts = want.map((w) => {
        const prev = old.get(w.key);
        if (prev && sigs.get(prev) === w.sig)
            return prev;
        if (prev && w.patch?.(prev)) {
            sigs.set(prev, w.sig);
            return prev;
        }
        const n = w.make();
        n.dataset.key = w.key;
        sigs.set(n, w.sig);
        return n;
    });
    const keep = new Set(parts);
    for (const c of Array.from(el.children))
        if (!keep.has(c))
            c.remove();
    parts.forEach((p, i) => {
        if (el.children[i] !== p)
            el.insertBefore(p, el.children[i] ?? null);
    });
}
