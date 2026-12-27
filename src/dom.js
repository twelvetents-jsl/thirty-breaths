'use strict';

/** h('button', { class: 'big', onclick }, 'Next'). Text is always set as text. */
function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === null || value === false) continue;
        if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
        else if (key === 'class') el.className = value;
        else el.setAttribute(key, value === true ? '' : value);
    }
    el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return el;
}

/** Change text only when it differs, so screen readers aren't told twice. */
function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
}

/** Arrow keys move inside a group of buttons; Tab enters and leaves it. */
function roving(group, columns) {
    const keys = [...group.querySelectorAll('button')];
    keys.forEach((k, i) => { k.tabIndex = i === 0 ? 0 : -1; });
    group.addEventListener('keydown', (e) => {
        const i = keys.indexOf(document.activeElement);
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + columns, ArrowUp: i - columns, Home: 0, End: keys.length - 1 }[e.key];
        if (i < 0 || to === undefined) return;
        e.preventDefault();
        const next = keys[Math.min(keys.length - 1, Math.max(0, to))];
        keys[i].tabIndex = -1;
        next.tabIndex = 0;
        next.focus();
    });
    return group;
}

module.exports = { h, setText, roving };
