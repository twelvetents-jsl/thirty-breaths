'use strict';

// Finds single breaths in the SDK's chest movement line.
//
// The line has no fixed scale: it depends on the person, the light and the
// distance. So everything here is relative to how far this person's own chest
// has moved lately.

const WINDOW_MS = 12_000;
const HALF_LIFE_MS = 20_000;     // how fast "how far it usually moves" is forgotten
const TURN = 0.2;                // a turn back by this share of it is a new direction
const MIN_GAP_MS = 1_300;        // nobody here is breathing faster than 46 a minute
const FLOW_MS = 400;

function createBreath() {
    return { value: null, seen: [], span: 0, spanAt: null, level: 0, flow: 0, direction: 0, edge: null, breaths: 0, countedAt: -Infinity, wentOut: false };
}

/** One sample. Returns 'in' or 'out' when the chest changes direction, else null. */
function feed(b, raw, at) {
    b.value = b.value === null ? raw : b.value + 0.3 * (raw - b.value);
    b.seen.push({ value: b.value, at });
    while (at - b.seen[0].at > WINDOW_MS) b.seen.shift();

    let low = Infinity;
    let high = -Infinity;
    for (const s of b.seen) { low = Math.min(low, s.value); high = Math.max(high, s.value); }
    const faded = b.spanAt === null ? 0 : b.span * 0.5 ** ((at - b.spanAt) / HALF_LIFE_MS);
    b.span = Math.max(high - low, faded);    // so that a held breath doesn't turn noise into breathing
    b.spanAt = at;
    if (!b.span) return null;

    b.level = Math.min(1, Math.max(0, (b.value - low) / b.span));
    const before = b.seen.find((s) => at - s.at <= FLOW_MS);
    // Not in the first second, when hardly anything has been seen to compare with.
    if (at - b.seen[0].at < 1_000) b.flow = 0;
    else if (at - before.at >= FLOW_MS / 2) b.flow = Math.abs(b.value - before.value) / b.span / ((at - before.at) / 1000);

    if (b.edge === null) b.edge = b.value;
    if (b.direction === 0) {
        if (Math.abs(b.value - b.edge) < TURN * b.span || at - b.seen[0].at < 1_000) return null;
        b.direction = Math.sign(b.value - b.edge);
        b.edge = b.value;
        return b.direction > 0 ? 'in' : 'out';
    }
    if ((b.value - b.edge) * b.direction > 0) { b.edge = b.value; return null; }
    if (Math.abs(b.value - b.edge) < TURN * b.span) return null;

    b.direction = -b.direction;
    b.edge = b.value;
    if (b.direction < 0) { b.wentOut = true; return 'out'; }
    if (b.wentOut && at - b.countedAt >= MIN_GAP_MS) {     // out, and in again: that was one
        b.breaths += 1;
        b.countedAt = at;
        b.wentOut = false;
    }
    return 'in';
}

module.exports = { createBreath, feed, MIN_GAP_MS };