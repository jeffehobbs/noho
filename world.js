/* world.js — map data for The Legend of Noho.
   Overworld: 6x5 screens of 20x13 tiles. ASCII legend:
   . grass  T tree  ~ water  = bridge  p sidewalk  o road  # building wall
   B window wall  D dungeon door  C city-hall door  r rock  f flower
   s sand  S sign  _ plaza  x breakable bush
   Dungeon rooms: . floor  # wall  B block  E exit  C crate  X miniboss  e enemy */
(function (global) {
  'use strict';

  const NAMES = [
    ['Paradise Meadows', 'King Street', 'The North End', 'Rail Trail', 'Riverwalk North', 'River'],
    ['Smith College', 'Campus Center', 'State Street', 'Academy of Music', 'Main Street East', 'River'],
    ['Paradise Pond', 'West Street', 'Main Street · 150 Main', 'City Hall', 'Riverwalk', 'River'],
    ['Lyman Woods', 'Forbes Library', 'South Street', 'Federal Street', 'The Avenues', 'River'],
    ['South Woods', 'Warren Street', 'School Street', 'South District', 'Pleasant Street', 'River'],
  ];

  // Each screen: 13 rows of 20 chars. Outer ring kept walkable.
  const OVERWORLD = [
    // ---- row 0 ----
    [ // (0,0) Paradise Meadows
      '....................',
      '..T....f......T.....',
      '....................',
      '.......~~~~.........',
      '..f....~~~~....T....',
      '....................',
      '..T.........f.......',
      '.........T..........',
      '....f...............',
      '....................',
      '.......T.......f....',
      '..f.................',
      '....................',
    ],
    [ // (1,0) King Street
      '...T..............T.',
      '...#B#BB....BB#B#...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '..#B#BB....BB#B#....',
      '....................',
      '...T.......f....T...',
      '..f..................'.slice(0, 20),
      '....................',
    ],
    [ // (2,0) The North End
      '....................',
      '..BB#B#......#B#BB..',
      '..BB#B#......#B#BB..',
      '....................',
      '..p...............p.',
      '...S......f.........',
      '....................',
      '..p...............p.',
      '....................',
      '..BB#B#......#B#BB..',
      '..BB#B#......#B#BB..',
      '....................',
      '....................',
    ],
    [ // (3,0) Rail Trail  (torch chest)
      'T.T................T',
      '....................',
      '...f..........f.....',
      '....................',
      '.....pppppppppp.....',
      '.....pppppppppp.....',
      '....................',
      '...f..........f.....',
      '....................',
      '......T......T......',
      '....................',
      '..T............T....',
      '....................',
    ],
    [ // (4,0) Riverwalk North
      '...................~',
      '..f................~',
      '...................~',
      '....pppppppppppp...~',
      '....pppppppppppp...~',
      '...................~',
      '...S...............~',
      '...................~',
      '....pppppppppppp...~',
      '...................~',
      '..T................~',
      '...................~',
      '...................~',
    ],
    [ // (5,0) River (scenery)
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~r~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~ss~~~~~~~~',
      '~~~~~~~~~ssss~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~ss~~~~~~~~~~~~',
      '~~~~~ssss~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~r~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    // ---- row 1 ----
    [ // (0,1) Smith College
      '..BB#BB....BB#BB....',
      '..BB#BB....BB#BB....',
      '....................',
      '....f....T....f.....',
      '....................',
      '..p..pppppppp..p....',
      '.....pppppppp.......',
      '..p..pppppppp..p....',
      '....................',
      '....T.........T.....',
      '....................',
      '..f............f....',
      '....................',
    ],
    [ // (1,1) Campus Center (Smith dungeon door)
      '....................',
      '..BBBBBBBBBBBBBB....',
      '..BBBBBBDDBBBBBB....',
      '....................',
      '...p..........p..f..',
      '....................',
      '....f..........T....',
      '....................',
      '.......T............',
      '..f.................',
      '....................',
      '....................',
      '....................',
    ],
    [ // (2,1) State Street
      '...T..............T.',
      '...#B#BB....BB#B#...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '..#B#B......BB#B#...',
      '....................',
      '....f........f......',
      '....................',
      '....................',
    ],
    [ // (3,1) Academy of Music
      '....................',
      '..BBBBBBBBBBBBBB....',
      '..BBBBBBBBBBBBBB....',
      '..BBBBBBBBBBBBBB....',
      '....................',
      '....pppppppppppp....',
      '....pppppppppppp....',
      '....................',
      '..S...........f.....',
      '....................',
      '.......T............',
      '..f.................',
      '....................',
    ],
    [ // (4,1) Main Street East
      '...T..............T.',
      '...BB#B......B#BB...',
      '...BB#B......B#BB...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '...BB#B......B#BB...',
      '...BB#B......B#BB...',
      '....................',
      '....................',
    ],
    [ // (5,1) River (scenery)
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~r~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~ss~~~~~~',
      '~~~~~~~~~~~ssss~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~ss~~~~~~~~~~~~~~',
      '~~~ssss~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    // ---- row 2 ----
    [ // (0,2) Paradise Pond (gift card chest)
      '....................',
      '..T~~~~~~~T.........',
      '...~~~~~~~..........',
      '..f~~~~~~~....T.....',
      '.....~~~~~..........',
      '......===...........'.slice(0, 20),
      '......===...........'.slice(0, 20),
      '.....~~~~~......f...',
      '..T.......T.........',
      '....................',
      '....f.........T.....',
      '....................',
      '..T.................',
    ],
    [ // (1,2) West Street
      '...T..............T.',
      '...#B#BB....BB#B#...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '..BB#B......#B#B....',
      '....................',
      '.......f.......T....',
      '....................',
      '....................',
    ],
    [ // (2,2) Main Street 150 Main (Thorne's door)
      '...T..............T.',
      '...BB#B..DD..B#BB...',
      '...BB#B..DD..B#BB...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '...S................',
      '...BB#B......B#BB...',
      '...BB#B......B#BB...',
      '....................',
      '....................',
    ],
    [ // (3,2) City Hall (final door)
      '....................',
      '..BBBBCCCCBBBBBB....',
      '..BBBBCCCCBBBBBB....',
      '..BBBBCCCCBBBBBB....',
      '....................',
      '..pppppppppppppp....',
      '..pppppppppppppp....',
      '..pppppppppppppp....',
      '....................',
      '....f.....S.....f...',
      '....................',
      '.......T.......T....',
      '....................',
    ],
    [ // (4,2) Riverwalk (fisher)
      '...................~',
      '..f................~',
      '...................~',
      '....pppppppppppp...~',
      '....pppppppppppp...~',
      '...................~',
      '...S...............~',
      '...................~',
      '....pppppppppppp...~',
      '...................~',
      '..T................~',
      '...................~',
      '...................~',
    ],
    [ // (5,2) River (scenery)
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~ss~~~~~~~~~~~~~',
      '~~~~ssss~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~r~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~ss~~~~~~~~~~',
      '~~~~~~~ssss~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    // ---- row 3 ----
    [ // (0,3) Lyman Woods (hermit)
      'T.T.....T.....T.T...',
      '....................',
      '..T...f.....T.......',
      '....................',
      '.......T.......T....',
      '..f.........f.......',
      '....................',
      '....T.........T.....',
      '....................',
      '..T...f.....T.......',
      '....................',
      '.......T.......T....',
      'T.T.....T.....T.T...',
    ],
    [ // (1,3) Forbes Library (dungeon door)
      '....................',
      '..BBBBBBBBBBBBBB....',
      '..BBBBBBBBBBBBBB....',
      '..BBBBBBDDBBBBBB....',
      '....................',
      '...p..........p..f..',
      '....................',
      '....f..........T....',
      '....................',
      '.......T............',
      '..f.................',
      '....................',
      '....................',
    ],
    [ // (2,3) South Street (start, boomerang chest)
      '...T..............T.',
      '...#B#BB....BB#B#...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '..BB#B......#B#B..f.',
      '....................',
      '.......S............',
      '....................',
      '....................',
    ],
    [ // (3,3) Federal Street
      '...T..............T.',
      '...BB#B......B#BB...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '...#B#BB....BB#B#...',
      '....................',
      '....f........f......',
      '....................',
      '....................',
    ],
    [ // (4,3) The Avenues
      '....................',
      '..f....T....f....T..',
      '....................',
      '..T.........p.......',
      '................p...',
      '....f.......p....f..',
      '................p...',
      '..T.........p.......',
      '....................',
      '....T.........T.....',
      '....................',
      '..f............f....',
      '....................',
    ],
    [ // (5,3) River (scenery)
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~r~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~ss~~~',
      '~~~~~~~~~~~~~~~ssss~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~ss~~~~~~~~~~~~~~~~~',
      '~~ssss~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ].map(r => r.slice(0, 20)),
    // ---- row 4 ----
    [ // (0,4) South Woods (shield chest, guarded)
      'T.T.....T.....T.T...',
      '....................',
      '..T...r.....T.......',
      '....................',
      '.......T.......T....',
      '..f.........f.......',
      '....................',
      '....T.........T.....',
      '....................',
      '..T...r.....T.......',
      '....................',
      '.......T.......T....',
      'T.T.....T.....T.T...',
    ],
    [ // (1,4) Warren Street
      '...T..............T.',
      '...#B#BB....BB#B#...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '..BB#B......#B#B....',
      '....................',
      '.......f.......T....',
      '....................',
      '....................',
    ],
    [ // (2,4) School Street
      '....................',
      '..BBBBBBBBBBBBBB....',
      '..BBBBBBBBBBBBBB....',
      '....................',
      '....pppp....pppp....',
      '....p..p....p..p....',
      '....pppp....pppp....',
      '....................',
      '..S.................',
      '....................',
      '.......f......T.....',
      '....................',
      '....................',
    ],
    [ // (3,4) South District
      '...T..............T.',
      '...##BB......BB##...',
      '...##BB......BB##...',
      '....................',
      '..p.p.p.p.p.p.p.p...',
      '..oooooooooooooooo..',
      '..oooooooooooooooo..',
      '..p.p.p.p.p.p.p.p...',
      '....................',
      '...BB##......##BB...',
      '...BB##......##BB...',
      '....................',
      '....................',
    ],
    [ // (4,4) Pleasant Street (amulet behind bushes)
      '....................',
      '..f....T....f....T..',
      '....................',
      '..T......xx....f....',
      '.......xxxx.........',
      '.......xxxx.........',
      '..T......xx.........',
      '....................',
      '....T.........T.....',
      '....................',
      '..f............f....',
      '....................',
      '....................',
    ],
    [ // (5,4) River (scenery)
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~r~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~ss~~~~~~~~~~~~~~',
      '~~~ssss~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~ss~~~~',
      '~~~~~~~~~~~~~ssss~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
  ];

  // ---- dungeon / city hall layouts ------------------------------------------
  // Rooms are 2x2 grids. A=(r1,c0) entrance, B=(r1,c1) gauntlet,
  // C=(r0,c0) crates, D=(r0,c1) mini-boss. Links: A-B, A-C, B-D, C-D.
  // Openings: vertical gaps at cols 9-10, horizontal gaps at rows 5-6.

  const T = global.TILES; // may be undefined if tiles.js loads later; resolved in parse

  function blankRoom(T) {
    const g = [];
    for (let y = 0; y < 13; y++) {
      const row = [];
      for (let x = 0; x < 20; x++) {
        row.push((x === 0 || y === 0 || x === 19 || y === 12) ? T.DWALL : T.DFLOOR);
      }
      g.push(row);
    }
    return g;
  }
  // Directional openings (2 tiles wide/tall so the player fits through)
  function openTop(g, cx) { g[0][cx] = T.DFLOOR; g[0][cx + 1] = T.DFLOOR; }
  function openBottom(g, cx) { g[12][cx] = T.DFLOOR; g[12][cx + 1] = T.DFLOOR; }
  function openLeft(g, ry) { g[ry][0] = T.DFLOOR; g[ry + 1][0] = T.DFLOOR; }
  function openRight(g, ry) { g[ry][19] = T.DFLOOR; g[ry + 1][19] = T.DFLOOR; }
  function set(g, x, y, id) { g[y][x] = id; }

  // Room grid:  C(0,0)  D(0,1)
  //             A(1,0)  B(1,1)
  function buildRooms(T) {
    const rooms = {};
    // A: entrance — exit at bottom, links up to C, right to B
    let a = blankRoom(T);
    openTop(a, 9);             // top gap -> C
    openRight(a, 5);           // right gap -> B
    set(a, 9, 12, T.EXIT); set(a, 10, 12, T.EXIT);
    set(a, 3, 3, T.DBLOCK); set(a, 16, 3, T.DBLOCK);
    set(a, 3, 9, T.DBLOCK); set(a, 16, 9, T.DBLOCK);
    rooms.A = a;
    // B: gauntlet — left gap from A, top gap to D
    let b = blankRoom(T);
    openTop(b, 9);             // top gap -> D
    openLeft(b, 5);            // left gap -> A
    set(b, 5, 3, T.DBLOCK); set(b, 6, 3, T.DBLOCK);
    set(b, 13, 3, T.DBLOCK); set(b, 14, 3, T.DBLOCK);
    set(b, 9, 6, T.DBLOCK); set(b, 10, 6, T.DBLOCK);
    set(b, 5, 9, T.DBLOCK); set(b, 14, 9, T.DBLOCK);
    rooms.B = b;
    // C: crates — bottom gap to A, right gap to D
    let c = blankRoom(T);
    openBottom(c, 9);          // bottom gap -> A
    openRight(c, 5);           // right gap -> D
    set(c, 4, 3, T.CRATE); set(c, 8, 3, T.CRATE); set(c, 12, 3, T.CRATE);
    set(c, 4, 8, T.CRATE); set(c, 12, 8, T.CRATE); set(c, 15, 6, T.CRATE);
    rooms.C = c;
    // D: mini-boss — bottom gap to B, left gap to C
    let d = blankRoom(T);
    openBottom(d, 9);          // bottom gap -> B
    openLeft(d, 5);            // left gap -> C
    set(d, 3, 3, T.DBLOCK); set(d, 16, 3, T.DBLOCK);
    set(d, 3, 9, T.DBLOCK); set(d, 16, 9, T.DBLOCK);
    rooms.D = d;
    return rooms;
  }

  // City Hall interior: foyer (left) + arena (right)
  function buildCityHall(T) {
    const foyer = blankRoom(T);
    set(foyer, 0, 5, T.EXIT); set(foyer, 0, 6, T.EXIT); // back out (left edge)
    openRight(foyer, 5);                                 // door to arena
    set(foyer, 4, 3, T.DBLOCK); set(foyer, 15, 3, T.DBLOCK);
    set(foyer, 4, 9, T.DBLOCK); set(foyer, 15, 9, T.DBLOCK);
    const arena = blankRoom(T);
    openLeft(arena, 5);                                  // from foyer
    set(arena, 3, 3, T.DBLOCK); set(arena, 16, 3, T.DBLOCK);
    set(arena, 3, 9, T.DBLOCK); set(arena, 16, 9, T.DBLOCK);
    return { foyer, arena };
  }

  const DUNGEONS = {
    smith: {
      name: 'SMITH COLLEGE', theme: 'smith', req: 'torch', reqName: 'TORCH',
      boss: 'tenured', bossName: 'THE TENURED',
      roomEnemies: { B: ['academic', 'academic', 'social'], D: [] },
    },
    forbes: {
      name: 'FORBES LIBRARY', theme: 'forbes', req: 'amulet', reqName: 'AMULET',
      boss: 'shusher', bossName: 'THE SHUSHER',
      roomEnemies: { B: ['social', 'social', 'academic'], D: [] },
    },
    thorne: {
      name: "THORNE'S", theme: 'thorne', req: 'giftcard', reqName: 'GIFT CARD',
      boss: 'forager', bossName: 'THE FORAGER',
      roomEnemies: { B: ['nepo', 'nepo', 'academic'], D: [] },
    },
    cityhall: {
      name: 'CITY HALL', theme: 'cityhall', req: 'keys', reqName: '3 KEYS',
      boss: 'chairman', bossName: 'THE CHAIRMAN', final: true,
      roomEnemies: {},
    },
  };

  // ---- doors on the overworld -------------------------------------------------
  // x,y = top-left tile of the door block; w,h size; dungeon key
  const DOORS = [
    { sx: 1, sy: 1, x: 7, y: 2, w: 2, h: 1, dungeon: 'smith' },
    { sx: 1, sy: 3, x: 7, y: 3, w: 2, h: 1, dungeon: 'forbes' },
    { sx: 2, sy: 2, x: 10, y: 1, w: 2, h: 2, dungeon: 'thorne' },
    { sx: 3, sy: 2, x: 6, y: 1, w: 4, h: 3, dungeon: 'cityhall' },
  ];

  // ---- items, NPCs, enemies ----------------------------------------------------
  const ITEMS = [
    { sx: 3, sy: 0, x: 10, y: 5, kind: 'chest', item: 'torch' },      // Rail Trail
    { sx: 0, sy: 2, x: 6, y: 8, kind: 'chest', item: 'giftcard' },    // Paradise Pond
    { sx: 2, sy: 3, x: 7, y: 10, kind: 'chest', item: 'boomerang' },  // South Street
    { sx: 0, sy: 4, x: 10, y: 6, kind: 'chest', item: 'shield' },     // South Woods (guarded)
    { sx: 4, sy: 4, x: 10, y: 4, kind: 'item', item: 'amulet' },      // Pleasant St, behind breakable bushes
  ];

  const NPCS = [
    { sx: 2, sy: 3, x: 4, y: 3, name: 'vendor', text: 'Hey hero! Pumpkin pie is sold out, but take this advice: the boomerang on South Street comes in handy. It always comes back.' },
    { sx: 1, sy: 1, x: 8, y: 5, name: 'student', text: 'You\'re going into the Campus Center dungeon, right? Bring a TORCH. The tenure track is dark down there. And if you see THE TENURED... cite your sources.' },
    { sx: 4, sy: 2, x: 8, y: 4, name: 'fisher', text: 'The Connecticut don\'t bite. They\'ve heard worse arguments than yours. Say hi to the hermit in Lyman Woods for me.' },
    { sx: 0, sy: 3, x: 10, y: 6, name: 'hermit', text: 'Looking for the AMULET? I hid it on Pleasant Street, behind the thick bushes. Slash the bushes and the truth will set you free. Man.' },
    { sx: 3, sy: 2, x: 10, y: 8, name: 'guard', text: 'City Hall opens only for three keys — one from each of the city\'s old institutions. Smith, Forbes, and... yeah, don\'t ask me about Thorne\'s gift card.' },
    { sx: 0, sy: 4, x: 5, y: 10, name: 'dog', text: 'Woof. (The dog stares pointedly at a chest in South Woods, then back at you. Much bark. Very shield.)' },
    { sx: 2, sy: 0, x: 10, y: 5, name: 'student', text: 'Fake Northampton here, real stress there. The Rail Trail has a torch chest — really. Stop staring at my latte.' },
  ];

  const ENEMIES = [
    { sx: 0, sy: 0, x: 14, y: 8, kind: 'academic' },
    { sx: 1, sy: 0, x: 10, y: 5, kind: 'social' },
    { sx: 2, sy: 0, x: 10, y: 6, kind: 'nepo' },
    { sx: 3, sy: 0, x: 6, y: 8, kind: 'academic' },
    { sx: 0, sy: 1, x: 10, y: 6, kind: 'academic' },
    { sx: 0, sy: 1, x: 16, y: 10, kind: 'academic' },
    { sx: 2, sy: 1, x: 10, y: 5, kind: 'social' },
    { sx: 3, sy: 1, x: 10, y: 6, kind: 'nepo' },
    { sx: 4, sy: 1, x: 10, y: 5, kind: 'social' },
    { sx: 1, sy: 2, x: 10, y: 5, kind: 'academic' },
    { sx: 2, sy: 2, x: 6, y: 8, kind: 'nepo' },
    { sx: 2, sy: 2, x: 15, y: 10, kind: 'social' },
    { sx: 3, sy: 3, x: 10, y: 5, kind: 'social' },
    { sx: 4, sy: 3, x: 8, y: 6, kind: 'academic' },
    { sx: 1, sy: 4, x: 10, y: 5, kind: 'nepo' },
    { sx: 2, sy: 4, x: 10, y: 8, kind: 'social' },
    { sx: 3, sy: 4, x: 8, y: 5, kind: 'academic' },
    { sx: 3, sy: 4, x: 15, y: 9, kind: 'academic' },
    { sx: 0, sy: 4, x: 13, y: 6, kind: 'academic' },   // guards the shield chest
    { sx: 0, sy: 3, x: 6, y: 9, kind: 'nepo' },
  ];

  const START = { sx: 2, sy: 3, x: 10, y: 6 };

  // ---- ASCII parsing -----------------------------------------------------------
  function parseScreen(rows) {
    const map = {
      '.': T.GRASS, 'T': T.TREE, '~': T.WATER, '=': T.BRIDGE, 'p': T.PATH,
      'o': T.ROAD, '#': T.WALL, 'B': T.WALL2, 'D': T.DOOR, 'C': T.DOORC,
      'r': T.ROCK, 'f': T.FLOWER, 's': T.SAND, 'S': T.SIGN, '_': T.PATH,
      'x': T.BUSH,
    };
    const tiles = [];
    const breakable = [];
    for (let y = 0; y < 13; y++) {
      const row = [];
      const brow = [];
      const line = rows[y];
      for (let x = 0; x < 20; x++) {
        const ch = line[x];
        row.push(map[ch] !== undefined ? map[ch] : T.GRASS);
        brow.push(ch === 'x');
      }
      tiles.push(row);
      breakable.push(brow);
    }
    return { tiles, breakable };
  }

  const SOLID = null; // filled by main (needs T)

  global.WORLD_NAMES = NAMES;
  global.OVERWORLD = OVERWORLD;
  global.DUNGEONS = DUNGEONS;
  global.DOORS = DOORS;
  global.ITEMS = ITEMS;
  global.NPCS = NPCS;
  global.ENEMIES = ENEMIES;
  global.START = START;
  global.parseScreen = parseScreen;
  global.buildRooms = buildRooms;
  global.buildCityHall = buildCityHall;
})(typeof window !== 'undefined' ? window : globalThis);