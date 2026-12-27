'use strict';

// Made-up signals, for developing and testing without a camera or an API key.
//
// This only runs in the separate simulate mode (`npm run simulate`), where the
// main process refuses every camera request and never loads the SDK. The word
// SIMULATED is on the window title, the banner, the strip and the side panel.
//
// It emits the same shape that decodeMetrics() returns, so everything after
// this file is the code that runs live.

const FRAME_MS = 50;
const PULSE_WARMUP_MS = 3_000;       // the real SDK needs about 12 s
const BREATHING_WARMUP_MS = 6_000;   // and 30 s

function createSimulatedSource({ handlers }) {
    const sim = {
        present: true, talking: false, raised: false, second: false,
        dropoutUntil: 0, since: null, nextFrame: null, nextBeat: 0, nextBreath: 0, code: null,
    };

    function validation(code, hint) {
        if (sim.code === code) return;
        sim.code = code;
        handlers.onValidation(code, hint);
    }

    function frame(at) {
        if (!sim.present || at < sim.dropoutUntil) {
            if (!sim.present) sim.since = null;
            validation(1, 'No face found');
            return;
        }
        if (sim.second) {
            validation(2, 'More than one face found');
            return;
        }
        validation(0, 'OK');
        if (sim.since === null) sim.since = at;

        const age = at - sim.since;
        const bpm = sim.raised ? 92 : 68;
        const rpm = sim.raised ? 19 : 14;
        const phase = (at / 60_000) * rpm * 2 * Math.PI;
        const breathingReady = age >= BREATHING_WARMUP_MS && !sim.talking;
        const metrics = {
            breathing: { upperTrace: [{ value: Math.sin(phase) + 0.18 * Math.sin(2 * phase + 0.6), stable: breathingReady }], rate: [] },
            cardio: { pulseRate: [] },
            face: { talking: [{ detected: sim.talking && Math.sin(at / 90) > -0.7, stable: true }] },
        };
        if (age >= PULSE_WARMUP_MS && at >= sim.nextBeat) {
            sim.nextBeat = at + 60_000 / bpm;
            metrics.cardio.pulseRate.push({ value: bpm + 1.5 * Math.sin(at / 4_000), confidence: 78, stable: true });
        }
        if (at >= sim.nextBreath) {
            sim.nextBreath = at + 60_000 / rpm;
            metrics.breathing.rate.push({ value: rpm + 0.4 * Math.sin(at / 7_000), confidence: breathingReady ? 66 : 0, stable: breathingReady });
        }
        handlers.onMetrics(metrics);
    }

    return {
        kind: 'simulated',
        start: async () => {},
        stop: () => { sim.nextFrame = null; },
        /** Called by the app's clock. Emits every frame due up to `at`. */
        advance(at) {
            if (sim.nextFrame === null) sim.nextFrame = at;
            while (sim.nextFrame <= at) {
                frame(sim.nextFrame);
                sim.nextFrame += FRAME_MS;
            }
        },
        toggle(what, at) {
            if (what === 'dropout') sim.dropoutUntil = at + 2_000;
            else sim[what] = !sim[what];
        },
        state: () => ({ ...sim }),
    };
}

module.exports = { createSimulatedSource };
