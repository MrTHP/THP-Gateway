"use strict";
const electronApi = require('electron');
electronApi.contextBridge.exposeInMainWorld('lmxv', {
    job: () => electronApi.ipcRenderer.invoke('lmxv:job'),
    read: (name) => electronApi.ipcRenderer.invoke('lmxv:read', name),
    speak: (lines) => electronApi.ipcRenderer.invoke('lmxv:speak', { lines }),
    frame: (i) => electronApi.ipcRenderer.invoke('lmxv:frame', i),
    progress: (p) => electronApi.ipcRenderer.send('lmxv:progress', p),
    done: (r) => electronApi.ipcRenderer.invoke('lmxv:done', r),
});
