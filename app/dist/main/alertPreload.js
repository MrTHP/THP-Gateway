"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld('alertx', {
    data: () => electron_1.ipcRenderer.invoke('alert:data'),
    on: (cb) => {
        electron_1.ipcRenderer.on('alert:data', (_e, a) => cb(a));
    },
    close: () => electron_1.ipcRenderer.send('alert:close'),
    open: () => electron_1.ipcRenderer.send('alert:open'),
});
