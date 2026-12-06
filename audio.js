// The Legend of Noho - audio engine (chiptune sequencer + SFX)
(function (global) {
  'use strict';

  const A = {};
  let ctx = null, master = null, musicGain = null, sfxGain = null;
  let enabled = true, musicOn = true;
  let current = null; // {name, step, timer, notes}

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = musicOn ? 0.33 : 0; musicGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
    } catch (e) { ctx = null; return false; }
    return true;
  }

  A.unlock = function () {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  };

  A.setEnabled = function (v) {
    enabled = !!v;
    if (master) master.gain.value = enabled ? 0.5 : 0;
  };
  A.isEnabled = () => enabled;
  A.setMusic = function (v) {
    musicOn = !!v;
    if (musicGain) musicGain.gain.value = musicOn ? 0.33 : 0;
  };

  // --- tone helpers ---
  function tone(freq, dur, type, gain, when, dest, slideTo) {
    if (!ctx) return;
    const t0 = when || ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, when, filterFreq) {
    if (!ctx) return;
    const t0 = when || ctx.currentTime;
    const len = Math.max(1, (dur * ctx.sampleRate) | 0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    let node = src;
    if (filterFreq) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
      src.connect(f); node = f;
    }
    node.connect(g); g.connect(sfxGain);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // --- SFX ---
  const SFX = {
    select: () => tone(880, 0.06, 'square', 0.15),
    confirm: () => { tone(660, 0.07, 'square', 0.18); tone(990, 0.1, 'square', 0.18, (ctx ? ctx.currentTime : 0) + 0.07); },
    cancel: () => tone(330, 0.09, 'square', 0.15, 0, null, 180),
    sword: () => { noise(0.09, 0.12, 0, 3000); tone(1200, 0.08, 'square', 0.1, 0, null, 500); },
    hit: () => { noise(0.1, 0.22, 0, 1200); tone(220, 0.12, 'square', 0.2, 0, null, 90); },
    enemyDie: () => { tone(500, 0.25, 'square', 0.2, 0, null, 60); noise(0.2, 0.15, 0, 800); },
    hurt: () => { tone(200, 0.25, 'sawtooth', 0.3, 0, null, 70); noise(0.15, 0.2, 0, 600); },
    heart: () => { tone(988, 0.07, 'square', 0.16); tone(1319, 0.12, 'square', 0.16, (ctx ? ctx.currentTime : 0) + 0.07); },
    item: () => { const t = ctx ? ctx.currentTime : 0; [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.16, t + i * 0.09)); },
    chest: () => { tone(392, 0.08, 'triangle', 0.25); tone(523, 0.14, 'triangle', 0.25, (ctx ? ctx.currentTime : 0) + 0.09); },
    key: () => { const t = ctx ? ctx.currentTime : 0; [784, 988, 1319].forEach((f, i) => tone(f, 0.13, 'square', 0.17, t + i * 0.1)); },
    door: () => { noise(0.3, 0.25, 0, 400); tone(110, 0.3, 'triangle', 0.25, 0, null, 55); },
    bosshit: () => { tone(150, 0.3, 'sawtooth', 0.32, 0, null, 50); noise(0.25, 0.25, 0, 500); },
    die: () => { const t = ctx ? ctx.currentTime : 0; [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.25, t + i * 0.2)); },
    gameover: () => { const t = ctx ? ctx.currentTime : 0; [262, 247, 220, 196, 165, 131].forEach((f, i) => tone(f, 0.3, 'triangle', 0.25, t + i * 0.28)); },
    victory: () => { const t = ctx ? ctx.currentTime : 0; [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'square', 0.18, t + i * 0.18)); },
    throwb: () => tone(700, 0.15, 'square', 0.14, 0, null, 1400),
    shield: () => { tone(1500, 0.06, 'square', 0.14, 0, null, 900); noise(0.05, 0.1, 0, 4000); },
    bush: () => noise(0.12, 0.18, 0, 2000),
    crate: () => noise(0.1, 0.2, 0, 900),
    heal: () => { const t = ctx ? ctx.currentTime : 0; [659, 784, 988, 1319, 1568].forEach((f, i) => tone(f, 0.1, 'square', 0.14, t + i * 0.06)); },
    warp: () => tone(400, 0.4, 'triangle', 0.2, 0, null, 1600),
    text: () => tone(1200, 0.02, 'square', 0.05),
    bump: () => tone(150, 0.09, 'square', 0.22, 0, null, 70),
  };
  A.sfx = function (name) {
    if (!enabled || !ensure() || !SFX[name]) return;
    try { SFX[name](); } catch (e) { /* noop */ }
  };

  // --- music: tiny step sequencer ---
  // notes: arrays of {f: freq|0(rest), d: beats} per channel; patterns loop.
  const N = { C3:131, D3:147, E3:165, F3:175, G3:196, A3:220, B3:247,
              C4:262, D4:294, E4:330, F4:349, Fsh4:370, G4:392, A4:440, B4:494,
              C5:523, D5:587, E5:659, F5:698, G5:784, A5:880,
              C6:1047, E6:1319, G6:1568, C7:2093 };

  const SONGS = {
    // wandering folk-chip overworld
    overworld: {
      bpm: 132,
      lead: 'C4 . E4 . G4 . A4 . G4 . E4 . D4 . C4 . . . E4 . G4 . C5 . B4 . G4 . E4 . D4 . C4 . . . A4 . C5 . E5 . D5 . C5 . A4 . G4 . E4 . D4 . C4 . . . G4 . A4 . C5 . A4 . G4 . E4 . D4 . C4 . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      bass: 'C3 . . . G3 . . . C3 . . . G3 . . . A3 . . . E3 . . . A3 . . . E3 . . . F3 . . . C4 . . . G3 . . . D4 . . . G3 . . . C3 . . . G3 . . . C3 . . . G3 . . . F3 . . . G3 . . . C3 . . . . . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      drums: 'k . h . s . h . k . h k s . h .',
    },
    // mysterious dungeon
    dungeon: {
      bpm: 100,
      lead: 'A3 . . C4 . . E4 . D4 . . C4 . . A3 . . . G3 . . A3 . . C4 . . E4 . . D4 . . C4 . . . F4 . . E4 . . C4 . . A3 . . G3 . . A3 . . . . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      bass: 'A3 . . . A3 . . . F3 . . . F3 . . . G3 . . . G3 . . . E3 . . . E3 . . . A3 . . . A3 . . . C4 . . . C4 . . . E3 . . . E3 . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      drums: 'k . . . s . . . k . . . s . h .',
    },
    boss: {
      bpm: 160,
      lead: 'E4 . E4 . G4 . E4 . A4 . G4 . E4 . D4 . E4 . G4 . C5 . B4 . G4 . E4 . D4 . E4 . . . E4 . E4 . G4 . E4 . A4 . B4 . C5 . D5 . C5 . B4 . G4 . E4 . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      bass: 'E3 . E3 . E3 . E3 . A3 . A3 . A3 . A3 . C4 . C4 . C4 . C4 . B3 . B3 . B3 . B3 . E3 . E3 . E3 . E3 . A3 . A3 . B3 . B3 . E3 . E3 . . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      drums: 'k h s h k h s h k h s h k h s s',
    },
    victory: {
      bpm: 140,
      lead: 'C5 . E5 . G5 . C6 . G5 . E5 . G5 . . . E5 . G5 . C6 . . . G5 . E5 . G5 . C6 . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      bass: 'C4 . . . G3 . . . C4 . . . G3 . . . A3 . . . E3 . . . F3 . . . G3 . . . C4 . . . G3 . . . C4 . . . . . . .'.split(' ').map(x => x === '.' ? 0 : N[x]),
      drums: 'k . h . s . h . k . h . s . h .',
    },
  };

  let schedTimer = null, nextNoteTime = 0, stepIdx = 0, song = null;

  function scheduleStep(s, t) {
    const spb = 60 / song.bpm / 2; // 8th notes
    const L = song.lead[s % song.lead.length];
    if (L) tone(L, spb * 1.8, 'square', 0.12, t, musicGain);
    const Bs = song.bass[s % song.bass.length];
    if (Bs) tone(Bs, spb * 1.9, 'triangle', 0.2, t, musicGain);
    const d = song.drums[s % song.drums.length];
    if (d === 'k') { const o = ctx.createOscillator(), g = ctx.createGain(); o.type='sine'; o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(40,t+0.1); g.gain.setValueAtTime(0.3,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.1); o.connect(g); g.connect(musicGain); o.start(t); o.stop(t+0.12); }
    else if (d === 's') noiseAt(t, 0.08, 0.12);
    else if (d === 'h') noiseAt(t, 0.03, 0.06);
  }
  function noiseAt(t, dur, gain) {
    const len = Math.max(1, (dur * ctx.sampleRate) | 0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000;
    src.connect(f); f.connect(g); g.connect(musicGain);
    src.start(t); src.stop(t + dur + 0.02);
  }

  function tick() {
    if (!ctx || !song) return;
    const spb = 60 / song.bpm / 2;
    while (nextNoteTime < ctx.currentTime + 0.12) {
      scheduleStep(stepIdx, nextNoteTime);
      nextNoteTime += spb;
      stepIdx++;
    }
  }

  A.playMusic = function (name) {
    if (!ensure()) return;
    if (current === name) return;
    A.stopMusic();
    song = SONGS[name];
    if (!song) return;
    current = name;
    stepIdx = 0;
    nextNoteTime = ctx.currentTime + 0.05;
    schedTimer = setInterval(tick, 40);
  };
  A.stopMusic = function () {
    if (schedTimer) clearInterval(schedTimer);
    schedTimer = null; song = null; current = null;
  };

  global.AUDIO = A;
})(typeof window !== 'undefined' ? window : globalThis);