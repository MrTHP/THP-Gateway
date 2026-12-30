import { variantsOf } from './downloads.js';
const BOLT = { repo: 'turintech/Nemotron-3.5-Bolt-E4B-Artemis-GGUF', version: 'turintech-Q4_K_XL', name: 'Nemotron 3.5 Bolt', maker: 'nvidia', params: 'E4B', context: 131072, size: 5059042304 + 398892032, sees: true };
const NEMO = 'nemochonk-nano-95b';
const DEEP = ['deepseek-v4.1-flash', 'unc-ud-iq1_s'];
// THP Gateway ships uncensored (abliterated) variants by default.
const QWEN_Q8 = 'unc-q8_k_xl';
const QWEN_Q5 = 'unc-q5_k_xl';
const QWEN_Q4 = 'unc-q4_k_m';
const QWEN_Q2 = 'unc-iq2_xs';
const LFM_UNC = 'unc-q4_k_m';
export function tiers() {
    const lfm = LFM_UNC;
    return [
        { ram: 128, title: '128 GB RAM or more', picks: [['qwen4-35b-a3b', QWEN_Q8], [NEMO, 'ud_q4_k_xl'], DEEP, ['lfm2.5-8b-a1b', lfm]], hub: [BOLT], image: 'dit-q8' },
        { ram: 64, title: '64 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q8], [NEMO, 'ud_q4_k_xl'], DEEP, ['lfm2.5-8b-a1b', lfm]], hub: [BOLT], image: 'dit-q8' },
        { ram: 32, title: '32 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q5], [NEMO, 'ud_iq2_xxs'], DEEP, ['lfm2.5-8b-a1b', lfm]], hub: [BOLT], image: 'dit-q8' },
        { ram: 24, title: '24 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q4], [NEMO, 'ud_iq2_xxs'], DEEP, ['lfm2.5-8b-a1b', lfm]], hub: [BOLT], image: 'dit' },
        { ram: 16, title: '16 GB RAM', picks: [['qwen4-35b-a3b', QWEN_Q2], [NEMO, 'ud_iq2_xxs'], DEEP, ['lfm2.5-8b-a1b', lfm]], hub: [BOLT], image: 'dit' },
        { ram: 8, title: '8 GB RAM', picks: [['lfm2.5-8b-a1b', lfm]], hub: [BOLT], image: 'dit' },
    ];
}
export const hubId = (repo) => `hf--${repo.replace('/', '--')}`;
export const inTurbo = (id) => tiers().some((t) => t.picks.some(([i]) => i === id) || t.hub?.some((x) => hubId(x.repo) === id));
const FIRST = { iq2_xxs: 16, ud_iq2_xxs: 16, ud_iq2_xxs_35: 16, q4_k_m: 24, ud_q5_k_m: 32 };
export function needRam(id, vid) {
    if (id.startsWith('qwen4-35b-a3b') && vid && FIRST[vid])
        return FIRST[vid];
    const rams = tiers().filter((t) => t.picks.some(([i, v]) => i === id && v === vid)).map((t) => t.ram);
    return rams.length ? Math.min(...rams) : 8;
}
export const fromDrive = (id, vid, ram) => ram + 1 < needRam(id, vid);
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
