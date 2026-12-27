'use strict';

// The banner across the top of simulate mode. It cannot be closed.

const { h } = require('./dom');

const KEYS = [
    ['F2', 'present', 'Walk away'],
    ['F3', 'talking', 'Talk'],
    ['F4', 'dropout', '2 s dropout'],
    ['F6', 'raised', 'Pulse up'],
    ['F7', 'second', 'Second person'],
];

function createSimBar({ toggle, skip }) {
    const key = (name, label, onclick) => h('button', { class: 'sim-key', 'aria-keyshortcuts': name, onclick }, h('kbd', {}, name), label);
    const buttons = Object.fromEntries(KEYS.map(([name, what, label]) => [what, key(name, label, () => toggle(what))]));
    const el = h('div', { class: 'sim-bar', role: 'region', 'aria-label': 'Simulated signals' },
        h('p', {}, h('strong', {}, 'SIMULATED SIGNALS'), ' No camera, no real person.'),
        h('div', { class: 'sim-keys' }, Object.values(buttons), key('F8', 'Skip 30 s', () => skip(30_000))));

    window.addEventListener('keydown', (e) => {
        const hit = KEYS.find(([name]) => name === e.key);
        if (hit) toggle(hit[1]);
        else if (e.key === 'F8') skip(30_000);
        else return;
        e.preventDefault();
    });

    return {
        el,
        update(state) {
            buttons.present.classList.toggle('on', !state.present);
            for (const what of ['talking', 'raised', 'second']) buttons[what].classList.toggle('on', state[what]);
        },
    };
}

module.exports = { createSimBar };
