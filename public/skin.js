'use strict';
// The style of the page: "paper" (drawn by hand) or "pixel" (made of pixels). It is chosen in Settings and stays in this browser.
const Skin = (() => {
  const KEY = 'panel-style', NAMES = ['paper', 'pixel'], heard = [];
  let name = NAMES[0];
  try { if (NAMES.includes(localStorage.getItem(KEY))) name = localStorage.getItem(KEY); } catch { /* the first one */ }
  // The fonts and the color of the window of each style
  const FONTS = { paper: ['newsreader.woff2', 'instrument-sans.woff2'], pixel: ['pixelify.woff', 'tektur.woff'] }, BARS = { paper: ['#ffffff', '#1f1e1d'], pixel: ['#f8f9f8', '#171a1b'] };
  // The icon of the tab, of the window and of an app installed from now on
  const ICONS = { paper: { icon: 'icon-paper.svg', 'apple-touch-icon': 'icon-paper-180.png', manifest: 'app-paper.webmanifest' }, pixel: { icon: 'icon.svg', 'apple-touch-icon': 'icon-180.png', manifest: 'app.webmanifest' } };
  function show() {
    document.documentElement.dataset.style = name;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m, i) => { m.content = BARS[name][i]; });
    for (const [rel, file] of Object.entries(ICONS[name])) {
      const link = document.querySelector(`link[rel="${rel}"]`);
      if (link && link.getAttribute('href') !== file) link.setAttribute('href', file);
    }
    for (const file of FONTS[name]) {
      const link = document.createElement('link');
      Object.assign(link, { rel: 'preload', as: 'font', type: `font/${file.split('.')[1]}`, crossOrigin: '', href: file });
      document.head.append(link);
    }
  }
  show();
  return {
    paper: () => name === 'paper',
    name: () => name,
    onChange: (f) => { heard.push(f); },
    set(next) {
      if (!NAMES.includes(next) || next === name) return;
      name = next;
      try { localStorage.setItem(KEY, next); } catch { /* only for this window */ }
      show();
      for (const f of heard) f(next);
    },
  };
})();
