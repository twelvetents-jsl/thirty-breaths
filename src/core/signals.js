'use strict';

// Turns what SmartSpectra sends into the few facts the session cares about:
//   "a good pulse sample just arrived", "a good breathing sample just arrived",
//   "they are talking", "a face is in view", "nobody is in view".
//
// Input is the decoded Metrics message (see @smartspectra/node-sdk/messages)
// and the validation codes from the SDK's 'validationStatus' event. The same
// code runs for live and simulated signals.

// ValidationCode values, copied from @smartspectra/node-sdk (js/constants.js)
// so this file stays free of the SDK. test/signals.test.js checks they match.
const NO_FACE = 1;
// These describe the picture, not whether somebody is in it.
const SAYS_NOTHING_ABOUT_FACES = new Set([5, 6, 10, 11]); // dark, bright, tuning, frame rate
const TWO_FACES = 2;

const TALK_WINDOW_MS = 1_000;
const TRACE_POINTS = 240;
const TRACE_GAP_MS = 2_000;      // after a longer gap, start a new line
const FACE_LOST_MS = 1_500;      // the SDK keeps saying the picture is fine when somebody walks out,
                                // but its talking samples stop at once
const CURRENT_MS = 4_000;        // a reading older than this is not a reading any more

function createSignals() {
    return {
        pulse: null,        // { value, confidence, stable, at }
        breathing: null,    // same shape
        talking: false,
        talkingMissing: false,   // the SDK had to start without it
        faceSeen: null,
        faceAt: null,       // when the last talking sample came: those need a face
        twoFaces: false,
        hint: '',
        code: null,
        trace: [],          // chest movement, arbitrary units, newest last
        traceAt: 0,
        talkSamples: [],    // [{ detected, at }]
        fresh: [],          // chest samples nobody has used yet: { value, stable, at }
    };
}

const last = (list) => (list && list.length ? list[list.length - 1] : null);
const anyStable = (list) => !!list && list.some((m) => m.stable);

/**
 * One 'metrics' event. The SDK sends only what is new since the last one, so
 * any field may be empty. Returns the session events it gives rise to.
 */
function readMetrics(sig, metrics, at) {
    const events = [];

    // Pulse rate: a new value about once per heartbeat. `stable` is the SDK's
    // own verdict (confidence of 40 or more).
    const pulse = last(metrics.cardio?.pulseRate);
    if (pulse) {
        sig.pulse = { value: pulse.value, confidence: pulse.confidence, stable: !!pulse.stable, at };
        if (anyStable(metrics.cardio.pulseRate)) events.push({ type: 'live', kind: 'pulse', at });
    }

    // Breathing rate: a new value about once per breath. The chest trace comes
    // with nearly every frame and carries the rate's `stable` flag, so it can
    // hold the session between breaths.
    const rate = last(metrics.breathing?.rate);
    if (rate) sig.breathing = { value: rate.value, confidence: rate.confidence, stable: !!rate.stable, at };
    const chest = metrics.breathing?.upperTrace;
    if (chest?.length) {
        const before = at - sig.traceAt > TRACE_GAP_MS ? [] : sig.trace;
        sig.trace = [...before, ...chest.map((m) => m.value)].slice(-TRACE_POINTS);
        sig.traceAt = at;
        sig.fresh.push(...chest.map((m) => ({ value: m.value, stable: !!m.stable, at })));
        if (sig.fresh.length > 600) sig.fresh.splice(0, sig.fresh.length - 600);
        if (sig.breathing) sig.breathing.at = at;
    }
    if (anyStable(metrics.breathing?.rate) || anyStable(chest)) events.push({ type: 'live', kind: 'breathing', at });

    // Talking: a yes/no per frame. One stray "yes" must not silence the voice,
    // so at least half of the last second has to agree.
    if (metrics.face?.talking?.length) sig.faceAt = at;
    for (const m of metrics.face?.talking ?? []) sig.talkSamples.push({ detected: !!m.detected, at });
    while (sig.talkSamples.length && at - sig.talkSamples[0].at > TALK_WINDOW_MS) sig.talkSamples.shift();
    const yes = sig.talkSamples.filter((m) => m.detected).length;
    sig.talking = yes >= 2 && yes / sig.talkSamples.length >= 0.5;
    if (sig.talking) events.push({ type: 'live', kind: 'talking', at });

    return events;
}

/** One 'validationStatus' event. */
function readValidation(sig, code, hint, at) {
    sig.code = code;
    sig.hint = hint || '';
    sig.twoFaces = code === TWO_FACES;
    if (SAYS_NOTHING_ABOUT_FACES.has(code)) return [];
    const gone = sig.faceAt !== null && at - sig.faceAt > FACE_LOST_MS;
    sig.faceSeen = code !== NO_FACE && !gone;
    if (!sig.faceSeen) {
        sig.talking = false;
        sig.talkSamples = [];
    }
    return [{ type: 'face', seen: sig.faceSeen, at }];
}

/** The latest reading of a kind, or null if it is old or nobody is there. */
function current(sig, kind, at) {
    const reading = sig[kind];
    return reading && sig.faceSeen !== false && at - reading.at < CURRENT_MS ? reading : null;
}

/** The chest line while it is moving. Nothing once it stops, or nobody is there. */
function chestLine(sig, at) {
    return sig.faceSeen !== false && at - sig.traceAt <= TRACE_GAP_MS ? sig.trace : [];
}

module.exports = {
    createSignals, readMetrics, readValidation, current, chestLine,
    NO_FACE, TWO_FACES, SAYS_NOTHING_ABOUT_FACES, TRACE_POINTS,
};
