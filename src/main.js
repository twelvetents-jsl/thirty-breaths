'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, Menu, ipcMain, safeStorage, session } = require('electron');

const SIMULATE = process.argv.includes('--simulate');
const NAME = require('../package.json').productName;
const PAGE = path.join(__dirname, 'index.html');

// ---- What this app keeps on disk: an API key (encrypted) and a camera name ----

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function readSettings() {
    try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; }
}

function writeSettings(change) {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify({ ...readSettings(), ...change }, null, 2));
}

let keyThisRunOnly = '';

function readKey() {
    const fromEnv = process.env.SMARTSPECTRA_API_KEY?.trim();
    if (fromEnv) return { key: fromEnv, source: 'environment' };
    if (keyThisRunOnly) return { key: keyThisRunOnly, source: 'this run only' };
    const saved = readSettings().apiKey;
    if (!saved) return { key: '', source: null };
    try {
        return { key: safeStorage.decryptString(Buffer.from(saved, 'base64')), source: 'saved on this computer' };
    } catch {
        return { key: '', source: null };
    }
}

ipcMain.handle('settings:read', () => {
    if (SIMULATE) return { simulate: true };
    const { key, source } = readKey();
    return { simulate: false, apiKey: key, keySource: source, cameraLabel: readSettings().cameraLabel ?? '' };
});

ipcMain.handle('settings:save-key', (_event, key) => {
    const clean = String(key).trim();
    if (!clean) {
        keyThisRunOnly = '';
        writeSettings({ apiKey: undefined });
    } else if (safeStorage.isEncryptionAvailable()) {
        writeSettings({ apiKey: safeStorage.encryptString(clean).toString('base64') });
    } else {
        keyThisRunOnly = clean;   // never written down in the clear
    }
    return readKey().source;
});

ipcMain.handle('settings:save-camera', (_event, label) => writeSettings({ cameraLabel: String(label) }));

// ---- Window ----

function parkOffScreen(win) {
    win.setPosition(-6000, 0);
    win.showInactive();
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1400,
        height: 900,
        useContentSize: true,
        minWidth: 1100,
        minHeight: 720,
        show: !process.argv.includes('--hidden'),
        backgroundColor: '#ffffff',
        title: SIMULATE ? `${NAME}: SIMULATED SIGNALS` : NAME,
        webPreferences: {
            preload: path.join(__dirname, '..', 'dist', 'preload.js'),
            contextIsolation: true,
            sandbox: true,
            nodeIntegration: false,
            backgroundThrottling: false,
        },
    });

    // The SDK runs in this process; the page talks to it over the SDK's own
    // bridge. Simulate mode never loads it.
    if (!SIMULATE) require('@smartspectra/node-sdk/main').bindSmartSpectraIpc(win);

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    win.webContents.on('before-input-event', (event, input) => {
        if (input.type === 'keyDown' && input.key === 'F11') {
            win.setFullScreen(!win.isFullScreen());
            event.preventDefault();
        }
    });
    win.loadFile(PAGE);
    if (process.argv.includes('--hidden')) parkOffScreen(win);      // for automated checks
    return win;
}

// The camera, only for our own page, never the microphone, and not at all when
// signals are simulated.
function cameraOnly(permission, url, types) {
    return !SIMULATE && permission === 'media' && url.startsWith('file://')
        && types.length > 0 && types.every((t) => t === 'video');
}

app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((wc, permission, allow, details) => {
        allow(cameraOnly(permission, details.requestingUrl || wc.getURL(), details.mediaTypes ?? []));
    });
    session.defaultSession.setPermissionCheckHandler((_wc, permission, origin, details) =>
        cameraOnly(permission, details.requestingUrl || origin, [details.mediaType]));

    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

app.on('window-all-closed', () => app.quit());

module.exports = { createWindow };
