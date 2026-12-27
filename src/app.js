'use strict';

const { h, setText } = require('./dom');
const { run } = require('./shell');
const { createBreath, feed } = require('./core/breath');
const { TEAS, createCup, signal, breathed, pass, summary, adjust } = require('./core/cup');

let tea = TEAS[0];
let cup = createCup(tea.breaths);
let breath = createBreath();
let how = 'camera';
let rung = false;

const number = h('strong', {}, '0');
const unit = h('span', {}, 'breaths');
const headline = h('h1', { role: 'status' }, '');
const under = h('p', { class: 'lead' }, '');
const liquid = h('div', { class: 'liquid' });
const glass = h('div', { class: 'glass', 'aria-hidden': 'true' }, liquid, h('div', { class: 'bag' }, h('i'), h('b')));
const marks = h('ol', { class: 'marks', 'aria-label': 'Breaths so far' });
const teas = TEAS.map((t) => h('button', { class: 'chip', 'aria-pressed': 'false', onclick: () => brew(t, t.breaths) }, t.name, h('small', {}, `${t.breaths} breaths`)));
const tap = h('button', { class: 'btn main', onclick: () => breathed(cup, performance.now()) }, 'I took a breath');
const after = h('div', { class: 'row', hidden: true },
    h('button', { class: 'btn main', onclick: () => brew(tea, cup.target) }, 'Same again'),
    h('button', { class: 'btn', onclick: () => brew(tea, adjust(cup.target, 1)) }, 'Stronger next time'),
    h('button', { class: 'btn', onclick: () => brew(tea, adjust(cup.target, -1)) }, 'Weaker next time'));

const el = h('main', { class: 'table' },
    h('section', { class: 'cup' }, glass, h('div', { class: 'number' }, number, unit)),
    h('section', { class: 'words' }, h('div', { class: 'teas', role: 'group', 'aria-label': 'Tea' }, teas), headline, under, marks, tap, after));

function brew(which, breaths) {
    tea = which;
    cup = createCup(breaths);
    rung = false;
    teas.forEach((b, i) => b.setAttribute('aria-pressed', String(TEAS[i] === which)));
    marks.replaceChildren(...Array.from({ length: breaths }, () => h('li')));
    if (how === 'none') signal(cup, performance.now());
}

function chime() {
    const audio = new AudioContext();
    [660, 990, 1320].forEach((f, i) => {
        const t = audio.currentTime + i * 0.28;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + 1.7);
    });
    setTimeout(() => audio.close(), 3_000);
}

const clock = (s) => (s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min ${s % 60} s`);

function words(s, signals) {
    if (s.state === 'done') return ['Take the tea out', how === 'none' ? `${s.count} breaths in ${clock(s.seconds)}.` : `${s.seen} breaths seen, ${s.guessed} guessed, in ${clock(s.seconds)}.`];
    if (how === 'none') return [`${s.left} to go`, 'Press the button, or Enter, each time you breathe in.'];
    if (s.state === 'looking') return ['Wait before you pour', signals.code && signals.hint ? signals.hint : 'I am looking for your breathing. Sit still for about half a minute, with your upper chest in the picture.'];
    if (s.state === 'guessing') return ["I can't see you breathe", `${signals.talking ? 'Talking hides it. ' : ''}The tea is still steeping, so I am counting at your pace.`];
    if (!s.count) return ['Pour the water now', 'I can see you breathing. The count has started.'];
    return [`${s.left} to go`, 'Breathe as you always do. There is nothing to keep up with.'];
}

run({
    title: 'A tea timer that counts you, not seconds',
    lead: 'Pour the water, sit down and do nothing. Your tea is ready after thirty of your own breaths.',
    facts: [
        ['The picture', 'It is read on this computer and never saved. The microphone is not used.'],
        ['The numbers', 'The SDK sends your breathing numbers to Presage in the United States, where an AI writes notes about them. This app cannot turn that off and never uses the notes.'],
        ['What is kept', 'Nothing about you. The count is gone when you close the app.'],
        ['What it is not', 'Not a breathing exercise and not a health check. There is no right pace.'],
    ],
    withoutCamera: 'Count by hand instead',
    metrics: ['CHEST_BREATHING', 'BREATHING_RATE', 'TALKING'],
    line: '#7a4a12',
    screen: {
        el,
        start(_at, chosen) {
            how = chosen;
            breath = createBreath();
            brew(tea, tea.breaths);
        },
        tick(at, signals) {
            if (how === 'camera') {
                for (const s of signals.fresh.splice(0)) {
                    if (!s.stable || signals.talking) continue;
                    signal(cup, s.at);
                    const before = breath.breaths;
                    feed(breath, s.value, s.at);
                    if (breath.breaths > before) breathed(cup, s.at);
                }
                pass(cup, at);
            }
            const s = summary(cup, how === 'none' ? performance.now() : at);
            const [title, line] = words(s, signals);
            setText(headline, title);
            setText(under, line);
            setText(number, String(s.count));
            setText(unit, s.count === 1 ? 'breath' : 'breaths');
            liquid.style.setProperty('--strength', (s.count / cup.target).toFixed(3));
            glass.style.setProperty('--sway', breath.level.toFixed(3));
            glass.classList.toggle('lifted', s.state === 'done');
            [...marks.children].forEach((li, i) => { li.className = cup.marks[i] ? (cup.marks[i].seen ? 'seen' : 'guess') : ''; });
            after.hidden = s.state !== 'done';
            tap.hidden = how !== 'none' || s.state === 'done';
            if (s.state === 'done' && !rung) { rung = true; chime(); }
        },
        stop() {},
    },
});