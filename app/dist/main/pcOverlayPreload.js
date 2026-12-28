"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld('pcx', {
    state: () => electron_1.ipcRenderer.invoke('pcx:state'),
    on: (cb) => {
        electron_1.ipcRenderer.on('pcx:state', (_e, s) => cb(s));
    },
    onCaption: (cb) => {
        electron_1.ipcRenderer.on('pcx:caption', (_e, c) => cb(c));
    },
    stop: () => electron_1.ipcRenderer.send('pcx:stop'),
    end: () => electron_1.ipcRenderer.send('pcx:end'),
    newInstruction: () => electron_1.ipcRenderer.send('pcx:new'),
    hit: (on) => electron_1.ipcRenderer.send('pcx:hit', on),
    drag: (dx, dy) => electron_1.ipcRenderer.send('pcx:drag', dx, dy),
    speech: () => electron_1.ipcRenderer.send('pcx:speech'),
    early: (pcm, n) => electron_1.ipcRenderer.send('pcx:early', pcm, n),
    commit: (n) => electron_1.ipcRenderer.send('pcx:commit', n),
});
