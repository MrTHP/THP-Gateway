// Lightweight runtime localisation for the THP Gateway UI.
// English is the source language (all markup is written in English); French
// comes from locales/fr.json. Text nodes and a few attributes are translated
// as they are rendered, so the whole UI follows the chosen language without
// touching the app logic.
import fr from '../locales/fr.js';

const LANGS = ['en', 'fr'];
const STORE_KEY = 'lmx.lang';
const ATTRS = ['title', 'placeholder', 'aria-label', 'data-tip', 'alt'];
const SKIP_SELECTOR = 'code, pre, script, style, textarea, noscript, .md, .hljs, [data-i18n="off"], [contenteditable="true"]';
const ATTR_SKIP_SELECTOR = 'code, pre, script, style, noscript, .md, .hljs, [data-i18n="off"], [contenteditable="true"]';
const MAX_LEN = 420;

let lang = 'en';
let exact = new Map();
let buckets = new Map();
let wildcard = [];
let observer = null;
let applying = false;

const origText = new WeakMap();
const doneText = new WeakMap();
const origAttr = new WeakMap();

function esc(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compile(dict) {
    exact = new Map();
    buckets = new Map();
    wildcard = [];
    let maxLen = 0;
    for (const [en, frText] of Object.entries(dict)) {
        if (typeof frText !== 'string' || !en || en === frText)
            continue;
        maxLen = Math.max(maxLen, en.length);
        if (!en.includes('{{')) {
            exact.set(en, frText);
            continue;
        }
        const bits = en.split(/\{\{(\d+)\}\}/);
        // bits alternates static, index, static, index, ..., static
        const statics = [];
        const idxs = [];
        for (let i = 0; i < bits.length; i++) {
            if (i % 2 === 0)
                statics.push(bits[i]);
            else
                idxs.push(Number(bits[i]));
        }
        let src = '^';
        statics.forEach((s, i) => {
            src += esc(s);
            if (i < statics.length - 1)
                src += '([\\s\\S]+?)';
        });
        src += '$';
        let re;
        try {
            re = new RegExp(src);
        }
        catch {
            continue;
        }
        const staticsLen = statics.reduce((n, s) => n + s.length, 0);
        const entry = { re, fr: frText, idxs, staticsLen, loose: staticsLen <= 14 };
        const first = statics[0];
        if (first && /^[A-Za-z]/.test(first)) {
            const key = first[0].toLowerCase();
            if (!buckets.has(key))
                buckets.set(key, []);
            buckets.get(key).push(entry);
        }
        else if (first) {
            const key = first[0] + '\u0000';
            if (!buckets.has(key))
                buckets.set(key, []);
            buckets.get(key).push(entry);
        }
        else {
            wildcard.push(entry);
        }
    }
    for (const list of buckets.values())
        list.sort((a, b) => b.staticsLen - a.staticsLen);
    wildcard.sort((a, b) => b.staticsLen - a.staticsLen);
    return maxLen;
}

let MAX_KEY = 420;

function translateFragment(value) {
    if (!value)
        return value;
    const hit = exact.get(value);
    if (hit !== undefined)
        return hit;
    const trimmed = value.trim();
    if (!trimmed || trimmed === value)
        return value;
    const inner = exact.get(trimmed);
    if (inner === undefined)
        return value;
    return value.replace(trimmed, inner);
}

const STOP = /(^|[\s(\[\"“'’-])(the|a|an|and|of|to|in|on|with|for|your|you|this|that|is|are|was|were|be|been|it|its|not|can|will|would|should|could|has|have|had|by|or|from|at|as|but|if|when|while|which|who|what|how|why|only|also|just|still|more|most|some|any|all|each|every|other|such|than|then|there|these|those|they|them|their|we|our|us|he|she|his|her|do|does|did|done|use|uses|used|using|make|makes|made|get|gets|got|set|sets|run|runs|read|reads|write|writes|open|opens|click|clicks)([\s)\]\"”.,;:!?…'-]|$)/i;

function saneGroup(value, loose) {
    if (!loose)
        return true;
    if (value.length > 32 || value.includes('\n'))
        return false;
    return !STOP.test(value);
}

function applyPattern(entry, text) {
    const m = entry.re.exec(text);
    if (!m)
        return null;
    const raw = m.slice(1);
    for (const g of raw)
        if (!saneGroup(g, entry.loose))
            return null;
    const groups = raw.map(translateFragment);
    return entry.fr.replace(/\{\{(\d+)\}\}/g, (all, n) => {
        const slot = entry.idxs.indexOf(Number(n));
        return slot >= 0 && groups[slot] !== undefined ? groups[slot] : all;
    });
}

export function translateText(text) {
    if (!text || text.length > MAX_KEY)
        return text;
    const direct = exact.get(text);
    if (direct !== undefined)
        return direct;
    const trimmed = text.trim();
    if (!trimmed)
        return text;
    const lead = text.slice(0, text.indexOf(trimmed));
    const trail = text.slice(text.indexOf(trimmed) + trimmed.length);
    const hit = exact.get(trimmed);
    if (hit !== undefined)
        return lead + hit + trail;
    if (trimmed.length > MAX_KEY)
        return text;
    const first = trimmed[0];
    const lists = [buckets.get(first) ?? [], buckets.get(first.toLowerCase()) ?? [], wildcard];
    for (const list of lists) {
        for (const entry of list) {
            const out = applyPattern(entry, trimmed);
            if (out !== null)
                return lead + out + trail;
        }
    }
    return text;
}

function skipped(el, selector = SKIP_SELECTOR) {
    if (!el || el.nodeType !== 1)
        return false;
    try {
        return !!el.closest(selector);
    }
    catch {
        return false;
    }
}

function setText(node, value) {
    if (node.nodeValue === value)
        return;
    applying = true;
    node.nodeValue = value;
    applying = false;
}

function processText(node) {
    if (!node.isConnected || skipped(node.parentElement))
        return;
    const raw = node.nodeValue;
    if (!raw || raw.length > MAX_KEY || !/[A-Za-z]{2}/.test(raw))
        return;
    const prevOrig = origText.get(node);
    const prevDone = doneText.get(node);
    if (prevOrig !== undefined && raw === prevOrig) {
        // the English original is on screen: translate it for the current language
        if (lang === 'en') {
            doneText.set(node, raw);
            return;
        }
        const out = translateText(raw);
        doneText.set(node, out);
        if (out !== raw)
            setText(node, out);
        return;
    }
    if (prevDone !== undefined && raw === prevDone)
        return; // our own translation coming back through the observer
    // the app wrote a new (English) string
    origText.set(node, raw);
    if (lang === 'en') {
        doneText.set(node, raw);
        return;
    }
    const out = translateText(raw);
    doneText.set(node, out);
    if (out !== raw)
        setText(node, out);
}

function processAttr(el, attr) {
    if (!el.getAttribute)
        return;
    let map = origAttr.get(el);
    if (!map) {
        map = new Map();
        origAttr.set(el, map);
    }
    const raw = el.getAttribute(attr);
    if (raw === null) {
        if (map.has(attr)) {
            map.delete(attr);
            map.delete(attr + '\u0000done');
        }
        return;
    }
    const prevOrig = map.get(attr);
    const prevDone = map.get(attr + '\u0000done');
    if (prevOrig !== undefined && raw === prevOrig) {
        if (lang === 'en' || skipped(el, ATTR_SKIP_SELECTOR)) {
            map.set(attr + '\u0000done', raw);
            return;
        }
        const out = translateText(raw);
        map.set(attr + '\u0000done', out);
        if (out !== raw)
            doneAttrSet(el, attr, out);
        return;
    }
    if (prevDone !== undefined && raw === prevDone)
        return; // our own translation
    if (skipped(el, ATTR_SKIP_SELECTOR))
        return;
    map.set(attr, raw);
    if (lang === 'en') {
        map.set(attr + '\u0000done', raw);
        return;
    }
    const out = translateText(raw);
    map.set(attr + '\u0000done', out);
    if (out !== raw)
        doneAttrSet(el, attr, out);
}

function doneAttrSet(el, attr, value) {
    applying = true;
    el.setAttribute(attr, value);
    applying = false;
}

function processElement(el) {
    if (!el || el.nodeType !== 1)
        return;
    for (const attr of ATTRS)
        if (el.hasAttribute(attr))
            processAttr(el, attr);
}

function walk(root) {
    if (!root)
        return;
    if (root.nodeType === 3) {
        processText(root);
        return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)
        return;
    if (root.nodeType === 1)
        processElement(root);
    const doc = root.ownerDocument ?? root;
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            if (node.nodeType === 1) {
                try {
                    if (node.matches(SKIP_SELECTOR))
                        return NodeFilter.FILTER_REJECT;
                }
                catch {
                }
            }
            return NodeFilter.FILTER_ACCEPT;
        },
    });
    let n = walker.currentNode;
    while (n) {
        if (n.nodeType === 3)
            processText(n);
        else if (n.nodeType === 1)
            processElement(n);
        n = walker.nextNode();
    }
}

function onMutations(list) {
    if (applying)
        return;
    for (const m of list) {
        if (m.type === 'childList') {
            for (const n of m.addedNodes) {
                if (n.nodeType === 3)
                    processText(n);
                else if (n.nodeType === 1)
                    walk(n);
            }
        }
        else if (m.type === 'characterData') {
            processText(m.target);
        }
        else if (m.type === 'attributes') {
            if (ATTRS.includes(m.attributeName))
                processAttr(m.target, m.attributeName);
        }
    }
}

export function getLang() {
    return lang;
}

export function setLang(next) {
    if (!LANGS.includes(next))
        next = 'en';
    if (next === lang) {
        persist();
        return;
    }
    lang = next;
    persist();
    if (typeof document !== 'undefined')
        document.documentElement.lang = lang;
    if (lang === 'en') {
        // put the original English text back everywhere
        restoreAll();
        return;
    }
    if (typeof document !== 'undefined' && document.body)
        walk(document.body);
}

function persist() {
    try {
        localStorage.setItem(STORE_KEY, lang);
    }
    catch {
    }
    try {
        window.lmx?.setLang?.(lang);
    }
    catch {
    }
    if (typeof window !== 'undefined')
        window.dispatchEvent(new CustomEvent('lmx:lang', { detail: lang }));
}

function restoreAll() {
    const root = document.body;
    if (!root)
        return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n = walker.nextNode();
    while (n) {
        const orig = origText.get(n);
        if (orig !== undefined && n.nodeValue !== orig)
            setText(n, orig);
        doneText.set(n, orig ?? n.nodeValue);
        n = walker.nextNode();
    }
    const els = root.querySelectorAll('*');
    for (const el of els) {
        const map = origAttr.get(el);
        if (!map)
            continue;
        for (const [k, v] of [...map.entries()]) {
            if (k.endsWith('\u0000done'))
                continue;
            if (el.getAttribute(k) !== v)
                doneAttrSet(el, k, v);
            map.set(k + '\u0000done', v);
        }
    }
}

function detectLang() {
    try {
        const saved = localStorage.getItem(STORE_KEY);
        if (saved && LANGS.includes(saved))
            return saved;
    }
    catch {
    }
    const nav = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
    if (nav.startsWith('fr'))
        return 'fr';
    // saved language wins on later runs even when the system locale differs
    try {
        if (localStorage.getItem(STORE_KEY) !== null)
            return 'en';
    }
    catch {
    }
    return 'en';
}

function start() {
    compile(fr);
    MAX_KEY = MAX_LEN;
    lang = detectLang();
    if (typeof document !== 'undefined')
        document.documentElement.lang = lang;
    try {
        window.lmx?.setLang?.(lang);
    }
    catch {
    }
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ATTRS,
    });
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', () => {
            if (lang !== 'en' && document.body)
                walk(document.body);
        }, { once: true });
    else if (lang !== 'en' && document.body)
        walk(document.body);
}

if (typeof document !== 'undefined')
    start();
