"use strict";
// Tiny localisation helper for the Electron main process (dialogs, native UI).
// The French strings live in ui/locales/fr.json, shared with the renderer.
const fs = require('node:fs');
const path = require('node:path');
let lang = 'en';
let dict = {};
function load() {
    try {
        dict = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'locales', 'fr.json'), 'utf8'));
    }
    catch {
        dict = {};
    }
}
function setLang(next) {
    lang = next === 'fr' ? 'fr' : 'en';
}
function getLang() {
    return lang;
}
function tr(text) {
    if (lang !== 'fr' || typeof text !== 'string')
        return text;
    const hit = Object.prototype.hasOwnProperty.call(dict, text) ? dict[text] : undefined;
    return typeof hit === 'string' ? hit : text;
}
module.exports = { load, setLang, getLang, tr };
