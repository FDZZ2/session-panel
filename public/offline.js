'use strict';
// The "panel is off" page follows the style chosen in Settings (see skin.js). Without a choice it is paper.
try {
  if (localStorage.getItem('panel-style') === 'pixel') {
    document.documentElement.dataset.style = 'pixel';
    document.querySelector('link[rel="icon"]').setAttribute('href', '/icon.svg');
  }
} catch { /* paper */ }
