'use strict';

// Everything around the app itself: asking for the camera, starting and stopping
// the SDK, the preview, the readings beside it, and simulate mode.

const { h, setText } = require('./dom');
const { createSignals, readMetrics, readValidation, current, chestLine } = require('./core/signals');
const { createLiveSource, MetricType } = require('./live-source');
const { createSimulatedSource } = require('./simulated-source');
const { createSimBar } = require('./sim-bar');
const { createSetup } = require('./setup');
const { drawTrace } = require('./trace');

/**
 * @param {object} app
 *   title, lead            for the start screen
 *   facts                  [[heading, text]] what happens to the picture and the numbers
 *   withoutCamera          label of the button that starts without a camera
 *   metrics                SDK metric names, e.g. ['PULSE_RATE']
 *   line                   colour of the chest line
 *   screen                 { el, start(at, how), tick(at, signals), stop() }
 */
function run(app) {
    const screen = app.screen;
    let signals = createSignals();
    let source = null;
    let settings = {};
    let simBar = null;
    let skew = 0;                       // simulate mode can skip ahead
    const now = () => performance.now() + skew;

    const say = h('p', { class: 'problem', role: 'status' });
    const setup = createSetup({ onChange: (s) => { settings = s; ready(); } });
    const go = h('button', { class: 'btn main', onclick: () => begin('camera') }, "I'm 18 or over. Turn the camera on");
    const start = h('main', { class: 'start' },
        h('h1', {}, app.title), h('p', { class: 'lead' }, app.lead),
        h('div', { class: 'row' }, go,
            h('button', { class: 'btn', onclick: () => begin('none') }, app.withoutCamera)),
        say,
        h('dl', { class: 'facts' }, app.facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
        h('button', { class: 'link', onclick: () => setup.open() }, 'Set up the camera'));

    const video = h('video', { muted: true, playsinline: true, 'aria-label': 'Your camera picture' });
    video.muted = true;
    const noPicture = h('p', { class: 'no-picture' }, 'Simulated: no camera');
    const cells = {};
    const cell = (key, label) => {
        cells[key] = { value: h('dd', {}, '-'), note: h('dd', { class: 'note' }) };
        return h('div', { class: 'cell' }, h('dt', {}, label), cells[key].value, cells[key].note);
    };
    const chest = h('canvas', { class: 'chest', role: 'img', 'aria-label': 'Chest movement' });
    const has = (name) => app.metrics.includes(name);
    const origin = h('p', { class: 'caption' }, '');
    const hide = h('button', { class: 'link', 'aria-pressed': 'false', onclick: () => {
        const off = video.classList.toggle('covered');
        hide.setAttribute('aria-pressed', String(off));
        setText(hide, off ? 'Show my picture' : 'Hide my picture');
    } }, 'Hide my picture');
    const panel = h('aside', { class: 'panel', 'aria-label': 'What the camera reads' },
        h('div', { class: 'picture' }, video, noPicture), hide,
        h('dl', { class: 'cells' },
            has('PULSE_RATE') && cell('pulse', 'Pulse'),
            has('BREATHING_RATE') && cell('breathing', 'Breathing'),
            has('TALKING') && cell('talking', 'Talking'),
            cell('view', 'In view')),
        has('CHEST_BREATHING') && chest,
        origin,
        h('button', { class: 'btn stop', onclick: () => end() }, 'Turn the camera off'));
    const stage = h('div', { class: 'stage', hidden: true }, screen.el, panel);
    document.body.append(start, stage, setup.el);

    function ready() {
        const live = settings.simulate || settings.keySource;
        go.disabled = !live;
        if (!live) setText(say, 'An API key is needed before the camera can be used. Press "Set up the camera".');
        else if (say.textContent.startsWith('An API key')) setText(say, '');
        setText(origin, settings.simulate ? 'Simulated numbers.' : 'Live from the SmartSpectra SDK. Wellness readings, not medical ones.');
        setText(noPicture, settings.simulate ? 'Simulated: no camera' : 'Opening the camera');
    }

    const handlers = {
        onStream(stream) { video.srcObject = stream; video.play(); noPicture.hidden = true; },
        onMetrics(m) { readMetrics(signals, m, now()); },
        onValidation(code, hint) { readValidation(signals, code, hint, now()); },
        onNoTalking() { signals.talkingMissing = true; },
        onLost(reason) { end(reason); },
    };

    async function begin(how) {
        signals = createSignals();
        noPicture.hidden = false;
        setText(say, '');
        start.hidden = true;
        stage.hidden = false;
        panel.hidden = how === 'none';
        stage.classList.toggle('alone', how === 'none');
        screen.start(now(), how);
        if (how === 'none') return;
        source = settings.simulate ? createSimulatedSource({ handlers })
            : createLiveSource({ metrics: app.metrics.map((m) => MetricType[m]), apiKey: settings.apiKey, cameraLabel: settings.cameraLabel, handlers });
        await source.start();
    }

    function end(reason) {
        source?.stop();
        source = null;
        video.srcObject = null;
        screen.stop();
        stage.hidden = true;
        start.hidden = false;
        setText(say, reason ? `${reason} The camera is off.` : '');
        go.focus();
    }

    function reading(key, unit, at) {
        if (!cells[key]) return;
        const r = current(signals, key, at);
        setText(cells[key].value, r?.stable ? `${Math.round(r.value)} ${unit}` : 'Reading');
        setText(cells[key].note, r ? `SDK confidence ${Math.round(r.confidence)}` : 'Hold still for a moment');
    }

    function draw(at) {
        reading('pulse', 'a minute', at);
        reading('breathing', 'a minute', at);
        if (cells.talking) setText(cells.talking.value, signals.talkingMissing ? 'Not available' : signals.talking ? 'Yes' : 'No');
        setText(cells.view.value, signals.faceSeen === null ? 'Looking' : signals.twoFaces ? 'Two people' : signals.faceSeen ? 'You' : 'Nobody');
        setText(cells.view.note, signals.code ? signals.hint : '');
        if (has('CHEST_BREATHING')) drawTrace(chest, chestLine(signals, at), app.line);
    }

    function frame() {
        const at = now();
        source?.advance?.(at);
        if (!stage.hidden) {
            screen.tick(at, signals);
            if (!panel.hidden && source) draw(at);
        }
        if (simBar && source?.state) simBar.update(source.state());
        requestAnimationFrame(frame);
    }

    window.signalApp.readSettings().then((s) => {
        settings = s;
        if (s.simulate) {
            simBar = createSimBar({ toggle: (what) => source?.toggle?.(what, now()), skip: (ms) => { skew += ms; } });
            document.body.prepend(simBar.el);
        }
        ready();
        requestAnimationFrame(frame);
    });
}

module.exports = { run };