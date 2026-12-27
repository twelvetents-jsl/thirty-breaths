'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Presage's bridge between the page and the SDK in the main process.
require('@smartspectra/node-sdk/preload');

contextBridge.exposeInMainWorld('signalApp', {
    readSettings: () => ipcRenderer.invoke('settings:read'),
    saveKey: (key) => ipcRenderer.invoke('settings:save-key', key),
    saveCamera: (label) => ipcRenderer.invoke('settings:save-camera', label),
});
