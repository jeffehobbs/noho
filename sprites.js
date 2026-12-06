/* sprites.js — procedural pixel-art sprites for The Legend of Noho.
   Every sprite is compiled from a character grid + palette into an offscreen
   canvas at load time (no external image assets). */
(function (global) {
  'use strict';

  // --- helpers --------------------------------------------------------------
  function canvasOf(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function compile(rows, pal) {
    const h = rows.length, w = rows[0].length;
    const c = canvasOf(w, h);
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        const col = pal[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
  function flip(src) {
    const c = canvasOf(src.width, src.height);
    const g = c.getContext('2d');
    g.translate(src.width, 0);
    g.scale(-1, 1);
    g.drawImage(src, 0, 0);
    return c;
  }

  const PAL = {
    skin: '#ffcf9e', skinD: '#e0a878',
    hair: '#7a4a21', hairD: '#5c3716',
    green: '#3db34e', greenD: '#2c8a3a',
    jeans: '#3a57c4', shoes: '#5a3b1e',
    white: '#ffffff', black: '#1a1a1a', gray: '#8d99ae', grayD: '#5c667a',
    red: '#e04040', redD: '#a02828', gold: '#ffd23e', goldD: '#c99a1e',
    brown: '#8a5a2b', brownD: '#5f3d1c',
    purple: '#7b4fd8', purpleD: '#5a36a8',
    teal: '#2ec4b6', tealD: '#1d8f84',
    pink: '#ff8fb1', paper: '#f6f1e4', navy: '#232a5c',
    leaf: '#2f9e44', leafD: '#237032',
  };

  // --- player (16x16, 3 dirs x 2 frames) ------------------------------------
  // body plan: hair rows1-3, head rows2-5, body 6-10, legs 11-13
  function playerRows(dir, frame, variant) {
    const P = variant === 'boss' ? Object.assign({}, PAL, { green: '#e0e0e0', greenD: '#9a9a9a' }) : PAL;
    const down = [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '....hssssssh....',
      '....hsesses h...',
      '....hssssssh....',
      '.....ssssss.....',
      '....gggggggg....',
      '...gggggggggg...',
      '...g ssssss g...',
      '...g.gggggg.g...',
      '....jjjjjjjj....',
      '....jjj..jjj....',
      '....jjj..jjj....',
      '...bbb....bbb...',
      '................',
    ];
    const up = [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '.....hhhhhh.....',
      '....gggggggg....',
      '...gggggggggg...',
      '...g.gggggg.g...',
      '...g.gggggg.g...',
      '....jjjjjjjj....',
      '....jjj..jjj....',
      '....jjj..jjj....',
      '...bbb....bbb...',
      '................',
    ];
    const side = [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '....hhssssss....',
      '....hssssses....',
      '....hsssssss....',
      '.....ssssss.....',
      '....gggggggg....',
      '...gggggggggg...',
      '...g.gggggg.ss..',
      '...g.gggggg.....',
      '....jjjjjjjj....',
      '....jjj..jjj....',
      '....jjj..jjj....',
      '...bbb...bbb....',
      '................',
    ];
    const pal = Object.assign({}, P, { h: P.hair, s: P.skin, g: P.green, j: P.jeans, b: P.shoes, e: P.black });
    let rows;
    if (dir === 'up') rows = up.slice();
    else if (dir === 'side') rows = side.slice();
    else rows = down.slice();
    // walk animation: swap leg rows
    if (frame === 1) {
      if (dir === 'side') {
        rows[12] = '.....jjjj.....';
        rows[13] = '....jj..jj....';
        rows[14] = '...bbb..bbb...';
      } else {
        rows[12] = '...jjj..jjj...';
        rows[13] = '...jj....jj...';
        rows[14] = '..bbb....bbb..';
      }
    } else {
      rows = rows.map(r => r.replace(/s h/, 'ss h').replace('sesses h', 'ssess h'));
    }
    return { rows, pal };
  }

  const playerCache = {};
  function player(dir, frame) {
    const key = dir + frame;
    if (!playerCache[key]) {
      const { rows, pal } = playerRows(dir, frame);
      playerCache[key] = compile(rows, pal);
    }
    return playerCache[key];
  }

  // --- sword -----------------------------------------------------------------
  function swordSprite(dir, ext) {
    const w = 16, h = 16;
    const c = canvasOf(w, h);
    const g = c.getContext('2d');
    g.fillStyle = '#d8dde6';
    g.fillStyle = '#c9ced8';
    const blade = '#dfe4ec', edge = '#9aa3b2', hilt = '#8a5a2b', guard = '#ffd23e';
    // draw sword pointing in dir
    function px(x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    if (dir === 'up') {
      for (let y = 2; y < 12; y++) { px(7, y, blade); px(8, y, edge); }
      for (let x = 5; x < 11; x++) px(x, 11, guard);
      for (let y = 12; y < 15; y++) { px(7, y, hilt); px(8, y, hilt); }
      px(7, 1, blade); px(8, 2, '#fff');
    } else if (dir === 'down') {
      for (let y = 4; y < 14; y++) { px(7, y, blade); px(8, y, edge); }
      for (let x = 5; x < 11; x++) px(x, 4, guard);
      for (let y = 1; y < 4; y++) { px(7, y, hilt); px(8, y, hilt); }
      px(7, 15, blade); px(8, 14, '#fff');
    } else {
      const flipS = dir === 'left';
      const fx = (x) => flipS ? 15 - x : x;
      for (let x = 4; x < 14; x++) { px(fx(x), 7, blade); px(fx(x), 8, edge); }
      for (let y = 5; y < 11; y++) px(fx(4), y, guard);
      for (let x = 1; x < 4; x++) { px(fx(x), 7, hilt); px(fx(x), 8, hilt); }
      px(fx(15 - 1), 7, '#fff');
    }
    return c;
  }

  // --- enemies (16x16) --------------------------------------------------------
  // kinds: academic (tweed + paper), social (teal cardigan + clipboard),
  //        nepo (pastel + latte), guard (city hall security)
  function enemyRows(kind, dir, frame) {
    let top, mid, legs, pal;
    if (kind === 'academic') {
      pal = Object.assign({}, PAL, { c: '#8a6f4d', cD: '#6b5439', s: PAL.skin, e: PAL.black, p: PAL.paper });
      top = ['.....hhhhhh.....', '....hhhhhhhh....', '....hssssssh....', '....hsesses h...'];
      mid = ['....cccccccc....', '...cccccccccc...', '...c.pp.cccc....', '...c.pp.cccc....'];
      legs = ['....jjjjjjjj....', '....jjj..jjj....', '....jjj..jjj....', '...bbb....bbb...'];
    } else if (kind === 'social') {
      pal = Object.assign({}, PAL, { c: '#2ec4b6', cD: '#1d8f84', s: PAL.skin, e: PAL.black, p: PAL.white });
      top = ['....hhhhhhhh....', '...hhhhhhhhhh...', '...hsssssssh....', '....hsessesh....'];
      mid = ['....cccccccc....', '...cccccccccc...', '...cc.pp.ccc....', '...cc.pp.ccc....'];
      legs = ['....jjjjjjjj....', '....jjj..jjj....', '....jjj..jjj....', '...bbb....bbb...'];
    } else if (kind === 'nepo') {
      pal = Object.assign({}, PAL, { c: '#ff8fb1', cD: '#e06a90', s: PAL.skin, e: PAL.black, p: '#fff3d6' });
      top = ['....hhhhhhhh....', '...hhhhhhhhhh...', '...hsssssssh....', '....hsessesh....'];
      mid = ['....cccccccc....', '...cccccccccc...', '...cc.pp..cc....', '...cc.pp..cc....'];
      legs = ['....jjjjjjjj....', '....jjj..jjj....', '....jjj..jjj....', '...www....www...'];
    } else { // guard
      pal = Object.assign({}, PAL, { c: '#232a5c', cD: '#141a40', s: PAL.skin, e: PAL.black, p: PAL.white });
      top = ['....nnnnnnnn....', '...nnnnnnnnnn...', '...hsssssssh....', '....hsessesh....'];
      mid = ['....cccccccc....', '...cccccccccc...', '...ccc.cc.ccc...', '...ccc.cc.ccc...'];
      legs = ['....nnnnnnnn....', '....nnn..nnn....', '....nnn..nnn....', '...bbb....bbb...'];
    }
    const rows = top.concat(mid, legs);
    if (frame === 1) {
      rows[12] = '...jjj..jjj.....';
      rows[13] = '...jj....jj.....';
    }
    pal.h = kind === 'guard' ? '#3b4468' : PAL.hair;
    pal.n = '#232a5c'; pal.j = kind === 'nepo' ? '#c4d3f2' : PAL.jeans; pal.w = '#f6f1e4';
    pal.b = PAL.shoes; pal.c = pal.c; 
    return { rows, pal };
  }
  const enemyCache = {};
  function enemy(kind, dir, frame) {
    const key = kind + dir + frame;
    if (!enemyCache[key]) {
      const { rows, pal } = enemyRows(kind, dir, frame);
      let c = compile(rows, pal);
      enemyCache[key] = c;
    }
    return enemyCache[key];
  }

  // --- bosses (32x32) ---------------------------------------------------------
  function bossRows(kind, frame) {
    // big silhouettes; frame 1 = "cast" arms raised
    const rows = [];
    const head = [
      '................................',
      '..........hhhhhhhhhh............',
      '.........hhhhhhhhhhhh...........',
      '.........hhsssssssshh...........',
      '.........hssssssssssh...........',
      '.........hseSssssSesh...........',
      '.........hssssssssssh...........',
      '..........ssssssssss............',
      '...........ssssssss.............',
    ];
    if (kind === 'forager') {
      // THE FORAGER — giant shopping tote golem
      rows.push(...[
        '................................',
        '....bb..................bb.....',
        '....bb..................bb.....',
        '.....bb....hhhhhhhh....bb......',
        '.....bbbbbbhhhhhhhhbbbbbb......',
        '.....bbhhhhhhhhhhhhhhhhbb......',
        '.....bhhsssssssssssssshhb......',
        '.....bhsssssssssssssssshb......',
        '.....bhseSssssssssSesesshb.....',
        '.....bhssssssssssssssssshb.....',
        '.....bhssssssssssssssssssb.....',
        '.....bhhssssssssssssssshh......',
        '.....bbbbbbbbbbbbbbbbbbbb......',
        '.....bwwwwwwwwwwwwwwwwwwb......',
        '.....bwwwwwwwwwwwwwwwwwwb......',
        '.....bwwwwwwwwwwwwwwwwwwb......',
        '.....bwwwwwwwwwwwwwwwwwwb......',
        '.....bwwwwwwwwwwwwwwwwwwb......',
        '.....bbbbbbbbbbbbbbbbbbbb......',
        '................................',
      ]);
    } else if (kind === 'tenured') {
      rows.push(...[
        '................................',
        '..........hhhhhhhhhh............',
        '.........hhhhhhhhhhhh...........',
        '.........hhsssssssshh...........',
        '.........hssssssssssh...........',
        '.........hseSssssSesh...........',
        '.........hssssmmmmssh...........',
        '..........ssssssssss............',
        '.......rrrrrrrrrrrrrrrr.........',
        '......rrrrrrrrrrrrrrrrrr........',
        '.....rrrrrrrrrrrrrrrrrrrr.......',
        '....rrrrrrrrrrrrrrrrrrrrrr......',
        '...rrrrrrrrrrrrrrrrrrrrrrrr.....',
        '...rrrrrrrrrrrrrrrrrrrrrrrr.....',
        '...rrrrrrrrrrrrrrrrrrrrrrrr.....',
        '...rrrrrrrrrrrrrrrrrrrrrrrr.....',
        '...rrrrrrrrrrrrrrrrrrrrrrrr.....',
        '....rrrrrrrrrrrrrrrrrrrrrr......',
        '................................',
        '................................',
      ]);
    } else if (kind === 'shusher') {
      rows.push(...[
        '................................',
        '..........hhhhhhhhhh............',
        '.........hhhhhhhhhhhh...........',
        '.........hhsssssssshh...........',
        '.........hssssssssssh...........',
        '.........hseSssssSesh...........',
        '.........hssssssssssh...........',
        '..........ssssssssss............',
        '.....ppppppppppppppppppp........',
        '....ppppppppppppppppppppp.......',
        '...ppppppppppppppppppppppp......',
        '..ssssppppppppppppppppppsss.....',
        '..ssssssppppppppppppsssssss.....',
        '...ssssssssppppppsssssssss......',
        '....ssssssssssssssssssss........',
        '.....sssssssssssssssss..........',
        '......sssssssssssss.............',
        '................................',
        '................................',
        '................................',
      ]);
    } else { // chairman
      const crown = frame === 1 ? 'y.y.y.y.y.y.y.y.y.y.' : '.y.y.y.y.y.y.y.y.y.';
      rows.push(...[
        '................................',
        crown,
        '.yyyyyyyyyyyyyyyyyyyyyyyyyyyyy..',
        '..yyyyyyyyyyyyyyyyyyyyyyyyyyy...',
        '....hhhhhhhhhhhhhhhhhhhhhh......',
        '....hhsssssssssssssssssshh......',
        '....hseSssssssssssSesesshh......',
        '....hssssssssssssssssssshh......',
        '....hssssssssssssssssssss.......',
        '.....ssssssssssssssssss.........',
        '..nnnnnnnnnnnnnnnnnnnnnnnnnn....',
        '.nnnnnnnnnnnnnnnnnnnnnnnnnnnn...',
        'nnnnnnnnnnnngggggnnnnnnnnnnnnn..',
        'nnnnnnnnnnnngggggnnnnnnnnnnnnn..',
        'nnnnnnnnnnnnngggnnnnnnnnnnnnnn..',
        '.nnnnnnnnnnnnnnnnnnnnnnnnnnnn...',
        '..nnnnnnnnnnnnnnnnnnnnnnnnnn....',
        '...nnnnnnnnnnnnnnnnnnnnnnnn.....',
        '................................',
        '................................',
      ]);
    }
    const pal = {
      h: kind === 'chairman' ? '#c9ced8' : PAL.hair,
      s: PAL.skin, e: PAL.black, S: '#fff',
      b: '#c9a25e', w: '#f6f1e4',
      r: '#5a3670', p: '#7b4fd8', n: '#232a5c', g: PAL.gold, y: PAL.gold,
      m: '#e8e8e8',
    };
    return { rows: rows.slice(0, 32).concat(Array(32 - Math.min(rows.length, 32)).fill('................................')).slice(0, 32), pal };
  }
  const bossCache = {};
  function boss(kind, frame) {
    const key = kind + frame;
    if (!bossCache[key]) {
      const { rows, pal } = bossRows(kind, frame);
      bossCache[key] = compile(rows, pal);
    }
    return bossCache[key];
  }

  // --- items ------------------------------------------------------------------
  function itemSprite(name) {
    const c = canvasOf(16, 16);
    const g = c.getContext('2d');
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (name === 'heart') {
      rect(4, 5, 3, 2, PAL.red); rect(9, 5, 3, 2, PAL.red);
      rect(3, 6, 10, 3, PAL.red); rect(4, 9, 8, 2, PAL.red);
      rect(6, 11, 4, 1, PAL.red); rect(7, 12, 2, 1, PAL.red);
      rect(5, 5, 1, 1, '#ff9a9a'); rect(4, 6, 1, 1, '#ff9a9a');
    } else if (name === 'key') {
      rect(4, 3, 4, 4, PAL.gold); rect(5, 4, 2, 2, '#8a5a2b');
      rect(5, 7, 2, 7, PAL.gold); rect(7, 10, 2, 1, PAL.gold); rect(7, 12, 2, 1, PAL.gold);
    } else if (name === 'chest' || name === 'chestOpen') {
      rect(2, 6, 12, 8, '#8a5a2b'); rect(2, 6, 12, 2, '#a9713a');
      rect(2, 13, 12, 1, '#5f3d1c');
      if (name === 'chest') { rect(7, 8, 2, 3, PAL.gold); }
      else { rect(3, 3, 10, 3, '#a9713a'); rect(6, 6, 4, 2, '#fff8d0'); }
    } else if (name === 'boomerang') {
      rect(3, 4, 3, 8, '#c96f2c'); rect(5, 3, 6, 3, '#c96f2c');
      rect(10, 5, 3, 3, '#c96f2c'); rect(4, 5, 1, 5, '#e89a5c');
    } else if (name === 'shield') {
      rect(3, 3, 10, 8, '#3a67c4'); rect(4, 11, 8, 2, '#3a67c4');
      rect(6, 13, 4, 1, '#3a67c4'); rect(7, 5, 2, 6, PAL.gold); rect(5, 7, 6, 2, PAL.gold);
    } else if (name === 'torch') {
      rect(7, 6, 2, 8, '#8a5a2b');
      rect(6, 3, 4, 3, '#ff9a3e'); rect(7, 2, 2, 2, '#ffd23e'); rect(7, 4, 2, 1, '#fff2a0');
    } else if (name === 'amulet') {
      rect(5, 2, 6, 1, PAL.gold); rect(4, 3, 1, 1, PAL.gold); rect(11, 3, 1, 1, PAL.gold);
      rect(5, 4, 6, 6, PAL.teal); rect(6, 5, 4, 4, '#7fe8dd'); rect(7, 6, 2, 2, '#fff');
    } else if (name === 'giftcard') {
      rect(2, 5, 12, 7, '#e04040'); rect(2, 5, 12, 2, '#ff6a6a');
      rect(4, 9, 8, 1, PAL.gold); rect(10, 7, 2, 1, PAL.gold);
    } else if (name === 'pie') {
      rect(3, 8, 10, 4, '#c9a25e'); rect(4, 6, 8, 3, '#ff8f3e');
      rect(5, 5, 6, 2, '#ffb066'); rect(3, 12, 10, 1, '#8a5a2b');
    } else if (name === 'rupee') {
      rect(6, 3, 4, 10, PAL.teal); rect(5, 5, 6, 6, PAL.teal); rect(7, 5, 2, 6, '#7fe8dd');
    }
    return c;
  }
  const itemCache = {};
  function item(name) {
    if (!itemCache[name]) itemCache[name] = itemSprite(name);
    return itemCache[name];
  }

  // --- projectiles --------------------------------------------------------------
  function projSprite(name) {
    const c = canvasOf(16, 16);
    const g = c.getContext('2d');
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    if (name === 'paper') {
      g.fillStyle = '#f6f1e4'; g.fillRect(4, 4, 8, 8);
      g.fillStyle = '#c9ced8'; g.fillRect(4, 4, 8, 1); g.fillRect(4, 11, 8, 1);
      g.fillStyle = '#8d99ae'; g.fillRect(6, 6, 4, 1); g.fillRect(6, 8, 4, 1);
    } else if (name === 'spore') {
      g.fillStyle = '#9d6fd8'; g.fillRect(5, 5, 6, 6);
      g.fillStyle = '#c9a2f0'; g.fillRect(6, 6, 2, 2);
    } else if (name === 'stamp') {
      g.fillStyle = '#e04040'; g.fillRect(4, 4, 8, 8);
      g.fillStyle = '#fff'; g.fillRect(6, 6, 4, 4);
    } else if (name === 'boomerang') {
      g.fillStyle = '#c96f2c'; g.fillRect(3, 4, 3, 9); g.fillRect(6, 3, 7, 3);
      g.fillStyle = '#e89a5c'; g.fillRect(4, 5, 1, 6);
    } else if (name === 'fire') {
      g.fillStyle = '#ff9a3e'; g.fillRect(5, 5, 6, 6);
      g.fillStyle = '#ffd23e'; g.fillRect(6, 6, 4, 4);
    }
    return c;
  }
  const projCache = {};
  function proj(name) {
    if (!projCache[name]) projCache[name] = projSprite(name);
    return projCache[name];
  }

  // --- NPCs ---------------------------------------------------------------------
  function npcSprite(name) {
    const c = canvasOf(16, 16);
    const g = c.getContext('2d');
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (name === 'vendor') {
      rect(4, 2, 8, 3, '#e04040'); rect(5, 5, 6, 3, PAL.skin);
      rect(6, 6, 1, 1, PAL.black); rect(9, 6, 1, 1, PAL.black);
      rect(3, 8, 10, 5, '#3a67c4'); rect(5, 13, 2, 2, PAL.black); rect(9, 13, 2, 2, PAL.black);
      rect(6, 10, 4, 2, '#ffd23e');
    } else if (name === 'student') {
      rect(4, 3, 8, 2, '#232a5c'); rect(5, 5, 6, 3, PAL.skin);
      rect(6, 6, 1, 1, PAL.black); rect(9, 6, 1, 1, PAL.black);
      rect(4, 8, 8, 5, '#7b4fd8'); rect(5, 13, 2, 2, PAL.black); rect(9, 13, 2, 2, PAL.black);
      rect(11, 9, 3, 4, '#e04040');
    } else if (name === 'fisher') {
      rect(3, 4, 10, 1, '#5c667a'); rect(5, 2, 6, 2, '#5c667a');
      rect(5, 5, 6, 3, PAL.skin); rect(6, 6, 1, 1, PAL.black); rect(9, 6, 1, 1, PAL.black);
      rect(4, 8, 8, 5, '#2ec4b6'); rect(5, 13, 2, 2, PAL.black); rect(9, 13, 2, 2, PAL.black);
      px(13, 2, '#8d99ae'); px(14, 3, '#8d99ae'); px(15, 4, '#8d99ae');
    } else if (name === 'hermit') {
      rect(4, 2, 8, 4, '#5c3716'); rect(5, 6, 6, 3, PAL.skin);
      rect(6, 7, 1, 1, PAL.black); rect(9, 7, 1, 1, PAL.black);
      rect(3, 9, 10, 5, '#6b5439'); rect(5, 14, 2, 2, PAL.black); rect(9, 14, 2, 2, PAL.black);
      rect(2, 9, 2, 8, '#8a5a2b');
    } else if (name === 'dog') {
      rect(3, 8, 9, 4, '#8a5a2b'); rect(10, 5, 4, 4, '#8a5a2b');
      rect(11, 6, 1, 1, PAL.black); rect(13, 7, 1, 1, PAL.black);
      rect(4, 12, 2, 3, '#5f3d1c'); rect(9, 12, 2, 3, '#5f3d1c');
      rect(1, 7, 2, 2, '#5f3d1c');
    } else if (name === 'guard') {
      rect(4, 2, 8, 3, '#232a5c'); rect(5, 5, 6, 3, PAL.skin);
      rect(6, 6, 1, 1, PAL.black); rect(9, 6, 1, 1, PAL.black);
      rect(3, 8, 10, 5, '#232a5c'); rect(7, 9, 2, 2, PAL.gold);
      rect(5, 13, 2, 2, PAL.black); rect(9, 13, 2, 2, PAL.black);
    }
    return c;
  }
  const npcCache = {};
  function npc(name) {
    if (!npcCache[name]) npcCache[name] = npcSprite(name);
    return npcCache[name];
  }

  global.SPR = {
    canvasOf, compile, flip, PAL,
    player, sword: swordSprite, enemy, boss, item, proj, npc,
  };
})(typeof window !== 'undefined' ? window : globalThis);