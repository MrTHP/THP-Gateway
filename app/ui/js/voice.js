import { request } from './api.js';
export class Recorder {
    ctx = null;
    stream = null;
    node = null;
    chunks = [];
    lastLevel = 0;
    started = 0;
    async start(deviceId) {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}) } });
        this.ctx = new AudioContext({ sampleRate: 16000 });
        const src = this.ctx.createMediaStreamSource(this.stream);
        this.node = this.ctx.createScriptProcessor(4096, 1, 1);
        this.node.onaudioprocess = (e) => {
            const d = e.inputBuffer.getChannelData(0);
            this.chunks.push(new Float32Array(d));
            let s = 0;
            for (let i = 0; i < d.length; i++)
                s += d[i] * d[i];
            this.lastLevel = Math.sqrt(s / d.length);
        };
        src.connect(this.node);
        this.node.connect(this.ctx.destination);
        this.started = Date.now();
    }
    level() {
        return this.lastLevel;
    }
    release() {
        this.node?.disconnect();
        this.stream?.getTracks().forEach((t) => t.stop());
        void this.ctx?.close();
        this.node = null;
        this.stream = null;
        this.ctx = null;
    }
    async stop() {
        this.release();
        const n = this.chunks.reduce((s, c) => s + c.length, 0);
        const out = new Int16Array(n);
        let o = 0;
        for (const c of this.chunks) {
            for (let i = 0; i < c.length; i++)
                out[o++] = Math.max(-32768, Math.min(32767, Math.round(c[i] * 32767)));
        }
        this.chunks = [];
        return out;
    }
    cancel() {
        this.release();
        this.chunks = [];
    }
}
function toBase64(pcm) {
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
}
export function transcribe(pcm, variant, lang) {
    return request({ type: 'transcribe', variant, pcm: toBase64(pcm), lang }, ['transcript']);
}
export async function microphones() {
    try {
        const all = await navigator.mediaDevices.enumerateDevices();
        return all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications').map((d, i) => ({ id: d.deviceId || 'default', label: d.label || (d.deviceId === 'default' ? 'System default microphone' : `Microphone ${i + 1}`) }));
    }
    catch {
        return [];
    }
}
