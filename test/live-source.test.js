'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createLiveSource, MetricType } = require('../src/live-source');

const settle = () => new Promise((resolve) => setImmediate(resolve));

function setUp(metrics, { failFirst = null } = {}) {
    const made = [];
    class Sdk {
        constructor(options) { this.options = options; this.on = (name, fn) => { this[`on_${name}`] = fn; }; made.push(this); }
        useMediaStream(stream) { this.stream = stream; }
        async start() { if (failFirst && made.length === 1) throw Object.assign(new Error('no'), { code: failFirst }); }
        destroy() { this.destroyed = true; }
    }
    const track = { stopped: false, stop() { this.stopped = true; }, addEventListener() {} };
    const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
    const said = [];
    const asked = [];
    const source = createLiveSource({
        metrics, apiKey: 'k', cameraLabel: '', Sdk,
        media: { getUserMedia: async (c) => { asked.push(c); return stream; }, enumerateDevices: async () => [] },
        handlers: { onStream() {}, onMetrics() {}, onValidation() {}, onNoTalking: () => said.push('no talking'), onLost: (why) => said.push(why) },
    });
    return { source, made, said, asked, track };
}

test('asks for exactly the listed metrics, no telemetry and no microphone', async () => {
    const s = setUp([MetricType.TALKING, MetricType.PULSE_RATE]);
    await s.source.start();
    assert.deepStrictEqual(s.made[0].options.requestedMetrics, [MetricType.TALKING, MetricType.PULSE_RATE]);
    assert.strictEqual(s.made[0].options.enableTelemetry, false);
    assert.strictEqual(s.asked[0].audio, false);
});

test('goes on without talking when the key does not include it', async () => {
    const s = setUp([MetricType.TALKING, MetricType.PULSE_RATE], { failFirst: 13 });
    await s.source.start();
    assert.deepStrictEqual(s.said, ['no talking']);
    assert.deepStrictEqual(s.made[1].options.requestedMetrics, [MetricType.PULSE_RATE]);
});

test('a refused key turns the camera off and says why', async () => {
    const s = setUp([MetricType.PULSE_RATE], { failFirst: 2 });
    await s.source.start();
    await settle();
    assert.strictEqual(s.track.stopped, true);
    assert.match(s.said[0], /key was not accepted/);
});

test('stopping releases the camera and the SDK', async () => {
    const s = setUp([MetricType.PULSE_RATE]);
    await s.source.start();
    s.source.stop();
    assert.ok(s.track.stopped && s.made[0].destroyed);
});