'use strict';
// Installing the panel as an app. The browser decides when it is possible; until then the button stays hidden.
(() => {
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => { /* the page works without it */ });
  const button = document.getElementById('install-app');
  let prompt = null;
  if (!button) return;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; button.hidden = false; });
  window.addEventListener('appinstalled', () => { prompt = null; button.hidden = true; });
  button.addEventListener('click', async () => {
    if (!prompt) return;
    const now = prompt;
    prompt = null;
    now.prompt();
    await now.userChoice;
    button.hidden = true;
  });
})();
