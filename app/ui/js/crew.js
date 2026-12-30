export function createCrew(get, set, empty, busy, settle) {
    let front = { s: empty() };
    let now = front;
    let side = [];
    const after = new Set();
    let depth = 0;
    const solid = (fn) => {
        depth += 1;
        try {
            return fn();
        }
        finally {
            depth -= 1;
            if (!depth && now === front)
                settle();
        }
    };
    const put = (x) => {
        now.s = get();
        now = x;
        set(x.s);
    };
    const all = () => {
        now.s = get();
        return [front, ...side];
    };
    const within = (x, fn) => solid(() => {
        if (x === now)
            return fn();
        if (x !== front && !side.includes(x))
            side.push(x);
        const was = now;
        put(x);
        try {
            return fn();
        }
        finally {
            put(was);
            side = side.filter((y) => y === now || busy(y.s));
            if (now === front) {
                const list = [...after];
                after.clear();
                for (const f of list)
                    f();
            }
        }
    });
    const lead = (x) => {
        if (now !== front || depth || x === front)
            return;
        now.s = get();
        side = side.filter((y) => y !== x);
        if (busy(front.s))
            side.push(front);
        front = now = x;
        set(x.s);
    };
    return {
        all,
        solid,
        within,
        held: () => depth > 0,
        lead,
        free: () => lead({ s: empty() }),
        aside: () => now !== front,
        later: (fn) => {
            if (now === front)
                return false;
            after.add(fn);
            return true;
        },
        find: (test) => all().find((x) => test(x.s)),
        fresh: (fn) => within({ s: empty() }, fn),
        mine: (fn) => {
            const x = now;
            return (...a) => within(x, () => fn(...a));
        },
    };
}
