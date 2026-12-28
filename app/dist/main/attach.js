"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.readAttachment = readAttachment;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const docs_js_1 = require("./docs.js");
const DOC = new Set(['.pdf', '.docx', '.xlsx', '.xlsm', '.pptx', '.odt']);
const IMG = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp' };
const IMG_MAX = 25 << 20;
const FILE_MAX = 64 << 20;
function looksText(buf) {
    const n = Math.min(buf.length, 16384);
    let odd = 0;
    for (let i = 0; i < n; i++) {
        const b = buf[i];
        if (b === 0)
            return false;
        if (b < 9 || (b > 13 && b < 32 && b !== 27))
            odd++;
    }
    return odd <= n / 100;
}
function readAttachment(file) {
    const name = path.basename(file);
    let st;
    try {
        st = fs.statSync(file);
    }
    catch {
        return { name, path: file, kind: 'other', size: 0, error: 'File not found' };
    }
    if (!st.isFile())
        return { name, path: file, kind: 'other', size: 0, error: 'Folders cannot be attached' };
    const ext = path.extname(file).toLowerCase();
    const base = { name, path: file, size: st.size };
    if (IMG[ext]) {
        if (st.size > IMG_MAX)
            return { ...base, kind: 'image', error: 'Image is larger than 25 MB' };
        return { ...base, kind: 'image', data: `data:${IMG[ext]};base64,${fs.readFileSync(file).toString('base64')}` };
    }
    if (st.size > FILE_MAX)
        return { ...base, kind: 'other', error: 'Too large to read (over 64 MB)' };
    if (DOC.has(ext)) {
        const t = (0, docs_js_1.docPlainText)(file);
        if (!t)
            return { ...base, kind: 'doc', error: 'No readable text found in this file' };
        return { ...base, kind: 'doc', text: t };
    }
    const buf = fs.readFileSync(file);
    if (!looksText(buf))
        return { ...base, kind: 'other' };
    let t = buf.toString('utf8');
    if (t.charCodeAt(0) === 0xfeff)
        t = t.slice(1);
    return { ...base, kind: 'text', text: t.replace(/\r\n/g, '\n') };
}
