/* tiles.js — procedural 16x16 tile painter for The Legend of Noho.
   paintTile(g, id, px, py, hash, theme) draws one tile. Themes recolor
   dungeon interiors. */
(function (global) {
  'use strict';

  const T = {
    GRASS: 0, PATH: 1, WATER: 2, BRIDGE: 3, TREE: 4, ROCK: 5, WALL: 6, WALL2: 7,
    DOOR: 8, FLOWER: 9, SAND: 10, DFLOOR: 11, DWALL: 12, DBLOCK: 13, EXIT: 14,
    BUSH: 15, CRATE: 16, SIGN: 17, ROAD: 18, DOORC: 19,
  };

  // Dungeon themes: [floor, floorAccent, wall, wallTop, block, exitColor]
  const THEMES = {
    thorne:   ['#3d4a3a', '#46543f', '#2a332a', '#5c6b52', '#6b5439', '#ffd23e'],
    smith:    ['#5a3b3b', '#634343', '#3d2a2a', '#7a4a4a', '#4a4a5c', '#ffd23e'],
    forbes:   ['#4a3d2a', '#54462f', '#332a1e', '#6b5439', '#8a5a2b', '#ffd23e'],
    cityhall: ['#4a4a56', '#54545f', '#2e2e38', '#5c5c6e', '#8d99ae', '#ffd23e'],
    finale:   ['#3a2a4a', '#43305a', '#241a33', '#4a3663', '#5a3670', '#ffd23e'],
  };

  function hash2(x, y) {
    let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  }

  function px(g, x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  function rect(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, gg = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); gg = Math.max(0, Math.min(255, gg)); b = Math.max(0, Math.min(255, b));
    return '#' + ((r << 16) | (gg << 8) | b).toString(16).padStart(6, '0');
  }

  function paintTile(g, id, ox, oy, hash, theme) {
    const th = theme && THEMES[theme] ? THEMES[theme] : null;
    const h = hash === undefined ? 0.5 : hash;

    // dungeon interior tiles use theme
    if (id === T.DFLOOR) {
      const base = th ? th[0] : '#4a4a56';
      rect(g, ox, oy, 16, 16, base);
      rect(g, ox, oy, 16, 1, shade(base, 10));
      rect(g, ox, oy, 1, 16, shade(base, 10));
      rect(g, ox, oy + 15, 16, 1, shade(base, -12));
      rect(g, ox + 15, oy, 1, 16, shade(base, -12));
      if (h > 0.7) { rect(g, ox + 4 + Math.floor(h * 6), oy + 5, 2, 1, th ? th[1] : '#54545f'); }
      if (h < 0.12) { rect(g, ox + 10, oy + 10, 1, 1, shade(base, -25)); }
      return;
    }
    if (id === T.DWALL) {
      const wall = th ? th[2] : '#2e2e38';
      const top = th ? th[3] : '#5c5c6e';
      rect(g, ox, oy, 16, 16, wall);
      rect(g, ox, oy, 16, 4, top);
      rect(g, ox, oy + 4, 16, 1, shade(wall, -20));
      for (let bx = 0; bx < 2; bx++) {
        rect(g, ox + bx * 8, oy + 5, 8, 5, shade(wall, 12));
        rect(g, ox + bx * 8, oy + 10, 8, 6, shade(wall, 4));
      }
      rect(g, ox + 7, oy + 5, 1, 11, shade(wall, -18));
      rect(g, ox, oy + 9, 16, 1, shade(wall, -18));
      return;
    }
    if (id === T.DBLOCK) {
      const blk = th ? th[4] : '#8d99ae';
      rect(g, ox, oy, 16, 16, blk);
      rect(g, ox, oy, 16, 2, shade(blk, 25));
      rect(g, ox, oy + 14, 16, 2, shade(blk, -25));
      rect(g, ox, oy, 2, 16, shade(blk, 12));
      rect(g, ox + 14, oy, 2, 16, shade(blk, -18));
      // rivets
      px(g, ox + 3, oy + 3, shade(blk, -30)); px(g, ox + 12, oy + 3, shade(blk, -30));
      px(g, ox + 3, oy + 12, shade(blk, -30)); px(g, ox + 12, oy + 12, shade(blk, -30));
      return;
    }
    if (id === T.EXIT) {
      const base = th ? th[0] : '#4a4a56';
      rect(g, ox, oy, 16, 16, base);
      const gold = th ? th[5] : '#ffd23e';
      rect(g, ox + 3, oy + 12, 10, 2, gold);
      rect(g, ox + 4, oy + 8, 8, 1, shade(gold, -40));
      rect(g, ox + 5, oy + 4, 6, 1, shade(gold, -70));
      return;
    }
    if (id === T.CRATE) {
      rect(g, ox, oy, 16, 16, '#8a5a2b');
      rect(g, ox + 1, oy + 1, 14, 14, '#a9713a');
      rect(g, ox, oy + 7, 16, 2, '#5f3d1c');
      rect(g, ox + 7, oy, 2, 16, '#5f3d1c');
      rect(g, ox + 1, oy + 1, 14, 1, '#c98d4e');
      return;
    }

    switch (id) {
      case T.GRASS: {
        rect(g, ox, oy, 16, 16, '#4a9e4a');
        const dots = 3 + Math.floor(h * 3);
        for (let i = 0; i < dots; i++) {
          const dx = Math.floor(hash2(ox + i, oy) * 14) + 1;
          const dy = Math.floor(hash2(oy + i, ox) * 14) + 1;
          px(g, ox + dx, oy + dy, i % 2 ? '#3d8a3d' : '#57b057');
        }
        if (h > 0.93) { rect(g, ox + 6, oy + 6, 1, 3, '#57b057'); px(g, ox + 7, oy + 5, '#ffd23e'); }
        break;
      }
      case T.FLOWER: {
        rect(g, ox, oy, 16, 16, '#4a9e4a');
        const cols = ['#ff8fb1', '#ffd23e', '#ff6a6a', '#c9a2f0'];
        const col = cols[Math.floor(h * cols.length) % cols.length];
        for (let i = 0; i < 3; i++) {
          const dx = 2 + Math.floor(hash2(ox + i * 3, oy + i) * 12);
          const dy = 2 + Math.floor(hash2(oy + i * 5, ox) * 12);
          px(g, ox + dx, oy + dy, col); px(g, ox + dx, oy + dy - 1, '#fff8d0');
          px(g, ox + dx, oy + dy + 1, '#3d8a3d');
        }
        break;
      }
      case T.PATH: {
        rect(g, ox, oy, 16, 16, '#c9b18a');
        rect(g, ox, oy, 16, 1, '#b89f78'); rect(g, ox, oy + 15, 16, 1, '#d8c09a');
        for (let i = 0; i < 4; i++) {
          px(g, ox + Math.floor(hash2(ox + i, oy * 2 + i) * 15), oy + Math.floor(hash2(oy + i, ox * 2) * 15), '#b89f78');
        }
        if (h > 0.85) rect(g, ox + 3, oy + 9, 3, 1, '#b89f78');
        break;
      }
      case T.SAND: {
        rect(g, ox, oy, 16, 16, '#e0cf9e');
        for (let i = 0; i < 5; i++) {
          px(g, ox + Math.floor(hash2(ox * 3 + i, oy) * 16), oy + Math.floor(hash2(oy * 3 + i, ox) * 16), '#cfbc88');
        }
        break;
      }
      case T.WATER: {
        rect(g, ox, oy, 16, 16, '#2e6fd8');
        rect(g, ox, oy, 16, 16, '#2e6fd8');
        const w1 = Math.floor(h * 8);
        rect(g, ox + 1, oy + 3 + (w1 % 5), 6, 1, '#4a8af0');
        rect(g, ox + 9, oy + 9 - (w1 % 4), 5, 1, '#4a8af0');
        rect(g, ox + 4, oy + 12 - (w1 % 3), 4, 1, '#245ab8');
        break;
      }
      case T.BRIDGE: {
        rect(g, ox, oy, 16, 16, '#a9713a');
        rect(g, ox, oy, 16, 2, '#8a5a2b');
        rect(g, ox, oy + 14, 16, 2, '#8a5a2b');
        for (let i = 0; i < 4; i++) rect(g, ox, oy + 3 + i * 3, 16, 1, '#8a5a2b');
        for (let i = 0; i < 4; i++) rect(g, ox + 2 + i * 4, oy + 3, 1, 10, '#c98d4e');
        break;
      }
      case T.TREE: {
        rect(g, ox, oy, 16, 16, '#4a9e4a');
        rect(g, ox + 6, oy + 11, 4, 5, '#6b4423');
        rect(g, ox + 3, oy + 2, 10, 9, '#2f7a34');
        rect(g, ox + 4, oy + 1, 8, 2, '#3d9444');
        rect(g, ox + 2, oy + 4, 12, 5, '#2f7a34');
        px(g, ox + 5, oy + 3, '#57b057'); px(g, ox + 9, oy + 5, '#57b057');
        px(g, ox + 6, oy + 7, '#57b057'); px(g, ox + 11, oy + 3, '#236028');
        rect(g, ox + 6, oy + 13, 1, 3, '#5a3a1e');
        break;
      }
      case T.BUSH: {
        rect(g, ox, oy, 16, 16, '#4a9e4a');
        rect(g, ox + 2, oy + 5, 12, 9, '#2f7a34');
        rect(g, ox + 3, oy + 4, 10, 2, '#3d9444');
        px(g, ox + 5, oy + 7, '#57b057'); px(g, ox + 10, oy + 9, '#57b057');
        if (h > 0.5) { px(g, ox + 7, oy + 8, '#e04040'); px(g, ox + 11, oy + 6, '#e04040'); }
        break;
      }
      case T.ROCK: {
        rect(g, ox, oy, 16, 16, '#4a9e4a');
        rect(g, ox + 2, oy + 6, 12, 8, '#8d99ae');
        rect(g, ox + 4, oy + 3, 8, 5, '#9aa5b8');
        rect(g, ox + 3, oy + 8, 10, 5, '#7d8899');
        rect(g, ox + 5, oy + 4, 4, 2, '#b0bac9');
        rect(g, ox + 2, oy + 13, 12, 1, '#5c667a');
        break;
      }
      case T.WALL: { // building wall
        rect(g, ox, oy, 16, 16, '#b8543e');
        for (let by = 0; by < 4; by++) {
          const off = (by % 2) * 4;
          rect(g, ox, oy + by * 4, 16, 1, '#8a3a2a');
          rect(g, ox + off + 4, oy + by * 4, 1, 4, '#8a3a2a');
          rect(g, ox + off + 12, oy + by * 4, 1, 4, '#8a3a2a');
        }
        break;
      }
      case T.WALL2: { // windowed wall
        rect(g, ox, oy, 16, 16, '#b8543e');
        for (let by = 0; by < 4; by++) {
          rect(g, ox, oy + by * 4, 16, 1, '#8a3a2a');
          rect(g, ox + (by % 2) * 4 + 4, oy + by * 4, 1, 4, '#8a3a2a');
        }
        rect(g, ox + 4, oy + 3, 8, 8, '#5a3b2a');
        rect(g, ox + 5, oy + 4, 6, 6, '#8ad0f0');
        rect(g, ox + 7, oy + 4, 1, 6, '#5a3b2a');
        rect(g, ox + 5, oy + 6, 6, 1, '#5a3b2a');
        break;
      }
      case T.DOOR: {
        rect(g, ox, oy, 16, 16, '#b8543e');
        rect(g, ox + 3, oy + 2, 10, 14, '#5a3b2a');
        rect(g, ox + 4, oy + 3, 8, 13, '#8a5a2b');
        rect(g, ox + 4, oy + 3, 8, 1, '#a9713a');
        px(g, ox + 10, oy + 9, '#ffd23e'); px(g, ox + 10, oy + 10, '#c99a1e');
        rect(g, ox + 3, oy + 1, 10, 1, '#ffd23e');
        break;
      }
      case T.DOORC: { // city hall / dungeon great door
        rect(g, ox, oy, 16, 16, '#8d99ae');
        rect(g, ox + 2, oy + 1, 12, 15, '#5c5c6e');
        rect(g, ox + 3, oy + 2, 10, 14, '#232a5c');
        rect(g, ox + 7, oy + 2, 2, 14, '#3a4470');
        rect(g, ox + 3, oy + 2, 10, 1, '#ffd23e');
        px(g, ox + 6, oy + 9, '#ffd23e'); px(g, ox + 9, oy + 9, '#ffd23e');
        break;
      }
      case T.SIGN: {
        rect(g, ox, oy, 16, 16, '#4a9e4a');
        rect(g, ox + 7, oy + 8, 2, 7, '#6b4423');
        rect(g, ox + 2, oy + 2, 12, 7, '#a9713a');
        rect(g, ox + 3, oy + 3, 10, 5, '#e0cf9e');
        rect(g, ox + 4, oy + 4, 8, 1, '#6b5439');
        rect(g, ox + 4, oy + 6, 6, 1, '#6b5439');
        break;
      }
      case T.ROAD: {
        rect(g, ox, oy, 16, 16, '#4a4a56');
        rect(g, ox, oy, 16, 1, '#3a3a44');
        if (h > 0.6) { rect(g, ox + 6, oy + 7, 4, 2, '#ffd23e'); }
        for (let i = 0; i < 3; i++) px(g, ox + Math.floor(hash2(ox + i, oy + i) * 15), oy + Math.floor(hash2(oy - i, ox) * 15), '#3f3f4a');
        break;
      }
      default: {
        rect(g, ox, oy, 16, 16, '#ff00ff');
      }
    }
  }

  // sidewalk / plaza tile ("p"/"_" in ASCII) — reuse PATH but lighter
  function paintPlaza(g, ox, oy) {
    rect(g, ox, oy, 16, 16, '#c9ced8');
    rect(g, ox, oy, 16, 1, '#b8bdc9');
    rect(g, ox + 7, oy, 1, 16, '#b8bdc9');
    rect(g, ox, oy + 7, 16, 1, '#b8bdc9');
    rect(g, ox, oy + 15, 16, 1, '#d8dde6');
  }

  global.TILES = T;
  global.THEMES = THEMES;
  global.paintTile = paintTile;
  global.paintPlaza = paintPlaza;
  global.tileHash = hash2;
})(typeof window !== 'undefined' ? window : globalThis);