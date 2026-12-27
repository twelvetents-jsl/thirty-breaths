'use strict';

// A cup of tea measured in breaths. No camera, no clock and no page in here.
//
// Tea goes on steeping when the camera loses you, so the count can't simply
// stop. It goes on at your own last pace, and every breath filled in that way is
// marked as a guess.

const TEAS = Object.freeze([
    { name: 'Green', breaths: 30 },
    { name: 'Black', breaths: 50 },
    { name: 'Just a taste', breaths: 10 },
]);

const FIRST_PACE_MS = 4_300;     // 14 a minute, until we have seen yours
const LOST_MS = 3_000;           // no usable breathing for this long: start guessing
const SLOWEST_MS = 15_000;       // a longer gap than this is a missed breath

function createCup(target) {
    return { target, marks: [], paceMs: FIRST_PACE_MS, paced: false, startedAt: null, lastAt: null, signalAt: -Infinity, doneAt: null };
}

/** The SDK has a breathing signal it calls stable. The first one starts the cup. */
function signal(cup, at) {
    cup.signalAt = at;
    if (cup.startedAt === null) { cup.startedAt = at; cup.lastAt = at; }
}

function mark(cup, at, seen) {
    cup.marks.push({ at, seen });
    cup.lastAt = at;
    if (cup.marks.length >= cup.target) cup.doneAt = at;
}

const steeping = (cup) => cup.startedAt !== null && cup.doneAt === null;

/** One breath that was really seen. */
function breathed(cup, at) {
    if (!steeping(cup)) return;
    const gap = at - cup.lastAt;
    // Learn the pace only between two seen breaths next to each other.
    if (cup.marks.at(-1)?.seen && gap >= 1_300 && gap <= SLOWEST_MS) {
        cup.paceMs = cup.paced ? 0.7 * cup.paceMs + 0.3 * gap : gap;
        cup.paced = true;
    }
    mark(cup, at, true);
}

/** Time passing. Fills in breaths while none can be seen. */
function pass(cup, at) {
    while (steeping(cup)) {
        const wait = at - cup.signalAt > LOST_MS ? cup.paceMs : SLOWEST_MS;
        if (at - cup.lastAt < wait) return;
        mark(cup, cup.lastAt + cup.paceMs, false);
    }
}

function summary(cup, at) {
    const seen = cup.marks.filter((m) => m.seen).length;
    return {
        state: cup.startedAt === null ? 'looking' : cup.doneAt !== null ? 'done' : at - cup.signalAt > LOST_MS ? 'guessing' : 'counting',
        count: cup.marks.length, seen, guessed: cup.marks.length - seen, left: cup.target - cup.marks.length,
        seconds: cup.startedAt === null ? 0 : Math.round(((cup.doneAt ?? at) - cup.startedAt) / 1000),
    };
}

/** Next time: a tenth more or a tenth fewer, at least one breath either way. */
const adjust = (breaths, way) => Math.max(5, breaths + way * Math.max(1, Math.round(breaths / 10)));

module.exports = { TEAS, FIRST_PACE_MS, LOST_MS, SLOWEST_MS, createCup, signal, breathed, pass, summary, adjust };