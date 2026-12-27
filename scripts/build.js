'use strict';

const path = require('node:path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const common = { absWorkingDir: root, bundle: true, logLevel: 'warning', legalComments: 'none' };

esbuild.buildSync({
    ...common, entryPoints: ['src/app.js'], outfile: 'dist/app.js',
    platform: 'browser', format: 'iife', target: 'chrome140',
});
esbuild.buildSync({
    ...common, entryPoints: ['src/preload.js'], outfile: 'dist/preload.js',
    platform: 'node', format: 'cjs', external: ['electron'],
});
esbuild.buildSync({
    ...common, entryPoints: ['src/styles.css'], outfile: 'dist/app.css',
    loader: { '.woff2': 'file', '.woff': 'file' }, assetNames: '[name]',
});
