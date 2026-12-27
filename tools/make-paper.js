'use strict';
// Makes the small drawings that the CSS of the paper style uses, with the same pen as the page: node tools/make-paper.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const OUT = path.join(__dirname, '..', 'public');
const box = vm.createContext({ window: { matchMedia: () => ({ matches: false }) } });
vm.runInContext(fs.readFileSync(path.join(OUT, 'ink.js'), 'utf8'), box);
const { hand } = vm.runInContext('Ink', box);

const line = (d, seed, width, more = '') => `<path d="${hand(d, seed)}" fill="none" stroke="#000" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const save = (name, w, h, body, more = '') => fs.writeFileSync(path.join(OUT, `paper-${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"${more}>${body}</svg>\n`);
const wide = ' preserveAspectRatio="none"';

const cell = 'M2 2L22 2L22 12L2 12Z';
save('cell', 24, 14, line(cell, 41, 1.3), wide);
save('cell-on', 24, 14, `${line(cell, 41, 1.6)}${line('M3 11L9 3M6 12L13 3M10 12L17 3M14 12L21 4M18 12L22 7', 77, 2)}`, wide);
save('box', 20, 20, line('M3 4L16 3L17 16L4 17Z', 23, 1.5));
save('tick', 20, 20, line('M5 10C7 11 8 13 9 15C12 9 15 5 19 2', 29, 2.4));
save('marker', 100, 30, '<path d="M2 5C22 1 48 5 70 2C84 2 92 3 99 4C97 12 100 18 97 26C76 29 52 26 30 28C18 28 8 27 1 26C4 18 0 11 2 5Z"/>', wide);
save('scribble', 100, 8, line('M2 5C20 2 36 6 52 4C70 2 84 5 98 3', 61, 2.2), wide);
for (const [name, color] of [['light', '#2b2a28'], ['dark', '#d9d6cf']]) save(`frame-${name}`, 120, 120, line('M5 6L115 4L116 115L4 116Z', 11, 1.9).replace('#000', color), ' width="120" height="120"');
save('gear', 24, 24, line('M4 7L20 7M4 17L20 17', 5, 1.6) + '<path d="M9 3.6C12 3.4 12.6 5.6 12.4 7.4C12 10 7 10.6 6.2 7.6C5.6 5 7 3.6 9 3.6ZM16 13.6C19 13.4 19.6 15.6 19.4 17.4C19 20 14 20.6 13.2 17.6C12.6 15 14 13.6 16 13.6Z"/>');
