'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createCup, signal, breathed, pass, summary, adjust, FIRST_PACE_MS } = require('../src/core/cup');

/** A person breathing every `every` ms while the camera sees them. */
function sit(cup, from, to, every) {
    for (let at = from; at < to; at += 100) {
        signal(cup, at);
        if (at > from && (at - from) % every === 0) breathed(cup, at);
        pass(cup, at);
    }
}
const gone = (cup, from, to) => { for (let at = from; at < to; at += 100) pass(cup, at); };

test('nothing is counted before the first signal', () => {
    const cup = createCup(10);
    gone(cup, 0, 60_000);
    breathed(cup, 60_000);
    assert.strictEqual(summary(cup, 60_000).count, 0);
    assert.strictEqual(summary(cup, 60_000).state, 'looking');
});

test('ten seen breaths make a ten-breath cup', () => {
    const cup = createCup(10);
    sit(cup, 0, 45_000, 4_000);
    const s = summary(cup, 45_000);
    assert.deepStrictEqual([s.state, s.seen, s.guessed, s.seconds], ['done', 10, 0, 40]);
});

test('while you are away it goes on at your pace, and says so', () => {
    const cup = createCup(30);
    sit(cup, 0, 24_100, 6_000);                     // four breaths, six seconds each
    gone(cup, 24_100, 54_200);
    const s = summary(cup, 54_200);
    assert.strictEqual(s.state, 'guessing');
    assert.deepStrictEqual([s.seen, s.guessed], [4, 5]);
});

test('away before any pace is known, it uses 14 a minute', () => {
    const cup = createCup(30);
    signal(cup, 0);
    gone(cup, 0, 60_100);
    assert.strictEqual(summary(cup, 60_100).guessed, Math.floor(60_000 / FIRST_PACE_MS));
});

test('coming back goes on counting real breaths', () => {
    const cup = createCup(30);
    sit(cup, 0, 20_100, 4_000);
    gone(cup, 20_100, 32_100);
    const before = summary(cup, 32_100);
    sit(cup, 32_100, 44_200, 4_000);
    const after = summary(cup, 44_200);
    assert.strictEqual(after.state, 'counting');
    assert.strictEqual(after.seen, before.seen + 3);
    assert.ok(after.guessed - before.guessed <= 1);
});

test('a finished cup stays finished', () => {
    const cup = createCup(5);
    sit(cup, 0, 60_000, 4_000);
    assert.strictEqual(summary(cup, 60_000).count, 5);
    assert.strictEqual(summary(cup, 60_000).seconds, 20);
});

test('stronger and weaker', () => {
    assert.deepStrictEqual([adjust(30, 1), adjust(30, -1), adjust(5, -1), adjust(5, 1)], [33, 27, 5, 6]);
});