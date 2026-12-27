'use strict';

// Live signals from the Presage SmartSpectra SDK (renderer side).
//
// The camera belongs to this file, not to the SDK: we open the stream and hand it
// over with useMediaStream(), so we can show it, watch it and close it ourselves.

const { SmartSpectraSDK, MetricType, SmartSpectraErrorCode } = require('@smartspectra/node-sdk/renderer');
const { decodeMetrics } = require('@smartspectra/node-sdk/messages');

// The browser marks a camera track "muted" when pictures stop arriving. If it
// stays that way for this long, the camera has gone.
const FEED_LOST_MS = 5_000;

const PLAIN_ERRORS = {
    [SmartSpectraErrorCode.kAuthenticationFailed]: 'The SmartSpectra API key was not accepted.',
    [SmartSpectraErrorCode.kCreditExhausted]: 'This SmartSpectra API key has no scanning time left.',
    [SmartSpectraErrorCode.kNetworkError]: "Couldn't reach Presage to check the API key.",
    [SmartSpectraErrorCode.kServerError]: 'Presage had a problem on its side.',
    [SmartSpectraErrorCode.kMetricNotAuthorized]: "This API key doesn't include one of the signals.",
    [SmartSpectraErrorCode.kSustainedLowFrameRate]: 'The camera is too slow. More light usually helps.',
};

/**
 * @param {object} options
 * @param {object} options.handlers
 *   onStream(stream)          the preview can start
 *   onMetrics(message)        one decoded Metrics message
 *   onValidation(code, hint)  what the SDK thinks of the picture
 *   onNoTalking()             going on without the talking signal
 *   onLost(reason)            no more signals; the camera is already off
 */
function createLiveSource({ metrics: requested, apiKey, cameraLabel, handlers, Sdk = SmartSpectraSDK, media = navigator.mediaDevices }) {
    let stream = null;
    let sdk = null;
    let mutedTimer = null;
    let over = false;

    async function start() {
        try {
            stream = await media.getUserMedia({ audio: false, video: await constraints(media, cameraLabel) });
        } catch (err) {
            lose(err.name === 'NotFoundError' ? 'No camera was found.' : 'The camera could not be opened.');
            return;
        }
        if (over) {                 // turned off while the camera was still opening
            releaseCamera();
            return;
        }
        handlers.onStream(stream);
        watchFeed(stream.getVideoTracks()[0]);
        await connect(requested);
    }

    async function connect(metrics) {
        let mine = null;
        let heard = false;          // has the SDK said anything about the picture yet?
        sdk = null;

        // An error ends the SDK's session. Presage asks apps not to restart by
        // themselves, so the person gets a button for it instead. The exception
        // is talking, which is worth one more try without.
        const failed = async (code, message) => {
            if (over || sdk !== mine) return;       // a try we have already given up on
            const talkingMayBeWhy = code === SmartSpectraErrorCode.kMetricNotAuthorized
                || (code === SmartSpectraErrorCode.kProcessingFailed && !heard);
            if (metrics.includes(MetricType.TALKING) && metrics.length > 1 && talkingMayBeWhy) {
                console.warn(`[smartspectra] error ${code}: ${message} Starting again without talking.`);
                mine.destroy();
                handlers.onNoTalking();
                await connect(metrics.filter((m) => m !== MetricType.TALKING));
                return;
            }
            fail(code, message);
        };

        try {
            mine = new Sdk({ apiKey, requestedMetrics: [...metrics], enableTelemetry: false });
            sdk = mine;
            sdk.on('metrics', (buf) => { if (!over) handlers.onMetrics(decodeMetrics(buf)); });
            sdk.on('validationStatus', (code, _timestampUs, hint) => {
                heard = true;
                if (!over) handlers.onValidation(code, hint);
            });
            sdk.on('error', failed);
            sdk.useMediaStream(stream);
            await sdk.start();
        } catch (err) {
            await failed(err.code, err.message);
        }
    }

    function watchFeed(track) {
        track.addEventListener('ended', () => lose('The camera was disconnected.'));
        track.addEventListener('unmute', () => clearTimeout(mutedTimer));
        track.addEventListener('mute', () => {
            clearTimeout(mutedTimer);
            mutedTimer = setTimeout(() => lose('The camera stopped sending pictures.'), FEED_LOST_MS);
        });
    }

    function fail(code, message) {
        if (over) return;
        console.warn(`[smartspectra] error ${code}: ${message}`);
        lose(PLAIN_ERRORS[code] ?? 'SmartSpectra stopped.');
    }

    function lose(reason) {
        if (over) return;
        stop();
        handlers.onLost(reason);
    }

    /** Turn the camera off, now. Nothing here waits for the SDK to wind down. */
    function stop() {
        if (over) return;
        over = true;
        clearTimeout(mutedTimer);
        releaseCamera();            // our track
        sdk?.destroy();             // the SDK's own copy of it, and its session
        sdk = null;
    }

    function releaseCamera() {
        for (const track of stream?.getTracks() ?? []) track.stop();
        stream = null;
    }

    return { kind: 'live', start, stop };
}

async function constraints(media, cameraLabel) {
    // What the SDK asks for when it opens a camera itself.
    const video = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
    if (!cameraLabel) return video;
    const wanted = (await media.enumerateDevices()).find((d) => d.kind === 'videoinput' && d.label === cameraLabel);
    return wanted ? { ...video, deviceId: { exact: wanted.deviceId } } : video;
}

module.exports = { createLiveSource, MetricType, FEED_LOST_MS };
