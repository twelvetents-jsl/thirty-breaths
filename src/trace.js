'use strict';

const { TRACE_POINTS } = require('./core/signals');

const still = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Draw the chest-movement line. The newest point is always at the right edge, so a
 *  new line grows from there instead of being stretched to fit. A moving line is
 *  motion: people who asked for less of that don't get one. */
function drawTrace(canvas, trace, colour) {
    const scale = window.devicePixelRatio;
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const c = canvas.getContext('2d');
    c.clearRect(0, 0, width, height);
    if (still.matches || trace.length < 2) return;

    const low = Math.min(...trace);
    const span = Math.max(...trace) - low || 1;
    const pad = 4 * scale;
    c.beginPath();
    trace.forEach((value, i) => {
        const x = width * (1 - (trace.length - 1 - i) / (TRACE_POINTS - 1));
        const y = height - pad - ((value - low) / span) * (height - 2 * pad);
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
    });
    c.lineWidth = 3 * scale;
    c.lineJoin = 'round';
    c.strokeStyle = colour;
    c.stroke();
}

module.exports = { drawTrace };
