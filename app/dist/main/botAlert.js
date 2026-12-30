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
exports.BotAlerts = void 0;
const electron_1 = require("electron");
const path = __importStar(require("node:path"));
class BotAlerts {
    origin;
    open;
    line = [];
    win = null;
    constructor(origin, open) {
        this.origin = origin;
        this.open = open;
        const mine = (e) => !!this.win && e.sender === this.win.webContents;
        electron_1.ipcMain.handle('alert:data', (e) => (mine(e) ? { ...this.line[0], more: this.line.length - 1 } : null));
        electron_1.ipcMain.on('alert:close', (e) => mine(e) && this.next());
        electron_1.ipcMain.on('alert:open', (e) => {
            if (!mine(e))
                return;
            const a = this.line[0];
            this.next();
            if (a)
                this.open(a.id);
        });
    }
    show(a) {
        this.line.push(a);
        if (this.win) {
            this.win.webContents.send('alert:data', { ...this.line[0], more: this.line.length - 1 });
            return;
        }
        const area = electron_1.screen.getDisplayNearestPoint(electron_1.screen.getCursorScreenPoint()).bounds;
        const win = new electron_1.BrowserWindow({
            ...area, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, thickFrame: false, alwaysOnTop: true, show: false, title: 'MaxxBot',
            ...(process.platform === 'darwin' ? { type: 'panel', enableLargerThanScreen: true } : {}),
            webPreferences: { preload: path.join(__dirname, 'alertPreload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: false, spellcheck: false, backgroundThrottling: false },
        });
        this.win = win;
        win.setAlwaysOnTop(true, 'screen-saver');
        if (process.platform === 'darwin')
            win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        win.on('page-title-updated', (e) => e.preventDefault());
        win.once('ready-to-show', () => {
            win.setBounds(area);
            win.show();
            win.focus();
        });
        electron_1.globalShortcut.register('Escape', () => this.next());
        win.on('closed', () => {
            electron_1.globalShortcut.unregister('Escape');
            this.win = null;
        });
        void win.loadURL(`${this.origin}/alert.html`);
    }
    next() {
        this.line.shift();
        if (!this.win)
            return;
        if (this.line.length)
            this.win.webContents.send('alert:data', { ...this.line[0], more: this.line.length - 1 });
        else
            this.win.destroy();
    }
    clear() {
        this.line = [];
        this.win?.destroy();
    }
}
exports.BotAlerts = BotAlerts;
