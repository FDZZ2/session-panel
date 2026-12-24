'use strict';
// Eight-bit music and effects for the hidden game, made on the spot with Web Audio: there are no sound files.
// Tracks have 16 bars of 16 steps: a note starts a sound, '-' holds it and '.' is a silence.
const Sound = (() => {
  const MUTE_KEY = 'game-muted';
  const MASTER_GAIN = 0.36, MUSIC_GAIN = 0.6, EFFECTS_GAIN = 0.88;
  const TICK_MS = 25, AHEAD_SEC = 0.16;
  const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  const readMuted = () => {
    try { return window.localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
  };
  const saveMuted = (v) => {
    try { window.localStorage.setItem(MUTE_KEY, v ? '1' : '0'); } catch {}
  };

  let ctx = null, blocked = false;
  let master = null, musicBus = null, effectsBus = null, comp = null;
  let wave12 = null, wave25 = null, noise = null;
  let quiet = readMuted();

  let current = null, paused = false, stepNow = 0, nextTime = 0;
  let speed = 1, timerId = null, suspendTimer = null;
  const musicVoices = new Set(), effectVoices = new Set();

  function toMidi(tok) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(tok);
    if (!m) return null;
    const alt = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
    return (Number(m[3]) + 1) * 12 + NOTES[m[1]] + alt;
  }
  const toFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function compileVoice(bars) {
    const toks = [];
    for (const bar of bars) {
      const parts = bar.trim().split(/\s+/);
      for (const p of parts) toks.push(p);
    }
    const ev = new Array(toks.length).fill(null);
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t === '.' || t === '-') continue;
      const midi = toMidi(t);
      if (midi === null) continue;
      let dur = 1;
      while (i + dur < toks.length && toks[i + dur] === '-') dur += 1;
      ev[i] = { freq: toFreq(midi), steps: dur };
    }
    return ev;
  }

  function compileDrums(bars) {
    const ev = [];
    for (const bar of bars) {
      const parts = bar.trim().split(/\s+/);
      for (const p of parts) ev.push(p === '.' ? null : p);
    }
    return ev;
  }

  const DRUMS_E = 'k . h . s . h k . k h . s . h o';
  const DRUMS_E2 = 'k . h . s . h . k . s s k s s o';

  const DRUMS_H = 'k . . . . . h . . . h . s . . .';
  const DRUMS_H2 = 'k . . . . . h . . . . . s . h .';

  const TRACKS = {
    errands: {
      bpm: 138,
      steps: 256,
      voices: [
        {
          kind: 'p25', vol: 0.24, gate: 0.82,
          ev: compileVoice([
            'A4 . C5 . F5 - . D5 . C5 . A4 . G4 A4 .',
            'F4 . A4 . D5 - . C5 . A4 . F4 . A4 - .',
            'Bb4 . D5 . F5 - . D5 . Bb4 . D5 . C5 Bb4 .',
            'C5 . G4 . E5 - . D5 . C5 . G4 . . . .',
            'A4 . C5 . F5 - . G5 . F5 . C5 . A4 C5 .',
            'E5 . C5 . A4 - . C5 . E5 . D5 . C5 - .',
            'D5 . Bb4 . G4 - . A4 . Bb4 . D5 . F5 D5 .',
            'E5 . D5 . C5 - . Bb4 . G4 . C5 . . . .',
            'F5 - . D5 . Bb4 . D5 . F5 - . G5 . F5 .',
            'E5 - . C5 . G4 . C5 . E5 - . F5 . E5 .',
            'C5 . E5 . A5 . E5 . C5 . A4 . C5 E5 . .',
            'F5 . D5 . A4 - . D5 . F5 . E5 . D5 - .',
            'Bb4 . D5 . G5 - . F5 . D5 . Bb4 . G4 Bb4 .',
            'C5 . E5 . G5 - . E5 . C5 . G4 . C5 E5 .',
            'F5 . C5 . A4 . C5 . D5 . F5 . Bb4 . D5 .',
            'E5 . C5 . G4 . C5 . E5 - . G5 . E5 C5 .',
          ]),
        },
        {
          kind: 'p12', vol: 0.11, gate: 0.62,
          ev: compileVoice([
            'F4 A4 C5 A4 F4 A4 C5 . F4 A4 C5 A4 F4 C5 A4 .',
            'D4 F4 A4 F4 D4 F4 A4 . D4 F4 A4 F4 D4 A4 F4 .',
            'Bb4 D5 F5 D5 Bb4 D5 F5 . Bb4 D5 F5 D5 Bb4 F5 D5 .',
            'C4 E4 G4 E4 C4 E4 G4 . C4 E4 G4 E4 C4 G4 E4 .',
            'F4 A4 C5 A4 F4 A4 C5 . F4 A4 C5 A4 F4 C5 A4 .',
            'A4 C5 E5 C5 A4 C5 E5 . A4 C5 E5 C5 A4 E5 C5 .',
            'G4 Bb4 D5 Bb4 G4 Bb4 D5 . G4 Bb4 D5 Bb4 G4 D5 Bb4 .',
            'C4 E4 G4 Bb4 C5 G4 E4 . C4 E4 G4 Bb4 G4 E4 . .',
            'Bb4 D5 F5 D5 Bb4 F5 D5 . Bb4 D5 F5 D5 F5 D5 Bb4 .',
            'C4 E4 G4 E4 C4 G4 E4 . C4 E4 G4 E4 G4 E4 C4 .',
            'A4 C5 E5 C5 A4 E5 C5 . A4 C5 E5 C5 E5 C5 A4 .',
            'D4 F4 A4 F4 D4 A4 F4 . D4 F4 A4 F4 A4 F4 D4 .',
            'G4 Bb4 D5 Bb4 G4 D5 Bb4 . G4 Bb4 D5 Bb4 G4 Bb4 D5 .',
            'C4 E4 G4 E4 C4 G4 E4 . C4 E4 G4 E4 C4 E4 G4 .',
            'F4 A4 C5 A4 F4 C5 A4 . Bb4 D5 F5 D5 Bb4 F5 D5 .',
            'C4 E4 G4 E4 C4 G4 E4 . C4 E4 G4 E4 C4 G4 E4 .',
          ]),
        },
        {
          kind: 'triangle', vol: 0.36, gate: 0.85,
          ev: compileVoice([
            'F3 - . F3 C4 . F3 . F3 - . A3 C4 . A3 .',
            'D3 - . D3 A3 . D3 . D3 - . F3 A3 . F3 .',
            'Bb3 - . Bb3 F3 . Bb3 . Bb3 - . F3 A3 . Bb3 .',
            'C3 - . C3 G3 . C3 . C3 - . E3 G3 . E3 .',
            'F3 - . F3 C4 . F3 . F3 - . A3 C4 . A3 .',
            'A3 - . A3 E3 . A3 . A3 - . C4 E3 . A3 .',
            'G3 - . G3 D3 . G3 . G3 - . Bb3 D3 . G3 .',
            'C3 - . C3 G3 . C3 . C3 - . E3 G3 . Bb3 .',
            'Bb3 - . Bb3 F3 . Bb3 . Bb3 - . F3 A3 . Bb3 .',
            'C3 - . C3 G3 . C3 . C3 - . E3 G3 . C4 .',
            'A3 - . A3 E3 . A3 . A3 - . E3 G3 . A3 .',
            'D3 - . D3 A3 . D3 . D3 - . F3 A3 . D3 .',
            'G3 - . G3 D3 . G3 . G3 - . Bb3 D3 . G3 .',
            'C3 - . C3 G3 . C3 . C3 - . E3 G3 . C4 .',
            'F3 - . F3 C4 . A3 . Bb3 - . Bb3 F3 . D3 .',
            'C3 - . C3 G3 . C3 . C3 - . E3 G3 . E3 .',
          ]),
        },
      ],
      drumVol: 0.15,
      drums: compileDrums([
        DRUMS_E, DRUMS_E, DRUMS_E, DRUMS_E2,
        DRUMS_E, DRUMS_E, DRUMS_E, DRUMS_E2,
        DRUMS_E, DRUMS_E, DRUMS_E, DRUMS_E2,
        DRUMS_E, DRUMS_E, DRUMS_E, DRUMS_E2,
      ]),
    },
    hiding: {
      bpm: 104,
      steps: 256,
      voices: [
        {
          kind: 'p25', vol: 0.34, gate: 0.52,
          ev: compileVoice([
            'D5 . . . F5 . . . A5 . G5 . F5 . . .',
            '. . E5 . F5 . . . D5 . . . . . A4 .',
            'Bb4 . . . D5 . . . G5 . F5 . D5 . . .',
            'E5 . . . C#5 . . . A4 . . . . . . .',
            'D5 . F5 . A5 . . . F5 . D5 . A4 . . .',
            'Bb4 . D5 . F5 . . . D5 . . . F5 . . .',
            'G5 . . . D5 . Bb4 . G4 . Bb4 . D5 . . .',
            'C#5 . . . E5 . G5 . E5 . . . . . . .',
            'F5 . . . C5 . A4 . C5 . F5 . . . . .',
            'E5 . . . C5 . G4 . C5 . E5 . . . . .',
            'D5 . . . Bb4 . F4 . Bb4 . D5 . F5 . . .',
            'E5 . . . . . C#5 . A4 . . . E5 . . .',
            'D5 . . . F5 . . . A5 . Bb5 . A5 . . .',
            'G5 . . . D5 . . . Bb4 . D5 . G5 . . .',
            'F5 . D5 . A4 . . . E5 . C#5 . A4 . . .',
            'D5 . . . . . A4 . D5 . . . . . . .',
          ]),
        },
        {
          kind: 'p12', vol: 0.16, gate: 0.45,
          ev: compileVoice([
            '. . . . . . A4 . . . . . . . F4 .',
            '. . . . . . A4 . . . F4 . . . . .',
            '. . . . . . Bb4 . . . . . . . G4 .',
            '. . . . . . E4 . . . G4 . . . . .',
            '. . . . . . A4 . . . . . . . F4 .',
            '. . . . . . F4 . . . . . . . D4 .',
            '. . . . . . G4 . . . . . . . Bb4 .',
            '. . . . . . G4 . . . E4 . . . . .',
            '. . . . . . A4 . . . . . . . C5 .',
            '. . . . . . G4 . . . . . . . E4 .',
            '. . . . . . F4 . . . . . . . D4 .',
            '. . . . . . G4 . . . . . . . C#4 .',
            '. . . . . . A4 . . . . . . . F4 .',
            '. . . . . . Bb4 . . . . . . . G4 .',
            '. . . . . . F4 . . . . . . . E4 .',
            '. . . . . . F4 . . . . . . . . .',
          ]),
        },
        {
          kind: 'triangle', vol: 0.48, gate: 0.58,
          ev: compileVoice([
            'D3 . . . A3 . . . D3 . . . C#3 . . .',
            'D3 . . . F3 . . . A3 . . . F#3 . . .',
            'G3 . . . D3 . . . G3 . . . G#3 . . .',
            'A3 . . . E3 . . . A3 . . . C#3 . . .',
            'D3 . . . A3 . . . D3 . . . A3 . . .',
            'Bb3 . . . F3 . . . Bb3 . . . G#3 . . .',
            'G3 . . . Bb3 . . . G3 . . . G#3 . . .',
            'A3 . . . E3 . . . G3 . . . E3 . . .',
            'F3 . . . C4 . . . F3 . . . B3 . . .',
            'C4 . . . G3 . . . C4 . . . B3 . . .',
            'Bb3 . . . F3 . . . Bb3 . . . Bb3 . . .',
            'A3 . . . E3 . . . A3 . . . C#3 . . .',
            'D3 . . . A3 . . . F3 . . . F#3 . . .',
            'G3 . . . D3 . . . Bb3 . . . C#3 . . .',
            'D3 . . . F3 . . . A3 . . . G#3 . . .',
            'D3 . . . . . A3 . D3 . . . C#3 . . .',
          ]),
        },
      ],
      drumVol: 0.15,
      drums: compileDrums([
        DRUMS_H, DRUMS_H, DRUMS_H, DRUMS_H2,
        DRUMS_H, DRUMS_H, DRUMS_H, DRUMS_H2,
        DRUMS_H, DRUMS_H, DRUMS_H, DRUMS_H2,
        DRUMS_H, DRUMS_H, DRUMS_H, DRUMS_H2,
      ]),
    },
  };

  function pulseWave(c, cycle) {
    const N = 32;
    const real = new Float32Array(N + 1);
    const imag = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(Math.PI * n * cycle);
    return c.createPeriodicWave(real, imag);
  }

  function makeNoise(c) {
    const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const samples = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buf;
  }

  function ensureContext() {
    if (ctx) return true;
    if (blocked) return false;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { blocked = true; return false; }
      ctx = new Ctx();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 12;
      comp.ratio.value = 8;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;
      master = ctx.createGain();
      master.gain.value = quiet ? 0 : MASTER_GAIN;
      musicBus = ctx.createGain();
      musicBus.gain.value = MUSIC_GAIN;
      effectsBus = ctx.createGain();
      effectsBus.gain.value = EFFECTS_GAIN;
      musicBus.connect(master);
      effectsBus.connect(master);
      master.connect(comp);
      comp.connect(ctx.destination);
      wave12 = pulseWave(ctx, 0.125);
      wave25 = pulseWave(ctx, 0.25);
      noise = makeNoise(ctx);
      return true;
    } catch {
      blocked = true;
      ctx = null;
      return false;
    }
  }

  function clearTimer() {
    if (timerId !== null) { clearTimeout(timerId); timerId = null; }
  }
  function clearSuspend() {
    if (suspendTimer !== null) { clearTimeout(suspendTimer); suspendTimer = null; }
  }

  function wake() {
    clearSuspend();
    if (!ensureContext()) return;
    try {
      const r = ctx.resume();
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch {}
  }

  function playTone(o) {
    if (!ctx || blocked) return;
    try {
      const t0 = Math.max(ctx.currentTime, o.start);
      const d = Math.max(0.02, o.dur);
      const atk = Math.min(0.004, d * 0.25);
      const rel = Math.min(0.02, d * 0.35);
      const osc = ctx.createOscillator();
      if (o.kind === 'p12') osc.setPeriodicWave(wave12);
      else if (o.kind === 'p25') osc.setPeriodicWave(wave25);
      else osc.type = o.kind;
      osc.frequency.setValueAtTime(o.freq, t0);
      if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t0 + d);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t0);
      env.gain.linearRampToValueAtTime(o.vol, t0 + atk);
      env.gain.setValueAtTime(o.vol, t0 + Math.max(atk, d - rel));
      env.gain.linearRampToValueAtTime(0, t0 + d);

      let flt = null;
      if (o.filterHz) {
        flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(o.filterHz, t0);
        osc.connect(flt);
        flt.connect(env);
      } else {
        osc.connect(env);
      }
      env.connect(o.bus);

      const voice = { env, start: t0 };
      o.voiceSet.add(voice);
      osc.onended = () => {
        o.voiceSet.delete(voice);
        try { osc.disconnect(); } catch {}
        if (flt) { try { flt.disconnect(); } catch {} }
        try { env.disconnect(); } catch {}
      };
      osc.start(t0);
      osc.stop(t0 + d + 0.01);
    } catch {}
  }

  function playDrum(kind, start, baseVol) {
    if (!ctx || blocked || !noise) return;
    let freq = 260, q = 3.2, fKind = 'lowpass', dur = 0.055, vol = baseVol * 1.35;
    if (kind === 's') { freq = 1400; q = 1.1; fKind = 'bandpass'; dur = 0.068; vol = baseVol * 0.95; }
    else if (kind === 'h') { freq = 6500; q = 0.7; fKind = 'highpass'; dur = 0.024; vol = baseVol * 0.55; }
    else if (kind === 'o') { freq = 5400; q = 0.7; fKind = 'highpass'; dur = 0.065; vol = baseVol * 0.5; }
    try {
      const t0 = Math.max(ctx.currentTime, start);
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const flt = ctx.createBiquadFilter();
      flt.type = fKind;
      flt.frequency.setValueAtTime(freq, t0);
      flt.Q.setValueAtTime(q, t0);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.002);
      env.gain.linearRampToValueAtTime(0, t0 + dur);
      src.connect(flt);
      flt.connect(env);
      env.connect(musicBus);

      const voice = { env, start: t0 };
      musicVoices.add(voice);
      src.onended = () => {
        musicVoices.delete(voice);
        try { src.disconnect(); } catch {}
        try { flt.disconnect(); } catch {}
        try { env.disconnect(); } catch {}
      };
      src.start(t0, Math.random() * 0.4, dur + 0.01);
    } catch {}
  }

  function cutVoices(voiceSet, fadeSec) {
    if (!ctx) { voiceSet.clear(); return; }
    const now = ctx.currentTime;
    const copy = Array.from(voiceSet);
    voiceSet.clear();
    for (const voice of copy) {
      try {
        if (voice.start > now) {
          voice.env.gain.cancelScheduledValues(0);
          voice.env.gain.setValueAtTime(0, now);
          voice.env.disconnect();
        } else {
          voice.env.gain.cancelScheduledValues(now);
          voice.env.gain.setValueAtTime(voice.env.gain.value, now);
          voice.env.gain.linearRampToValueAtTime(0, now + fadeSec);
        }
      } catch {}
    }
  }

  function scheduleStep(track, step, time, stepDur) {
    for (const part of track.voices) {
      const note = part.ev[step];
      if (!note) continue;
      playTone({
        bus: musicBus, voiceSet: musicVoices,
        kind: part.kind, freq: note.freq,
        start: time, dur: note.steps * stepDur * part.gate,
        vol: part.vol,
      });
    }
    const beat = track.drums[step];
    if (beat) playDrum(beat, time, track.drumVol);
  }

  function cycle() {
    if (!current || paused || !ctx) return;
    if (ctx.state !== 'running') { timerId = setTimeout(cycle, 50); return; }
    const now = ctx.currentTime;
    const stepDur = 60 / (current.bpm * speed * 4);
    if (nextTime < now - 0.1) {
      const skipped = Math.floor((now - nextTime) / stepDur) + 1;
      stepNow = (stepNow + skipped) % current.steps;
      nextTime = now + 0.02;
    }
    while (nextTime < now + AHEAD_SEC) {
      scheduleStep(current, stepNow, nextTime, stepDur);
      nextTime += stepDur;
      stepNow = (stepNow + 1) % current.steps;
    }
    timerId = setTimeout(cycle, TICK_MS);
  }

  function music(name) {
    const track = TRACKS[name];
    if (!track) { silence(); return; }
    clearTimer();
    cutVoices(musicVoices, 0.015);
    current = track;
    paused = false;
    stepNow = 0;
    if (ctx) { nextTime = ctx.currentTime + 0.04; cycle(); }
  }

  function silence() {
    clearTimer();
    current = null;
    paused = false;
    stepNow = 0;
    cutVoices(musicVoices, 0.08);
  }

  function sleepSoon() {
    clearSuspend();
    if (!ctx) return;
    suspendTimer = setTimeout(() => {
      suspendTimer = null;
      if ((current && !paused) || ctx.state !== 'running') return;
      try {
        const r = ctx.suspend();
        if (r && typeof r.catch === 'function') r.catch(() => {});
      } catch {}
    }, 60);
  }

  function pause() {
    clearTimer();
    if (current && !paused && ctx) {
      const stepDur = 60 / (current.bpm * speed * 4);
      const behind = Math.floor(Math.max(0, nextTime - ctx.currentTime) / stepDur);
      const n = current.steps;
      stepNow = ((stepNow - behind) % n + n) % n;
    }
    paused = Boolean(current);
    cutVoices(musicVoices, 0.015);
    cutVoices(effectVoices, 0.015);
    sleepSoon();
  }

  function resume() {
    if (!current || !paused || !ctx) return;
    paused = false;
    nextTime = ctx.currentTime + 0.04;
    cycle();
  }

  function off() {
    clearTimer();
    clearSuspend();
    current = null;
    paused = false;
    stepNow = 0;
    speed = 1;
    cutVoices(musicVoices, 0.015);
    cutVoices(effectVoices, 0.015);
    sleepSoon();
  }

  function tempo(factor) {
    speed = Number.isFinite(factor) ? Math.max(1, Math.min(1.35, factor)) : 1;
  }

  function muted() { return quiet; }

  function setMuted(v) {
    quiet = Boolean(v);
    saveMuted(quiet);
    if (!ctx || !master) return;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(quiet ? 0 : MASTER_GAIN, now + 0.025);
    } catch {}
  }

  function toneFx(kind, note, start, dur, vol, endNote, filterHz) {
    const m = toMidi(note);
    if (m === null) return;
    const mEnd = endNote ? toMidi(endNote) : null;
    playTone({
      bus: effectsBus, voiceSet: effectVoices,
      kind, freq: toFreq(m), freqEnd: mEnd !== null ? toFreq(mEnd) : 0,
      start, dur, vol, filterHz,
    });
  }

  function sequenceFx(kind, steps, start, vol, filterHz) {
    let t = start;
    for (const [note, dur] of steps) {
      if (note) toneFx(kind, note, t, dur, vol, null, filterHz);
      t += dur;
    }
  }

  function effect(name) {
    if (!ctx || blocked) return;
    const t = ctx.currentTime + 0.005;
    if (name === 'choose') {
      toneFx('p25', 'C5', t, 0.025, 0.42);
      toneFx('p25', 'F5', t + 0.025, 0.03, 0.44);
    } else if (name === 'hit') {
      toneFx('p25', 'F5', t, 0.065, 0.42);
      toneFx('p25', 'A5', t + 0.065, 0.115, 0.45);
    } else if (name === 'streak') {
      sequenceFx('p25', [['F5', 0.065], ['A5', 0.065], ['C6', 0.135]], t, 0.44);
      sequenceFx('p12', [['C5', 0.065], ['F5', 0.065], ['A5', 0.135]], t, 0.24);
    } else if (name === 'error') {
      toneFx('sawtooth', 'G3', t, 0.09, 0.42, null, 950);
      toneFx('sawtooth', 'E3', t + 0.09, 0.17, 0.42, 'Eb3', 950);
    } else if (name === 'expired') {
      sequenceFx('triangle', [['A4', 0.09], ['F4', 0.095], ['D4', 0.115]], t, 0.46);
      sequenceFx('p12', [['A4', 0.09], ['F4', 0.095], ['D4', 0.115]], t + 0.012, 0.14);
    } else if (name === 'peek') {
      toneFx('triangle', 'D4', t, 0.06, 0.4, 'A4');
    } else if (name === 'start') {
      sequenceFx('p25', [['F4', 0.065], ['A4', 0.065], ['C5', 0.07], ['F5', 0.13]], t, 0.42);
      toneFx('triangle', 'F3', t + 0.2, 0.13, 0.35);
    } else if (name === 'over') {
      sequenceFx('p25', [['A4', 0.185], ['G4', 0.185], ['F4', 0.205], ['D4', 0.36]], t, 0.38);
      sequenceFx('triangle', [['F3', 0.185], ['E3', 0.185], ['D3', 0.205], ['D3', 0.36]], t, 0.3);
    } else if (name === 'record') {
      sequenceFx('p25', [['F4', 0.085], ['A4', 0.085], ['C5', 0.085], ['F5', 0.18], ['D5', 0.11], ['E5', 0.11], ['F5', 0.38]], t, 0.42);
      sequenceFx('p12', [['C4', 0.085], ['F4', 0.085], ['A4', 0.085], ['C5', 0.18], ['Bb4', 0.11], ['C5', 0.11], ['A5', 0.38]], t, 0.22);
      sequenceFx('triangle', [['F3', 0.255], ['F3', 0.18], ['Bb3', 0.11], ['C4', 0.11], ['F3', 0.38]], t, 0.32);
    }
  }

  return { wake, music, silence, pause, resume, effect, muted, setMuted, off, tempo };
})();
