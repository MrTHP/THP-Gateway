"use strict";
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('lmx', {
    platform: process.platform,
    demo: process.argv.includes('--lmx-demo'),
    onboard: process.argv.includes('--lmx-onboard'),
    send: (msg) => ipcRenderer.invoke('lmx:send', msg),
    onEvent: (cb) => {
        const handler = (_e, m) => cb(m);
        ipcRenderer.on('lmx:event', handler);
        return () => {
            ipcRenderer.removeListener('lmx:event', handler);
        };
    },
    setIcon: (dataUrl) => ipcRenderer.invoke('lmx:setIcon', dataUrl),
    status: () => ipcRenderer.invoke('lmx:status'),
    downloads: () => ipcRenderer.invoke('lmx:downloads'),
    download: (action, model, variant) => ipcRenderer.invoke('lmx:download', { action, model, variant }),
    chooseModelsDir: () => ipcRenderer.invoke('lmx:chooseModelsDir'),
    reveal: (model, variant) => ipcRenderer.invoke('lmx:reveal', { model, variant }),
    setTheme: (colors) => ipcRenderer.invoke('lmx:theme', colors),
    copy: (text) => ipcRenderer.invoke('lmx:copy', text),
    skills: () => ipcRenderer.invoke('lmx:skills'),
    skillPick: () => ipcRenderer.invoke('lmx:skillPick'),
    skillImport: (p) => ipcRenderer.invoke('lmx:skillImport', p),
    skillTexts: (ids) => ipcRenderer.invoke('lmx:skillTexts', ids),
    skillRemove: (id) => ipcRenderer.invoke('lmx:skillRemove', id),
    agentSettings: (patch) => ipcRenderer.invoke('lmx:agentSettings', patch ?? null),
    chooseWorkspace: () => ipcRenderer.invoke('lmx:chooseWorkspace'),
    perf: (patch) => ipcRenderer.invoke('lmx:perf', patch ?? null),
    showAgentBrowser: () => ipcRenderer.invoke('lmx:showAgentBrowser'),
    keepAwake: (on) => ipcRenderer.invoke('lmx:keepAwake', on),
    hubSearch: (q) => ipcRenderer.invoke('lmx:hubSearch', q),
    modelRepos: (model) => ipcRenderer.invoke('lmx:modelRepos', model),
    hubRepo: (repo, model) => ipcRenderer.invoke('lmx:hubRepo', repo, model),
    hubAdd: (repo, variant, model) => ipcRenderer.invoke('lmx:hubAdd', repo, variant, model),
    lockState: () => ipcRenderer.invoke('lmx:lockState'),
    unlock: (pin) => ipcRenderer.invoke('lmx:unlock', pin),
    lockEnable: (pin, data, plain) => ipcRenderer.invoke('lmx:lockEnable', pin, data, plain),
    lsRestore: () => ipcRenderer.invoke('lmx:lsRestore'),
    version: () => ipcRenderer.invoke('lmx:version'),
    bookLoad: () => ipcRenderer.invoke('lmx:bookLoad'),
    bookSave: (text) => ipcRenderer.invoke('lmx:bookSave', text),
    bookSaveNow: (text) => ipcRenderer.sendSync('lmx:bookSaveNow', text),
    lockDisable: (pin) => ipcRenderer.invoke('lmx:lockDisable', pin),
    vaultSave: (data) => ipcRenderer.invoke('lmx:vaultSave', data),
    lockNow: () => ipcRenderer.invoke('lmx:lockNow'),
    panic: () => ipcRenderer.invoke('lmx:panic'),
    browserBounds: (r) => ipcRenderer.invoke('lmx:browserBounds', r),
    browserNav: (action, arg) => ipcRenderer.invoke('lmx:browserNav', action, arg),
    showItem: (p) => ipcRenderer.invoke('lmx:showItem', p),
    pickFiles: () => ipcRenderer.invoke('lmx:pickFiles'),
    updateCheck: () => ipcRenderer.invoke('lmx:updateCheck'),
    updateInstall: () => ipcRenderer.invoke('lmx:updateInstall'),
    setLang: (l) => ipcRenderer.invoke('lmx:setLang', l),
    blobPut: (id, data) => ipcRenderer.invoke('lmx:blobPut', id, data),
    blobGet: (id) => ipcRenderer.invoke('lmx:blobGet', id),
    blobDrop: (ids) => ipcRenderer.invoke('lmx:blobDrop', ids),
    readFiles: (paths) => ipcRenderer.invoke('lmx:readFiles', paths),
    mediaUrl: (p) => ipcRenderer.invoke('lmx:mediaUrl', p),
    videosDir: () => ipcRenderer.invoke('lmx:videosDir'),
    existing: (list) => ipcRenderer.invoke('lmx:existing', list),
    openLink: (url) => ipcRenderer.invoke('lmx:openLink', url),
    openMediaDir: (kind) => ipcRenderer.invoke('lmx:openMediaDir', kind),
    pcVoice: (cfg) => ipcRenderer.invoke('lmx:pcVoice', cfg),
    pcPermission: () => ipcRenderer.invoke('lmx:pcPermission'),
    pcPermissionAsk: (kind) => ipcRenderer.invoke('lmx:pcPermissionAsk', kind),
    videoPrefs: (p) => ipcRenderer.invoke('lmx:videoPrefs', p),
    imagesDir: () => ipcRenderer.invoke('lmx:imagesDir'),
    copyImage: (p) => ipcRenderer.invoke('lmx:copyImage', p),
    videoWorkspace: (id) => ipcRenderer.invoke('lmx:videoWorkspace', id),
    deleteVideo: (req) => ipcRenderer.invoke('lmx:deleteVideo', req),
    filePath: (f) => { try {
        return webUtils.getPathForFile(f);
    }
    catch {
        return '';
    } },
});
