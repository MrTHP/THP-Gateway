const listeners = new Set();
let seq = 0;
export function initEvents() {
    window.lmx.onEvent((m) => listeners.forEach((l) => l(m)));
}
export function on(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
}
export function newId(prefix = 'r') {
    seq += 1;
    return `${prefix}${Date.now().toString(36)}${seq.toString(36)}`;
}
export function send(msg) {
    return window.lmx.send(msg);
}
export function request(msg, doneTypes, onProgress, timeoutMs = 120_000) {
    const id = newId();
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            off();
            reject(new Error('The engine did not answer in time.'));
        }, timeoutMs);
        const off = on((m) => {
            if (!m || m.id !== id)
                return;
            if (m.type === 'error') {
                clearTimeout(timer);
                off();
                reject(new Error(m.message));
            }
            else if (doneTypes.includes(m.type)) {
                clearTimeout(timer);
                off();
                resolve(m);
            }
            else {
                onProgress?.(m);
            }
        });
        send({ ...msg, id }).then((ok) => {
            if (!ok) {
                clearTimeout(timer);
                off();
                reject(new Error('The engine is not running.'));
            }
        });
    });
}
