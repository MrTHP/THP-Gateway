import { PC } from './dom.js';
import { variantsOf } from './downloads.js';
const DEEP = ['deepseek-v4.1-flash', 'unc-ud-iq1_s'];
const QWEN_Q8 = 'unc-q8_k_xl';
const QWEN_Q5 = 'unc-q5_k_xl';
const QWEN_Q4 = 'unc-q4_k_m';
const QWEN_Q2 = 'unc-iq2_xs';
const LFM_UNC = 'unc-q4_k_m';
export function tiers() {
    const lfm = LFM_UNC;
    return [
        { ram: 128, title: '128 GB RAM or more', picks: [['qwen4-35b-a3b', QWEN_Q8], DEEP, ['lfm2.5-8b-a1b', lfm]], image: 'dit-q8' },
        { ram: 64, title: '64 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q8], DEEP, ['lfm2.5-8b-a1b', lfm]], image: 'dit-q8' },
        { ram: 32, title: '32 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q5], DEEP, ['lfm2.5-8b-a1b', lfm]], image: 'dit-q8' },
        { ram: 24, title: '24 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q4], DEEP, ['lfm2.5-8b-a1b', lfm]], image: 'dit' },
        { ram: 16, title: '16 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q2], DEEP, ['lfm2.5-8b-a1b', lfm]], image: 'dit' },
        { ram: 8, title: '8 GB RAM', picks: [['lfm2.5-8b-a1b', lfm]], image: 'dit' },
    ];
}
export function needRam(id, vid) {
    const rams = tiers().filter((t) => t.picks.some(([i, v]) => i === id && v === vid)).map((t) => t.ram);
    return rams.length ? Math.min(...rams) : 8;
}
export function wontFit(id, vid, pc) {
    if (id === DEEP[0] && window.lmx.platform === 'darwin')
        return 'DeepSeek does not run on a Mac yet';
    const need = needRam(id, vid);
    if (pc.ram + 1 < need)
        return `Won't fit this ${PC}: needs ${need} GB of RAM, this ${PC} has ${Math.round(pc.ram)} GB`;
    if (id === DEEP[0] && pc.vram + 0.5 < 8)
        return `Won't fit this ${PC}: needs a graphics card with 8 GB of memory`;
    return null;
}
export function bitsOf(variant) {
    const m = /i?q(\d)/i.exec(variant ?? '');
    return m ? Number(m[1]) : null;
}
export function withBits(name, variant) {
    const b = bitsOf(variant);
    return b && b > 1 ? `${name} (${b} Bit)` : name;
}
export function myTier(ramGb) {
    return tiers().find((t) => ramGb + 1 >= t.ram)?.ram ?? 8;
}
export function demoHw(hw) {
    if (!window.lmx.demo)
        return hw;
    const gpus = hw.gpus.map((g) => (g.index === hw.primary_gpu ? { ...g, name: 'Radeon RX 7600', vram_gb: 8, usable_vram_gb: 7.4 } : g));
    return { ...hw, cpu: { ...hw.cpu, brand: 'AMD Ryzen 5 5600', physical_cores: 6, l3_mb: 32 }, ram: { ...hw.ram, total_gb: 32, type: 'DDR4', speed_mts: 3200, sticks: 2 }, gpus };
}
export function demoPlan(plan) {
    if (!window.lmx.demo)
        return plan;
    return { ...plan, tier: { ...plan.tier, headline: plan.tier.headline.replace(/\d+\s?GB RAM/i, '32GB RAM') }, budget: { ...plan.budget, ram_total_gb: 32, ram_budget_gb: 24.5 } };
}
