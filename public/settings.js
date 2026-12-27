'use strict';
// Settings: for now, the style of the page. Each option is a small picture of the same three characters.
(() => {
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const STYLES = [['paper', 'Paper', 'Drawn by hand, with pen and pencil'], ['pixel', 'Pixels', 'The first style, like an old video game']];
  const TEAM = [['quill', 'base', 'done'], ['echo', 'boss', 'done'], ['dew', 'base', 'done']];
  let dialog = null, pictures = [];

  // The mark next to the name of the page: a sheet that looks back.
  function paintMark() {
    const v = document.querySelector('.brand-mark'), ctx = v.getContext('2d');
    if (!Skin.paper() || !Ink.fit(ctx, v.clientWidth || 32, v.clientHeight || 32, 40)) return;
    const page = 'M8 6L25 6L32 13L32 33L8 33Z';
    Ink.paint(ctx, Ink.make([{ p: [['paper', page], ['wash', Ink.put(page, 2, 2)], ['line', page], ['line', 'M25 6L25 13L32 13'], ['ink', Ink.ring(15, 19, 1.7)], ['ink', Ink.ring(24, 19, 1.7)], ['mark', 'M14 25C17 29 23 29 26 24']] }], 5), { colors: Ink.colors(Ink.night()), still: true });
  }
  function paintPictures() {
    for (const [v, name, [character, kind, state]] of pictures) {
      const ctx = v.getContext('2d'), look = { character, kind, room: 'plain' };
      if (name === 'pixel') { v.width = v.height = 40; Characters.pixel(ctx, look, state, 2, false); continue; }
      Ink.fit(ctx, 72, 72, 40);
      Cast.paint(ctx, look, state, 1, false, Ink.night());
    }
  }
  function build() {
    dialog = el('dialog', 'settings');
    dialog.setAttribute('aria-labelledby', 'settings-title');
    const title = el('h2', '', 'Settings'), group = el('fieldset', 'styles'), close = el('button', 'button button-main', 'Close');
    title.id = 'settings-title';
    group.append(el('legend', '', 'Style'));
    for (const [name, label, text] of STYLES) {
      const option = el('label', 'style-option'), radio = el('input'), row = el('span', `style-picture is-${name}`), words = el('span', 'style-words');
      radio.type = 'radio'; radio.name = 'style'; radio.value = name; radio.checked = Skin.name() === name;
      radio.addEventListener('change', () => { if (radio.checked) Skin.set(name); });
      for (const who of TEAM) { const v = el('canvas'); v.setAttribute('aria-hidden', 'true'); row.append(v); pictures.push([v, name, who]); }
      words.append(el('b', '', label), el('span', '', text));
      option.append(radio, row, words);
      group.append(option);
    }
    close.type = 'button';
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    const box = el('div', 'settings-box'), foot = el('div', 'settings-foot');
    foot.append(close);
    box.append(title, group, el('p', 'settings-note', 'It changes right away and stays like this in this browser.'), foot);
    dialog.append(box);
    document.body.append(dialog);
  }
  document.getElementById('settings').addEventListener('click', () => {
    if (!dialog) build();
    dialog.showModal();
    paintPictures();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { paintMark(); paintPictures(); Boss.restyle(); });
  Skin.onChange(paintMark);
  paintMark();
})();
