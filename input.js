// The Legend of Noho - input (keyboard + touch d-pad/buttons)
(function (global) {
  'use strict';

  const I = {
    // state
    left: false, right: false, up: false, down: false,
    a: false, b: false, start: false, select: false, map: false,
    // edge-triggered (consumed by game)
    pressed: { a: false, b: false, start: false, select: false, map: false, up: false, down: false, left: false, right: false },
  };

  // Arrows to move; X / Space = action, Z = boomerang, Enter = start/pause,
  // S or Escape = select/back. (No WASD: A/S/D would collide with these.)
  const keymap = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    x: 'a', X: 'a', ' ': 'a',
    z: 'b', Z: 'b',
    Enter: 'start',
    s: 'select', S: 'select', Escape: 'select',
    m: 'map', M: 'map',
  };

  const held = {};

  function set(name, v) {
    if (name in I) I[name] = v;
    if (v && !held[name]) I.pressed[name] = true;
    held[name] = v;
  }

  function onKeyDown(e) {
    const m = keymap[e.key];
    if (!m) return;
    if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
    set(m, true);
    global.dispatchEvent(new CustomEvent('noho-input'));
  }
  function onKeyUp(e) {
    const m = keymap[e.key];
    if (!m) return;
    set(m, false);
  }

  global.addEventListener('keydown', onKeyDown);
  global.addEventListener('keyup', onKeyUp);
  global.addEventListener('blur', () => {
    ['left','right','up','down','a','b','start','select','map'].forEach(k => set(k, false));
  });

  I.consume = function (name) {
    const v = I.pressed[name];
    I.pressed[name] = false;
    return v;
  };
  I.clearPressed = function () {
    for (const k in I.pressed) I.pressed[k] = false;
  };
  // synthetic tap (e.g. canvas pointerdown) — marks the button pressed once
  I.tap = function (name) {
    set(name, true);
    set(name, false);
  };

  // --- touch controls ---
  I.bindTouch = function (root) {
    const dpad = root.querySelector('#dpad');
    const btnA = root.querySelector('#btn-a');
    const btnB = root.querySelector('#btn-b');
    const btnStart = root.querySelector('#btn-start');

    function holdify(el, name) {
      if (!el) return;
      const on = (e) => { e.preventDefault(); set(name, true); el.classList.add('held'); };
      const off = (e) => { e.preventDefault(); set(name, false); el.classList.remove('held'); };
      el.addEventListener('touchstart', on, { passive: false });
      el.addEventListener('touchend', off, { passive: false });
      el.addEventListener('touchcancel', off, { passive: false });
      el.addEventListener('mousedown', on);
      el.addEventListener('mouseup', off);
      el.addEventListener('mouseleave', off);
    }

    holdify(btnA, 'a');
    holdify(btnB, 'b');
    holdify(btnStart, 'start');
    holdify(root.querySelector('#btn-select'), 'select');
    holdify(root.querySelector('#btn-map'), 'map');

    // d-pad: support sliding between directions
    if (dpad) {
      let touching = false;
      const zones = [
        { el: dpad.querySelector('[data-dir="up"]'), name: 'up' },
        { el: dpad.querySelector('[data-dir="down"]'), name: 'down' },
        { el: dpad.querySelector('[data-dir="left"]'), name: 'left' },
        { el: dpad.querySelector('[data-dir="right"]'), name: 'right' },
      ];
      function zoneAt(x, y) {
        for (const z of zones) {
          if (!z.el) continue;
          const r = z.el.getBoundingClientRect();
          if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return z.name;
        }
        return null;
      }
      let active = null;
      function move(e) {
        if (!touching) return;
        e.preventDefault();
        const t = e.touches[0];
        const n = zoneAt(t.clientX, t.clientY);
        if (n !== active) {
          if (active) set(active, false);
          if (n) set(n, true);
          active = n;
        }
      }
      dpad.addEventListener('touchstart', (e) => {
        touching = true;
        const t = e.touches[0];
        const n = zoneAt(t.clientX, t.clientY);
        if (n) { set(n, true); active = n; }
        e.preventDefault();
      }, { passive: false });
      dpad.addEventListener('touchmove', move, { passive: false });
      const end = (e) => {
        touching = false;
        if (active) { set(active, false); active = null; }
        e.preventDefault();
      };
      dpad.addEventListener('touchend', end, { passive: false });
      dpad.addEventListener('touchcancel', end, { passive: false });
    }
  };

  global.INPUT = I;
})(typeof window !== 'undefined' ? window : globalThis);