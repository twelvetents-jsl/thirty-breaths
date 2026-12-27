'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createBreath, feed } = require('../src/core/breath');

/** A chest line at 25 samples a second. */
function breathe({ perMinute, seconds, size = 1, noise = 0, drift = 0, from = createBreath(), start = 0 }) {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    for (let at = start; at < start + seconds * 1000; at += 40) {
        feed(from, size * Math.sin((at / 60_000) * perMinute * 2 * Math.PI) + noise * size * random() + (drift * at) / 1000, at);
    }
    return from;
}

for (const perMinute of [6, 10, 14, 20, 28]) {
    test(`counts ${perMinute} a minute to within one breath`, () => {
        const b = breathe({ perMinute, seconds: 60, noise: 0.15 });
        assert.ok(Math.abs(b.breaths - perMinute) <= 1, `counted ${b.breaths}`);
    });
}

test('the size of the line makes no difference', () => {
    const small = breathe({ perMinute: 14, seconds: 60, size: 0.002 }).breaths;
    assert.strictEqual(small, breathe({ perMinute: 14, seconds: 60, size: 500 }).breaths);
});

test('a slowly sliding line is still counted', () => {
    const b = breathe({ perMinute: 14, seconds: 60, drift: 0.05 });
    assert.ok(Math.abs(b.breaths - 14) <= 1, `counted ${b.breaths}`);
});

test('several samples can arrive at the same moment', () => {
    const b = createBreath();
    let peak = 0;
    for (let at = 0; at < 60_000; at += 200) {
        for (let i = 0; i < 5; i++) feed(b, Math.sin(((at + i * 40) / 60_000) * 14 * 2 * Math.PI), at);
        assert.ok(Number.isFinite(b.flow));
        peak = Math.max(peak, b.flow);
    }
    assert.ok(Math.abs(b.breaths - 14) <= 1);
    assert.ok(peak < 3, `flow ${peak}`);
});

test('noise on a held breath is not breathing', () => {
    const b = breathe({ perMinute: 14, seconds: 30 });
    const before = b.breaths;
    for (let at = 30_000; at < 50_000; at += 40) feed(b, 0.04 * Math.sin(at / 150), at);
    assert.ok(b.breaths - before <= 1);
});