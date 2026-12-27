'use strict';

// Set-up, for whoever installs the screen: the API key and which camera to use.

const { h, setText } = require('./dom');

function createSetup({ onChange }) {
    const keyField = h('input', { type: 'password', class: 'field', id: 'key', autocomplete: 'off', spellcheck: 'false' });
    const keyState = h('p', { role: 'status' });
    const cameras = h('select', { class: 'field', id: 'camera' });
    const el = h('dialog', { class: 'setup', 'aria-labelledby': 'setup-title' },
        h('h2', { id: 'setup-title' }, 'Set up the camera'),
        h('label', { for: 'key' }, 'SmartSpectra API key'), keyField, keyState,
        h('label', { for: 'camera' }, 'Camera'), cameras,
        h('p', { class: 'caption' }, 'The key is encrypted by the operating system and stays on this computer.'),
        h('div', { class: 'row' },
            h('button', { class: 'btn main', onclick: save }, 'Save'),
            h('button', { class: 'btn', onclick: forget }, 'Forget the key'),
            h('button', { class: 'btn', onclick: () => el.close() }, 'Close')));

    async function open() {
        await refresh();
        el.showModal();
    }

    async function refresh() {
        const settings = await window.signalApp.readSettings();
        keyField.value = '';
        keyField.disabled = settings.keySource === 'environment';
        setText(keyState, settings.keySource ? `A key is in place (${settings.keySource}).` : 'No key yet. You get one at physiology.presagetech.com.');
        // Listing the cameras does not turn any of them on.
        const found = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
        cameras.replaceChildren(...found.map((d) => h('option', { value: d.label, selected: d.label === settings.cameraLabel }, d.label || 'Camera')));
        if (!found.length) cameras.append(h('option', { value: '' }, 'No camera found'));
        onChange(settings);
    }

    async function save() {
        if (keyField.value.trim()) await window.signalApp.saveKey(keyField.value);
        if (cameras.value) await window.signalApp.saveCamera(cameras.value);
        await refresh();
    }

    async function forget() {
        await window.signalApp.saveKey('');
        await refresh();
    }

    return { el, open };
}

module.exports = { createSetup };
