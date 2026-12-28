'use strict';
// Copies the command that starts the panel. The button shows only where the browser lets a page copy.
(() => {
  const button = document.getElementById('copy'), code = document.querySelector('code');
  if (!navigator.clipboard) return;
  button.hidden = false;
  button.addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(code.textContent); } catch { ok = false; }
    button.textContent = ok ? 'Copied' : 'Select it and copy it';
    setTimeout(() => { button.textContent = 'Copy command'; }, 3000);
  });
})();
