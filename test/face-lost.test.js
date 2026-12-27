'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createSignals, readMetrics, readValidation } = require('../src/core/signals');

// Recorded behaviour of the SDK: validation stays 0 ("fine") after somebody has
// walked out of the picture, while the talking samples stop.
test('nobody is in view once the talking samples stop, whatever the validation says', () => {
    const sig = createSignals();
    for (let at = 0; at < 5_000; at += 33) {
        readMetrics(sig, { face: { talking: [{ detected: false }] } }, at);
        readValidation(sig, 0, '', at);
    }
    assert.strictEqual(sig.faceSeen, true);
    for (let at = 5_000; at < 7_000; at += 33) readValidation(sig, 0, '', at);
    assert.strictEqual(sig.faceSeen, false);
    readMetrics(sig, { face: { talking: [{ detected: false }] } }, 7_000);
    readValidation(sig, 0, '', 7_001);
    assert.strictEqual(sig.faceSeen, true);
});

test('without the talking signal, the validation is all there is', () => {
    const sig = createSignals();
    readValidation(sig, 0, '', 60_000);
    assert.strictEqual(sig.faceSeen, true);
});