/* The Legend of Noho — game engine (main.js) */
(function () {
'use strict';

const T = TILES, VW = ENT.VW, VH = ENT.VH, HUD = 32;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

// splash art reused as the title-screen backdrop (also precached by sw.js)
const SPLASH = new Image();
SPLASH.src = 'title-screen.jpeg?v=20261206g';

/* ---------- scaling ---------- */
let SCALE = 2;
function fit() {
  const s = Math.max(1, Math.floor(Math.min(window.innerWidth / VW, window.innerHeight / (VH + HUD))));
  SCALE = s;
  cv.style.width = (VW * s) + 'px';
  cv.style.height = ((VH + HUD) * s) + 'px';
}
window.addEventListener('resize', fit);
fit();

/* ---------- save ---------- */
const SAVE_KEY = 'noho-save-v1';
function blankSave() {
  return {
    map: 'ow', dun: 'smith', room: 'A', sx: START.sx, sy: START.sy, x: START.x * 16, y: START.y * 16,
    hearts: 6, maxHp: 6,
    items: { boomerang: false, shield: false, torch: false, amulet: false, giftcard: false },
    keys: 0, opened: [], bushes: [], crates: [], beaten: [],
    pieTaken: false, amuletRevealed: false,
    sound: true, music: true, victory: false
  };
}
let save = blankSave();
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && s.items) { save = Object.assign(blankSave(), s); return true; }
  } catch (e) {}
  return false;
}
function wipeSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

/* ---------- world construction ---------- */
// pre-render every overworld screen
const OW_CANVAS = {};   // "sx,sy" -> canvas (320x208)
const OW_GRIDS = {};    // mutable tile grids (bushes get cut)
function screenKey(sx, sy) { return sx + ',' + sy; }
function copyGrid(g) { return g.map(r => r.slice()); }
function buildOverworld() {
  for (let i = 0; i < OVERWORLD.length; i++) {
    const sx = i % 6, sy = (i / 6) | 0;
    const tiles = copyGrid(parseScreen(OVERWORLD[i]).tiles);
    for (const b of save.bushes) {           // restore cut bushes
      const p = b.split(',');
      if (+p[0] === sx && +p[1] === sy) tiles[+p[3]][+p[2]] = T.GRASS;
    }
    OW_GRIDS[screenKey(sx, sy)] = tiles;
  }
  stampCityLimits();
  for (let i = 0; i < OVERWORLD.length; i++) {
    const sx = i % 6, sy = (i / 6) | 0;
    const c = document.createElement('canvas'); c.width = VW; c.height = VH;
    paintGrid(c.getContext('2d'), OW_GRIDS[screenKey(sx, sy)], null);
    OW_CANVAS[screenKey(sx, sy)] = c;
  }
}
// Perimeter screens get a tree line on their off-map edges so it is
// obvious there is no town beyond them. Edges that connect to a
// neighbouring screen are left untouched, so routes stay open.
function stampCityLimits() {
  for (let sy = 0; sy < 5; sy++) {
    for (let sx = 0; sx < 6; sx++) {
      const top = sy === 0, bot = sy === 4, lef = sx === 0, rig = sx === 5;
      if (!top && !bot && !lef && !rig) continue;
      const tiles = OW_GRIDS[screenKey(sx, sy)];
      for (let ty = 0; ty < 13; ty++) {
        for (let tx = 0; tx < 20; tx++) {
          const edge = (top && ty === 0) || (bot && ty === 12) ||
            (lef && tx === 0) || (rig && tx === 19);
          if (edge && !ENT.SOLID.has(tiles[ty][tx])) tiles[ty][tx] = T.TREE;
        }
      }
    }
  }
}
function paintGrid(g, tiles, theme) {
  for (let ty = 0; ty < 13; ty++) for (let tx = 0; tx < 20; tx++) {
    paintTile(g, tiles[ty][tx], tx * 16, ty * 16, tileHash(tx, ty), theme || null);
  }
}

// dungeon room canvases (rebuilt when crates/bushes change)
const ROOM_CANVAS = {};  // dungeonId -> {room -> canvas}
const ROOM_GRIDS = {};   // dungeonId -> {room -> tile grid}
function buildDungeonRooms(dungeonId) {
  const D = DUNGEONS[dungeonId];
  const defs = dungeonId === 'cityhall' ? window.buildCityHall(T) : window.buildRooms(T);
  if (!ROOM_GRIDS[dungeonId]) ROOM_GRIDS[dungeonId] = {};
  if (!ROOM_CANVAS[dungeonId]) ROOM_CANVAS[dungeonId] = {};
  for (const key in defs) {
    const tiles = copyGrid(defs[key]);       // defs[key] IS the tile grid
    for (const cr of save.crates) {          // restore cut crates
      const p = cr.split(',');
      if (p[0] === dungeonId && p[1] === key) tiles[+p[3]][+p[2]] = T.DFLOOR;
    }
    ROOM_GRIDS[dungeonId][key] = tiles;
    const c = document.createElement('canvas'); c.width = VW; c.height = VH;
    const g = c.getContext('2d');
    paintGrid(g, tiles, D.theme);
    ROOM_CANVAS[dungeonId][key] = c;
  }
}
function repaintRoom(dungeonId, room) {
  const c = ROOM_CANVAS[dungeonId][room];
  const g = c.getContext('2d');
  g.clearRect(0, 0, VW, VH);
  paintGrid(g, ROOM_GRIDS[dungeonId][room], DUNGEONS[dungeonId].theme);
}

/* ---------- game state ---------- */
const G = {
  state: 'title',          // title | play | dialogue | itemget | dead | victory | pause | transition
  menu: null,              // title menu state
  p: null,                 // player
  enemies: [], projs: [], pickups: [], npcs: [], chests: [], parts: [],
  boss: null, bossKind: null,
  screenName: '',
  slide: null,             // {dir, fromCanvas, toCanvas, t, cb}
  msg: null,               // {text, t}
  dlg: null,               // {name, lines, i, char}
  itemGet: null,           // {name, t}
  deadT: 0,
  victoryT: 0,
  shakeT: 0,
  tick: 0,
  music: null,
  paused: false,
  menuSel: 0,
  pauseSel: 0,
  hasSave: false,
  bossBar: 0,
  mapOpen: false,         // big-map overlay (freezes play)
  controlsOpen: false,    // controls panel inside pause
  limitT: 0,              // cooldown for the city-limits bump message
};
window.G = G; // debug

function curTiles() {
  if (save.map === 'ow') return OW_GRIDS[screenKey(save.sx, save.sy)];
  return ROOM_GRIDS[save.dun] && ROOM_GRIDS[save.dun][save.room];
}
function curCanvas() {
  if (save.map === 'ow') return OW_CANVAS[screenKey(save.sx, save.sy)];
  return ROOM_CANVAS[save.dun] && ROOM_CANVAS[save.dun][save.room];
}
function areaName() {
  if (save.map === 'ow') {
    const row = WORLD_NAMES[save.sy];
    return (row && row[save.sx]) || 'Northampton';
  }
  const D = DUNGEONS[save.dun];
  if (save.dun === 'cityhall') return 'City Hall — ' + (save.room === 'foyer' ? 'Foyer' : 'Council Chamber');
  return D.name + ' — Room ' + save.room;
}
function musicFor() {
  if (save.map === 'ow') return 'overworld';
  if (G.boss) return 'boss';
  return 'dungeon';
}
function setMusic(name) {
  if (G.music === name) return;
  G.music = name;
  AUDIO.playMusic(name);
}

/* ---------- entity setup ---------- */
function makePlayerAt(x, y) { const p = ENT.makePlayer(x, y); p.noExitT = 0; p.swingId = 0; return p; }

function spawnOverworldEntities() {
  G.enemies = []; G.projs = []; G.pickups = []; G.npcs = []; G.chests = [];
  const k = screenKey(save.sx, save.sy);
  for (const e of ENEMIES) if (screenKey(e.sx, e.sy) === k)
    G.enemies.push(ENT.makeEnemy(e.kind, e.x * 16, e.y * 16));
  for (const n of NPCS) if (screenKey(n.sx, n.sy) === k)
    G.npcs.push(ENT.makeNPC(n));
  // chests (only if not opened)
  for (const it of ITEMS) {
    if (screenKey(it.sx, it.sy) !== k) continue;
    const key = it.sx + ',' + it.sy + ',' + it.x + ',' + it.y;
    if (it.kind === 'chest' && save.opened.indexOf(key) >= 0) continue;
    const c = ENT.makeChest(it);
    c.defKey = key;
    G.chests.push(c);
  }
  // loose items
  for (const it of ITEMS) {
    if (it.kind !== 'item') continue;
    if (screenKey(it.sx, it.sy) !== k) continue;
    if (it.item === 'amulet' && !save.amuletRevealed) continue;
    if (itemTaken(it.item)) continue;
    G.pickups.push(ENT.makePickup(it.item, it.x * 16 + 8, it.y * 16 + 8));
  }
  // revealed amulet persists as pickup only once
}
function itemTaken(name) {
  switch (name) {
    case 'boomerang': return save.items.boomerang;
    case 'shield': return save.items.shield;
    case 'torch': return save.items.torch;
    case 'amulet': return save.items.amulet;
    case 'giftcard': return save.items.giftcard;
    default: return false;
  }
}

function spawnRoomEntities() {
  G.enemies = []; G.projs = []; G.pickups = []; G.npcs = []; G.chests = [];
  G.boss = null; G.bossKind = null;
  const D = DUNGEONS[save.dun];
  // pie hidden in the crate at (15,6) of room C (crate must have been cut)
  if (save.dun === 'smith' && save.room === 'C' && !save.pieTaken &&
      save.crates.indexOf('smith,C,15,6') >= 0) {
    G.pickups.push(ENT.makePickup('pie', 15 * 16 + 8, 6 * 16 + 8));
  }
  // room enemies
  const kinds = (D.roomEnemies && D.roomEnemies[save.room]) || [];
  if (kinds.length) {
    const spots = kinds.length === 1 ? [[10, 6]] : [[7, 5], [13, 8], [10, 9]];
    kinds.forEach((kind, i) => {
      const [x, y] = spots[i % spots.length];
      const e = ENT.makeEnemy(kind, x * 16, y * 16, { dungeon: true });
      G.enemies.push(e);
    });
  }
  // mini-boss / final boss room
  const bossRoom = save.dun === 'cityhall' ? 'arena' : 'D';
  if (save.room === bossRoom && D.boss && !isBeaten(save.dun)) {
    G.bossKind = D.boss;
    G.boss = ENT.makeBoss(D.boss, 10 * 16, 4 * 16);
  }
}
function isBeaten(dun) { return save.beaten.indexOf(dun) >= 0; }
function markBeaten(dun) { if (save.beaten.indexOf(dun) < 0) save.beaten.push(dun); writeSave(); }

function enterScreen(sx, sy) {
  save.map = 'ow'; save.sx = sx; save.sy = sy;
  spawnOverworldEntities();
  G.screenName = (WORLD_NAMES[sy] && WORLD_NAMES[sy][sx]) || 'Northampton';
  setMusic('overworld');
  writeSave();
}
function enterDungeon(id) {
  save.map = 'dun'; save.dun = id;
  save.room = id === 'cityhall' ? 'foyer' : 'A';
  if (!ROOM_CANVAS[id]) buildDungeonRooms(id);
  spawnRoomEntities();
  G.screenName = DUNGEONS[id].name;
  setMusic('dungeon');
  writeSave();
}
function enterRoom(dun, room, fromEdge) {
  save.dun = dun; save.room = room;
  spawnRoomEntities();
  setMusic(G.boss ? 'boss' : 'dungeon');
  writeSave();
}

/* ---------- doors ---------- */
function doorAt() {
  if (save.map !== 'ow') return null;
  const p = G.p;
  for (const d of DOORS) {
    if (d.sx !== save.sx || d.sy !== save.sy) continue;
    const r = { x: d.x * 16 - 6, y: d.y * 16 - 6, w: d.w * 16 + 12, h: d.h * 16 + 12 };
    if (ENT.boxHit(p, r)) return d;
  }
  return null;
}
function reqMet(d) {
  const D = DUNGEONS[d.dungeon];
  if (!D.req) return true;
  if (d.dungeon === 'cityhall') return save.keys >= 3;
  return !!save.items[D.req];
}
function tryEnterDoor(d) {
  if (reqMet(d)) {
    AUDIO.sfx('door');
    enterDungeon(d.dungeon);
    // place player just inside the first room, away from the exit edge
    const spot = d.dungeon === 'cityhall'
      ? findSpot(ROOM_GRIDS.cityhall.foyer, 34, 90)
      : findSpot(ROOM_GRIDS[d.dungeon].A, 154, 168);
    G.p.x = spot.x; G.p.y = spot.y;
    G.p.noExitT = 0.7;
  } else {
    let msg = 'You need the ' + DUNGEONS[d.dungeon].reqName + '!';
    if (d.dungeon === 'cityhall') msg = 'The City Hall doors are locked. Find all 3 keys!';
    showMsg(msg);
    AUDIO.sfx('cancel');
    G.p.noExitT = 0.9;
  }
}
function findSpot(tiles, px, py) {
  // spiral search for a non-solid 12x12 top-left position
  const ok = (x, y) =>
    !ENT.solidAt(tiles, x + 2, y + 2) && !ENT.solidAt(tiles, x + 9, y + 2) &&
    !ENT.solidAt(tiles, x + 2, y + 9) && !ENT.solidAt(tiles, x + 9, y + 9);
  for (let r = 0; r < 48; r++) {
    for (let a = 0; a < 20; a++) {
      const ang = a / 20 * Math.PI * 2 + r * 0.3;
      const x = Math.round(px + Math.cos(ang) * r * 6) - 6;
      const y = Math.round(py + Math.sin(ang) * r * 6) - 6;
      if (x >= 0 && y >= 0 && x <= 308 && y <= 196 && ok(x, y)) return { x, y };
    }
  }
  return { x: px, y: py };
}

/* ---------- messages / dialogue / item-get ---------- */
function showMsg(text, t) { G.msg = { text, t: t || 2.2 }; }
function startDialogue(name, lines) {
  // Pre-wrap every line and paginate 3 display lines per page so long
  // NPC text can never overflow the dialogue box.
  const pages = [];
  for (const raw of lines) {
    const ls = wrapToLines(raw, VW - 36);
    for (let i = 0; i < ls.length; i += 3) pages.push(ls.slice(i, i + 3));
  }
  if (!pages.length) pages.push(['...']);
  G.dlg = { name, pages, i: 0, char: 0, done: false, lastWhole: -1 };
  G.state = 'dialogue';
}
function giveItem(name) {
  G.itemGet = { name, t: 0 };
  G.state = 'itemget';
  AUDIO.sfx('item');
}
const ITEM_NAMES = {
  boomerang: 'BOOMERANG', shield: 'SHIELD', torch: 'TORCH',
  amulet: 'AMULET OF PARADISE', giftcard: 'THORNE\u2019S GIFT CARD',
  key: 'DUNGEON KEY', heart: 'HEART', pie: 'PUMPKIN PIE',
};

/* ---------- particles ---------- */
function burst(x, y, color, n, spd) {
  for (let i = 0; i < (n || 10); i++) {
    const a = Math.random() * Math.PI * 2, s = (spd || 40) * (0.4 + Math.random() * 0.8);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, t: 0.5 + Math.random() * 0.4, color });
  }
}

/* ---------- boot ---------- */
G.hasSave = hasSave();
loadSave();
buildOverworld();          // after load: applies saved bush cuts
AUDIO.setEnabled(save.sound);
AUDIO.setMusic(save.music);

let last = 0;
let lastState = G.state;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  update(dt);
  // On any state change, drop button edges left over from the old state so
  // e.g. a SELECT tapped on the title can't pop the map open a frame later.
  if (G.state !== lastState) { lastState = G.state; INPUT.clearPressed(); }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt) {
  G.tick += dt;
  if (G.msg) { G.msg.t -= dt; if (G.msg.t <= 0) G.msg = null; }
  if (G.shakeT > 0) G.shakeT -= dt;
  updateParts(dt);
  if (G.slide) { updateSlide(dt); return; }   // screen transition in progress
  if (G.state === 'title') updateTitle(dt);
  else if (G.state === 'play') updatePlay(dt);
  else if (G.state === 'dialogue') updateDialogue(dt);
  else if (G.state === 'itemget') updateItemGet(dt);
  else if (G.state === 'dead') updateDead(dt);
  else if (G.state === 'victory') updateVictory(dt);
  else if (G.state === 'pause') updatePause(dt);
}
function updateParts(dt) {
  for (const p of G.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; }
  G.parts = G.parts.filter(p => p.t > 0);
}
/* ---------- room graphs ---------- */
const LINKS = {
  A: { up: 'C', right: 'B' },              // down = exit
  B: { up: 'D', left: 'A' },
  C: { down: 'A', right: 'D' },
  D: { down: 'B', left: 'C' },
};
const CITY_LINKS = { foyer: { right: 'arena' }, arena: { left: 'foyer' } }; // foyer left = exit
const EXIT_EDGE = { A: 'down', foyer: 'left' };

/* ---------- slides ---------- */
function startSlide(dir, toCanvas, cb, p1) {
  // p0/p1 are the player's exit and entry spots; the renderer lerps
  // between them in view space so the sprite tracks the panning world.
  G.slide = {
    dir, from: curCanvas(), to: toCanvas, t: 0, dur: 0.26, cb,
    p0: { x: G.p.x, y: G.p.y }, p1,
  };
}
function updateSlide(dt) {
  G.slide.t += dt;
  if (G.slide.t >= G.slide.dur) {
    const cb = G.slide.cb;
    G.slide = null;
    if (cb) cb();
  }
}
function slideOffset(dir, pr) {
  // The world slides opposite to the direction of travel, so the player
  // appears to walk continuously out of one screen and into the next.
  const dx = Math.round(pr * VW);
  const dy = Math.round(pr * VH);
  if (dir === 'up') return { fx: 0, fy: dy, tx: 0, ty: dy - VH };
  if (dir === 'down') return { fx: 0, fy: -dy, tx: 0, ty: VH - dy };
  if (dir === 'left') return { fx: dx, fy: 0, tx: dx - VW, ty: 0 };
  return { fx: -dx, fy: 0, tx: VW - dx, ty: 0 };
}

/* ---------- player ---------- */
let uid = 1;
function applyItemsToPlayer() {
  const p = G.p;
  p.hasBoomerang = save.items.boomerang;
  p.hasShield = save.items.shield;
  p.hasTorch = save.items.torch;
  p.hasAmulet = save.items.amulet;
  p.hasGiftcard = save.items.giftcard;
  p.keys = save.keys;
}

function spawnProj(name, cx, cy, vx, vy, owner, homing) {
  G.projs.push(ENT.makeProj(name, cx, cy, vx, vy, owner, homing));
}

function hurtPlayer(dmg, fromX, fromY) {
  const p = G.p;
  if (p.invT > 0 || p.dead || G.state !== 'play') return;
  // shield: blocks frontal projectiles (handled by caller for projs); contact always hurts
  p.hp -= dmg;
  p.invT = 1.2;
  G.shakeT = 0.25;
  AUDIO.sfx('hurt');
  const pcx = p.x + 6, pcy = p.y + 6;
  const a = Math.atan2(pcy - fromY, pcx - fromX);
  p.knock = { vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, t: 0.18 };
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true;
    AUDIO.sfx('die');
    burst(pcx, pcy, '#ff5555', 18, 70);
    G.state = 'dead'; G.deadT = 0;
  }
}

function damageEnemy(e, dmg, fromX, fromY) {
  e.hp -= dmg;
  e.hurtT = 0.2;
  const a = Math.atan2(e.y + 6 - fromY, e.x + 6 - fromX);
  e.knock = { vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, t: 0.15 };
  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    AUDIO.sfx('enemyDie');
    burst(e.x + 6, e.y + 6, '#ffd23e', 12, 60);
    for (let i = 0; i < e.hearts; i++) {
      G.pickups.push(ENT.makePickup('heart', e.x + 6 + (i - (e.hearts - 1) / 2) * 12, e.y + 6));
    }
  } else {
    AUDIO.sfx('hit');
  }
}

function damageBoss(b, dmg, fromX, fromY) {
  if (b.state === 'spawn') return;
  b.hp -= dmg;
  b.hurtT = 0.2;
  const a = Math.atan2(b.y + 12 - fromY, b.x + 12 - fromX);
  b.knock = { vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, t: 0.12 };
  AUDIO.sfx('bosshit');
  if (b.hp <= 0 && !b.dead) {
    b.dead = true;
    AUDIO.sfx('enemyDie');
    burst(b.x + 12, b.y + 12, '#ff8c1a', 26, 90);
    G.shakeT = 0.4;
    onBossDefeated();
  }
}

function onBossDefeated() {
  const D = DUNGEONS[save.dun];
  markBeaten(save.dun);
  G.projs = [];
  if (D.final) {
    save.victory = true;
    writeSave();
    G.victoryT = 0;
    setTimeout(function () { if (G.state === 'play' || G.state === 'dead') { G.state = 'victory'; setMusic('victory'); AUDIO.sfx('victory'); } }, 1400);
  } else {
    setMusic('dungeon');
    const b = G.boss;
    G.pickups.push(ENT.makePickup('key', b.x + 12, b.y + 12));
    showMsg(D.bossName + ' is defeated! Grab the key!');
  }
}

/* ---------- interactions ---------- */
function tryInteract() {
  const p = G.p, pcx = p.x + 6, pcy = p.y + 6;
  for (const n of G.npcs) {
    if (ENT.dist(pcx, pcy, n.x + 6, n.y + 6) < 22) {
      AUDIO.sfx('text');
      startDialogue(n.name, [n.text]);
      return true;
    }
  }
  for (const c of G.chests) {
    // chests are solid, so test proximity instead of overlap
    if (!c.opened && ENT.dist(pcx, pcy, c.x + 8, c.y + 8) < 21) {
      c.opened = true;
      AUDIO.sfx('chest');
      const key = c.defKey;
      if (key && save.opened.indexOf(key) < 0) save.opened.push(key);
      G.pickups.push(ENT.makePickup(c.item, c.x + 8, c.y - 4));
      writeSave();
      return true;
    }
  }
  return false;
}

function cutTileAt(px, py) {
  // returns true if a bush/crate was cut
  const tiles = curTiles();
  if (!tiles) return false;
  const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
  if (tx < 0 || ty < 0 || tx > 19 || ty > 12) return false;
  const id = tiles[ty][tx];
  if (id !== T.BUSH && id !== T.CRATE) return false;
  tiles[ty][tx] = (save.map === 'ow') ? T.GRASS : T.DFLOOR;
  AUDIO.sfx(id === T.BUSH ? 'bush' : 'crate');
  burst(tx * 16 + 8, ty * 16 + 8, id === T.BUSH ? '#3e8948' : '#a8743a', 8, 50);
  if (save.map === 'ow') {
    const bk = save.sx + ',' + save.sy + ',' + tx + ',' + ty;
    if (save.bushes.indexOf(bk) < 0) { save.bushes.push(bk); writeSave(); }
    const c = OW_CANVAS[screenKey(save.sx, save.sy)];
    paintGrid(c.getContext('2d'), tiles, null);
    if (save.sx === 4 && save.sy === 4 && !save.amuletRevealed) {
      save.amuletRevealed = true;
      writeSave();
      G.pickups.push(ENT.makePickup('amulet', 10 * 16 + 8, 4 * 16 + 8));
      showMsg('Something glints behind the bushes...');
    }
  } else {
    const ck = save.dun + ',' + save.room + ',' + tx + ',' + ty;
    if (save.crates.indexOf(ck) < 0) { save.crates.push(ck); writeSave(); }
    repaintRoom(save.dun, save.room);
    if (save.dun === 'smith' && save.room === 'C' && tx === 15 && ty === 6 && !save.pieTaken) {
      if (!G.pickups.some(pk => pk.pname === 'pie')) {
        G.pickups.push(ENT.makePickup('pie', 15 * 16 + 8, 6 * 16 + 8));
      }
    }
  }
  return true;
}

function collectPickup(pk) {
  const p = G.p;
  pk.dead = true;
  switch (pk.pname) {
    case 'heart':
      if (p.hp < p.maxHp) { p.hp++; AUDIO.sfx('heart'); }
      break;
    case 'key':
      save.keys = p.keys = Math.min(3, p.keys + 1);
      AUDIO.sfx('key');
      showMsg('DUNGEON KEY!  (' + save.keys + ' / 3)');
      writeSave();
      break;
    case 'pie':
      if (!save.pieTaken) {
        save.pieTaken = true;
        p.maxHp++; p.hp = p.maxHp;
        save.maxHp = p.maxHp;
        AUDIO.sfx('heal');
        showMsg('PUMPKIN PIE! Maximum hearts up!');
        writeSave();
      }
      break;
    case 'boomerang': save.items.boomerang = true; p.hasBoomerang = true; writeSave(); giveItem('boomerang'); break;
    case 'shield': save.items.shield = true; p.hasShield = true; writeSave(); giveItem('shield'); break;
    case 'torch': save.items.torch = true; p.hasTorch = true; writeSave(); giveItem('torch'); break;
    case 'amulet': save.items.amulet = true; p.hasAmulet = true; writeSave(); giveItem('amulet'); break;
    case 'giftcard': save.items.giftcard = true; p.hasGiftcard = true; writeSave(); giveItem('giftcard'); break;
  }
}


/* ============================ PART 3: PLAY + STATES ============================ */

const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function overNeighbor(sx, sy, dir) {
  const nx = sx + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
  const ny = sy + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0);
  if (nx < 0 || ny < 0 || nx > 5 || ny > 4) return null;
  const key = screenKey(nx, ny);
  if (!OW_GRIDS[key]) return null;
  return { sx: nx, sy: ny, tiles: OW_GRIDS[key], canvas: OW_CANVAS[key] };
}
function roomLink(dir) {
  const links = save.dun === 'cityhall' ? CITY_LINKS : LINKS;
  const L = links[save.room];
  return (L && L[dir]) || null;
}
// just-inside-the-opposite-edge spot for a slide in direction `dir`
// onto `tiles`, using the player's current cross-axis position
function placeAtEdgeSpot(dir, tiles) {
  const p = G.p;
  let tx = p.x + 6, ty = p.y + 6;
  if (dir === 'up') ty = VH - 14;
  else if (dir === 'down') ty = 14;
  else if (dir === 'left') tx = VW - 14;
  else tx = 14;
  return findSpot(tiles, tx, ty);
}
// after a slide completes, place the player just inside the opposite edge
function placeAtEdge(dir) {
  const spot = placeAtEdgeSpot(dir, curTiles());
  G.p.x = spot.x; G.p.y = spot.y;
  G.p.noExitT = 0.35;
}

function slideToScreen(nb, dir) {
  const spot = placeAtEdgeSpot(dir, nb.tiles);
  startSlide(dir, nb.canvas, function () {
    enterScreen(nb.sx, nb.sy);
    G.p.x = spot.x; G.p.y = spot.y;
    G.p.noExitT = 0.35;
  }, spot);
}
function slideToRoom(room, dir) {
  const dun = save.dun;
  const spot = placeAtEdgeSpot(dir, ROOM_GRIDS[dun][room]);
  startSlide(dir, ROOM_CANVAS[dun][room], function () {
    enterRoom(dun, room, dir);
    G.p.x = spot.x; G.p.y = spot.y;
    G.p.noExitT = 0.35;
  }, spot);
}
function exitDungeon() {
  const dun = save.dun;
  let d = null;
  for (const dd of DOORS) if (dd.dungeon === dun) { d = dd; break; }
  AUDIO.sfx('warp');
  if (!d) { enterScreen(START.sx, START.sy); return; }
  const tiles = OW_GRIDS[screenKey(d.sx, d.sy)];
  const spot = findSpot(tiles, (d.x + d.w / 2) * 16, (d.y + d.h) * 16 + 16);
  startSlide('down', OW_CANVAS[screenKey(d.sx, d.sy)], function () {
    enterScreen(d.sx, d.sy);
    G.p.x = spot.x; G.p.y = spot.y;
    G.p.noExitT = 0.5;
  }, spot);
}

function updatePlay(dt) {
  const p = G.p;
  const tiles = curTiles();
  if (!tiles) return;

  // Big-map overlay freezes the world. M (or the MAP button) opens it;
  // a/start/select close it. The map key is consumed-but-ignored while
  // open so a held M cannot ping-pong the overlay.
  if (G.mapOpen) {
    INPUT.consume('map');
    if (INPUT.consume('a') || INPUT.consume('start') || INPUT.consume('select')) {
      G.mapOpen = false; AUDIO.sfx('confirm');
    }
    return;
  }
  if (INPUT.consume('map')) { G.mapOpen = true; AUDIO.sfx('confirm'); return; }
  if (INPUT.consume('select')) { G.mapOpen = true; AUDIO.sfx('confirm'); return; }

  if (INPUT.consume('start')) { G.state = 'pause'; G.pauseSel = 0; AUDIO.sfx('confirm'); return; }

  if (p.invT > 0) p.invT -= dt;
  if (p.noExitT > 0) p.noExitT -= dt;
  if (p.atkT > 0) p.atkT -= dt;

  // periodic position save (for CONTINUE)
  G.saveT = (G.saveT || 0) + dt;
  if (G.saveT > 0.5) { G.saveT = 0; save.x = p.x; save.y = p.y; writeSave(); }

  /* --- movement --- */
  const locked = p.atkT > 0 || !!p.boomer;   // stand still while swinging / throwing
  if (p.knock) {
    const res = ENT.moveBox(p.x, p.y, p.knock.vx * dt, p.knock.vy * dt, p.w, p.h, tiles);
    p.x = res.x; p.y = res.y;
    p.knock.t -= dt;
    if (p.knock.t <= 0) p.knock = null;
    p.moving = false;
  } else if (!locked) {
    let mx = 0, my = 0;
    if (INPUT.left) mx -= 1;
    if (INPUT.right) mx += 1;
    if (INPUT.up) my -= 1;
    if (INPUT.down) my += 1;
    p.moving = (mx !== 0 || my !== 0);
    if (p.moving) {
      if (INPUT.up && !INPUT.down) p.dir = 'up';
      else if (INPUT.down && !INPUT.up) p.dir = 'down';
      else if (INPUT.left && !INPUT.right) p.dir = 'left';
      else if (INPUT.right && !INPUT.left) p.dir = 'right';
      const len = Math.sqrt(mx * mx + my * my);
      const ox = p.x, oy = p.y;
      const res = ENT.moveBox(p.x, p.y, (mx / len) * p.speed * dt, (my / len) * p.speed * dt, p.w, p.h, tiles);
      p.x = res.x; p.y = res.y;
      // NPCs and chests are solid
      for (const n of G.npcs) if (ENT.boxHit(p, n)) { p.x = ox; p.y = oy; break; }
      for (const c of G.chests) if (ENT.boxHit(p, c)) { p.x = ox; p.y = oy; break; }
      p.animT += dt;
      p.frame = Math.floor(p.animT * 8) % 2;
    } else { p.animT = 0; p.frame = 0; }
  } else {
    p.moving = false;
  }

  /* --- actions --- */
  if (INPUT.consume('a')) {
    const d = doorAt();
    if (d && p.noExitT <= 0) {
      tryEnterDoor(d);
    } else if (!tryInteract()) {
      if (p.atkT <= 0 && !p.boomer) {
        p.atkT = 0.22; p.swingId++;
        AUDIO.sfx('sword');
      }
    }
  }
  if (INPUT.consume('b')) {
    if (!p.hasBoomerang) {
      showMsg('FIND THE BOOMERANG CHEST FIRST!', 2.2);
    } else if (!p.boomer && p.atkT <= 0) {
      p.boomId = (p.boomId || 0) + 1;
      const v = DIRV[p.dir];
      p.boomer = {
        x: p.x + 2, y: p.y + 2, w: 8, h: 8,
        vx: v[0] * 170, vy: v[1] * 170,
        t: 0, ret: false, spin: 0, id: p.boomId,
      };
      AUDIO.sfx('throwb');
    }
  }

  /* --- sword hits --- */
  if (p.atkT > 0) {
    const sb = ENT.swordBox(p);
    if (sb) {
      const pcx = p.x + 6, pcy = p.y + 6;
      for (const e of G.enemies) {
        if (!e.dead && e.swingHit !== p.swingId && ENT.boxHit(sb, e)) {
          e.swingHit = p.swingId;
          damageEnemy(e, 1, pcx, pcy);
        }
      }
      if (G.boss && !G.boss.dead && G.boss.swingHit !== p.swingId && ENT.boxHit(sb, G.boss)) {
        G.boss.swingHit = p.swingId;
        damageBoss(G.boss, 1, pcx, pcy);
      }
      // sword tip cuts bushes / crates
      let tipX = sb.x + sb.w / 2, tipY = sb.y + sb.h / 2;
      if (p.dir === 'up') tipY = sb.y + 1;
      else if (p.dir === 'down') tipY = sb.y + sb.h - 2;
      else if (p.dir === 'left') tipX = sb.x + 1;
      else tipX = sb.x + sb.w - 2;
      cutTileAt(tipX, tipY);
    }
  }

  /* --- boomerang flight --- */
  if (p.boomer) {
    const bm = p.boomer;
    bm.t += dt; bm.spin += dt * 16;
    if (bm.ret) {
      const dx = (p.x + 6) - (bm.x + 4), dy = (p.y + 6) - (bm.y + 4);
      const dd = Math.sqrt(dx * dx + dy * dy) || 1;
      bm.x += dx / dd * 200 * dt;
      bm.y += dy / dd * 200 * dt;
      if (dd < 7) p.boomer = null;
    } else {
      if (bm.t > 0.5) bm.ret = true;
      const nx = bm.x + bm.vx * dt, ny = bm.y + bm.vy * dt;
      if (ENT.solidAt(tiles, nx + 4, ny + 4)) bm.ret = true;
      else { bm.x = nx; bm.y = ny; }
    }
    if (p.boomer) {
      const bm2 = p.boomer;
      for (const e of G.enemies) {
        if (!e.dead && e.bmHit !== bm2.id && ENT.boxHit(bm2, e)) {
          e.bmHit = bm2.id;
          e.stunT = Math.max(e.stunT, 1.6);
          damageEnemy(e, 1, bm2.x + 4, bm2.y + 4);
        }
      }
      if (G.boss && !G.boss.dead && G.boss.bmHit !== bm2.id && ENT.boxHit(bm2, G.boss)) {
        G.boss.bmHit = bm2.id;
        damageBoss(G.boss, 1, bm2.x + 4, bm2.y + 4);
      }
    }
  }

  /* --- enemies --- */
  for (const e of G.enemies) {
    if (e.dead) continue;
    ENT.updateEnemy(e, dt, p, tiles, spawnProj);
    if (!p.dead && p.invT <= 0 && ENT.boxHit(p, e)) hurtPlayer(1, e.x + 6, e.y + 6);
  }
  G.enemies = G.enemies.filter(e => !e.dead);

  /* --- boss --- */
  if (G.boss && !G.boss.dead) {
    ENT.updateBoss(G.boss, dt, p, tiles, spawnProj);
    if (!p.dead && p.invT <= 0 && ENT.boxHit(p, G.boss)) hurtPlayer(2, G.boss.x + 12, G.boss.y + 12);
    G.bossBar = G.boss.hp / G.boss.maxHp;
  } else {
    G.bossBar = 0;
  }

  /* --- projectiles --- */
  for (const pr of G.projs) {
    ENT.updateProj(pr, dt, p, tiles);
    if (pr.dead) continue;
    if (!p.dead && ENT.boxHit(p, pr)) {
      if (pr.owner === 'enemy') {
        // shield passively blocks frontal projectiles
        if (p.hasShield) {
          const v = DIRV[p.dir];
          const pl = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy) || 1;
          if ((v[0] * pr.vx + v[1] * pr.vy) / pl < -0.35) {
            pr.dead = true;
            AUDIO.sfx('shield');
            burst(pr.x + 4, pr.y + 4, '#9ad1ff', 6, 50);
            continue;
          }
        }
        if (p.invT <= 0) {
          hurtPlayer(1, pr.x + 4, pr.y + 4);
          pr.dead = true;
        }
      }
    }
  }
  G.projs = G.projs.filter(pr => !pr.dead);

  /* --- pickups / npcs --- */
  for (const pk of G.pickups) {
    ENT.updatePickup(pk, dt, p);
    if (!pk.dead && ENT.boxHit(p, pk)) collectPickup(pk);
  }
  G.pickups = G.pickups.filter(pk => !pk.dead);
  for (const n of G.npcs) ENT.updateNPC(n, dt);

  /* --- transitions --- */
  if (G.state !== 'play' || G.slide) return;   // item-get / dialogue may have taken over
  const pcx = p.x + 6, pcy = p.y + 6;
  if (p.noExitT > 0) return;
  if (save.map === 'ow') {
    // pushing against an off-map edge: remind the player where the
    // town ends (throttled so a held key doesn't spam the message)
    if (G.limitT > 0) G.limitT -= dt;
    const pushing =
      (INPUT.left && save.sx === 0 && p.x <= 20) ||
      (INPUT.right && save.sx === 5 && p.x >= VW - 30) ||
      (INPUT.up && save.sy === 0 && p.y <= 20) ||
      (INPUT.down && save.sy === 4 && p.y >= VH - 30);
    if (pushing && G.limitT <= 0) {
      showMsg('THE CITY LIMITS END HERE', 1.8);
      G.limitT = 2.6;
      AUDIO.sfx('bump');
    }
    let dir = null;
    if (pcy <= 6) dir = 'up';
    else if (pcy >= VH - 6) dir = 'down';
    else if (pcx <= 6) dir = 'left';
    else if (pcx >= VW - 6) dir = 'right';
    if (dir) {
      const nb = overNeighbor(save.sx, save.sy, dir);
      if (nb && !ENT.edgeBlocked(nb.tiles, dir, { x: pcx, y: pcy })) {
        slideToScreen(nb, dir);
      }
    }
  } else {
    if (ENT.tileAt(tiles, pcx, pcy) === T.EXIT) { exitDungeon(); return; }
    let dir = null;
    if (pcy <= 6 && roomLink('up')) dir = 'up';
    else if (pcy >= VH - 6 && roomLink('down')) dir = 'down';
    else if (pcx <= 6 && roomLink('left')) dir = 'left';
    else if (pcx >= VW - 6 && roomLink('right')) dir = 'right';
    if (dir) slideToRoom(roomLink(dir), dir);
  }
}

/* ---------- title ---------- */
function updateTitle(dt) {
  const opts = G.hasSave ? 2 : 1;
  if (G.menuSel >= opts) G.menuSel = 0;
  if (INPUT.consume('up') || INPUT.consume('down')) {
    G.menuSel = (G.menuSel + 1) % opts;
    AUDIO.sfx('select');
  }
  if (INPUT.consume('start') || INPUT.consume('a')) {
    if (G.menuSel === 1 && G.hasSave) startGame(true);
    else startGame(false);
  }
}

/* ---------- dialogue ---------- */
function updateDialogue(dt) {
  const d = G.dlg;
  if (!d) { G.state = 'play'; return; }
  const page = d.pages[d.i];
  let total = 0;
  for (const l of page) total += l.length;
  if (!d.done) {
    d.char += dt * 32;
    const whole = Math.floor(d.char);
    if (whole !== d.lastWhole) {
      d.lastWhole = whole;
      if (whole % 3 === 0 && whole < total) AUDIO.sfx('text');
    }
    if (d.char >= total) { d.char = total; d.done = true; }
  }
  if (INPUT.consume('a') || INPUT.consume('start')) {
    if (!d.done) { d.char = total; d.done = true; }
    else if (d.i < d.pages.length - 1) {
      d.i++; d.char = 0; d.done = false; d.lastWhole = -1;
      AUDIO.sfx('text');
    } else { G.dlg = null; G.state = 'play'; }
  }
}

/* ---------- item get ---------- */
function updateItemGet(dt) {
  const ig = G.itemGet;
  ig.t += dt;
  if (ig.t > 0.5 && (INPUT.consume('a') || INPUT.consume('start') || ig.t > 2.6)) {
    G.itemGet = null;
    G.state = 'play';
  }
}

/* ---------- dead: respawn full hearts, keep items ---------- */
function updateDead(dt) {
  G.deadT += dt;
  if (G.deadT > 1.6) {
    const p = G.p;
    p.hp = p.maxHp; p.dead = false; p.invT = 1.5; p.knock = null;
    if (save.map === 'dun') {
      // died inside a dungeon: wake at that dungeon's entrance room,
      // not back outside in town
      enterDungeon(save.dun);
      const spot = save.dun === 'cityhall'
        ? findSpot(ROOM_GRIDS.cityhall.foyer, 34, 90)
        : findSpot(ROOM_GRIDS[save.dun].A, 154, 168);
      p.x = spot.x; p.y = spot.y;
    } else {
      enterScreen(START.sx, START.sy);
      const tiles = OW_GRIDS[screenKey(START.sx, START.sy)];
      const spot = findSpot(tiles, START.x * 16, START.y * 16);
      p.x = spot.x; p.y = spot.y;
    }
    p.noExitT = 0.6;
    G.state = 'play';
    writeSave();
  }
}

/* ---------- victory ---------- */
function updateVictory(dt) {
  G.victoryT += dt;
  if (Math.random() < dt * 3) {
    const colors = ['#ffd23e', '#ff5555', '#55ff88', '#55aaff', '#ff88ff'];
    burst(40 + Math.random() * 240, 30 + Math.random() * 120,
      colors[(Math.random() * colors.length) | 0], 16, 80);
  }
  if (G.victoryT > 2 && (INPUT.consume('a') || INPUT.consume('start'))) quitToTitle();
}

/* ---------- pause ---------- */
function updatePause(dt) {
  if (G.controlsOpen) {
    if (INPUT.consume('select') || INPUT.consume('a') || INPUT.consume('start')) {
      G.controlsOpen = false; AUDIO.sfx('select');
    }
    return;
  }
  // START toggles pause; SELECT backs out to play
  if (INPUT.consume('start')) { G.state = 'play'; AUDIO.sfx('confirm'); return; }
  if (INPUT.consume('select')) { G.state = 'play'; return; }
  if (INPUT.consume('up')) { G.pauseSel = (G.pauseSel + 5) % 6; AUDIO.sfx('select'); }
  if (INPUT.consume('down')) { G.pauseSel = (G.pauseSel + 1) % 6; AUDIO.sfx('select'); }
  if (INPUT.consume('a')) {
    if (G.pauseSel === 0) {
      G.state = 'play';
    } else if (G.pauseSel === 1) {
      save.sound = !save.sound; AUDIO.setEnabled(save.sound); writeSave(); AUDIO.sfx('confirm');
    } else if (G.pauseSel === 2) {
      save.music = !save.music; AUDIO.setMusic(save.music); writeSave(); AUDIO.sfx('confirm');
    } else if (G.pauseSel === 3) {
      G.state = 'play'; G.mapOpen = true; AUDIO.sfx('confirm');
    } else if (G.pauseSel === 4) {
      G.controlsOpen = true; AUDIO.sfx('confirm');
    } else {
      quitToTitle();
    }
  }
}

function quitToTitle() {
  writeSave();
  G.state = 'title';
  G.menuSel = 0; G.pauseSel = 0;
  G.slide = null;
  G.dlg = null; G.itemGet = null; G.msg = null;
  G.boss = null; G.bossBar = 0;
  G.p = null;
  AUDIO.stopMusic();
  G.music = null;
  G.hasSave = true;
}

/* ---------- game start / resume ---------- */
function startGame(continuing) {
  AUDIO.unlock();
  INPUT.clearPressed();
  if (continuing && loadSave()) {
    // keep the loaded save
  } else {
    wipeSave();
    save = blankSave();
    writeSave();
  }
  AUDIO.setEnabled(save.sound);
  AUDIO.setMusic(save.music);
  const p = makePlayerAt(save.x, save.y);
  p.hp = Math.max(1, Math.min(save.hearts, save.maxHp));
  p.maxHp = save.maxHp;
  G.p = p;
  applyItemsToPlayer();
  G.enemies = []; G.projs = []; G.pickups = []; G.npcs = []; G.chests = [];
  G.boss = null; G.bossKind = null; G.parts = [];
  G.msg = null; G.dlg = null; G.itemGet = null;
  G.slide = null; G.bossBar = 0; G.saveT = 0;
  if (save.map === 'dun') {
    if (!ROOM_CANVAS[save.dun]) buildDungeonRooms(save.dun);
    spawnRoomEntities();
    G.screenName = DUNGEONS[save.dun].name;
    setMusic('dungeon');
    const tiles = ROOM_GRIDS[save.dun] && ROOM_GRIDS[save.dun][save.room];
    if (tiles && ENT.solidAt(tiles, p.x + 6, p.y + 6)) {
      const spot = findSpot(tiles, p.x + 6, p.y + 6);
      p.x = spot.x; p.y = spot.y;
    }
  } else {
    spawnOverworldEntities();
    G.screenName = (WORLD_NAMES[save.sy] && WORLD_NAMES[save.sy][save.sx]) || 'Northampton';
    setMusic('overworld');
    const tiles = OW_GRIDS[screenKey(save.sx, save.sy)];
    if (tiles && ENT.solidAt(tiles, p.x + 6, p.y + 6)) {
      const spot = findSpot(tiles, p.x + 6, p.y + 6);
      p.x = spot.x; p.y = spot.y;
    }
  }
  p.noExitT = 0.5;
  G.state = 'play';
  G.hasSave = true;
}

/* ============================ PART 4: RENDER ============================ */

function text(str, x, y, col, size, align) {
  ctx.font = (size || 8) + 'px "Press Start 2P", monospace';
  ctx.textAlign = align || 'left';
  ctx.fillStyle = col || '#fff';
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}
function wrapText(str, x, y, maxW, lh, col) {
  ctx.font = '8px "Press Start 2P", monospace';
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillStyle = col; ctx.fillText(line, x, yy);
      line = w; yy += lh;
    } else line = test;
  }
  if (line) { ctx.fillStyle = col; ctx.fillText(line, x, yy); }
}
function wrapToLines(str, maxW) {
  ctx.font = '8px "Press Start 2P", monospace';
  const words = String(str).split(' ');
  const out = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; }
    else line = test;
  }
  if (line) out.push(line);
  return out;
}

function render() {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VW, VH + HUD);

  if (G.state === 'title') { renderTitle(); return; }

  let ox = 0, oy = 0;
  if (G.shakeT > 0) {
    ox = ((Math.random() * 5) | 0) - 2;
    oy = ((Math.random() * 5) | 0) - 2;
  }

  ctx.save();
  ctx.translate(ox, oy);
  if (G.slide) {
    const pr = Math.min(1, G.slide.t / G.slide.dur);
    const e = pr < 0.5 ? 2 * pr * pr : 1 - Math.pow(-2 * pr + 2, 2) / 2;
    const o = slideOffset(G.slide.dir, e);
    if (G.slide.from) ctx.drawImage(G.slide.from, o.fx, o.fy + HUD);
    if (G.slide.to) ctx.drawImage(G.slide.to, o.tx, o.ty + HUD);
    if (G.p) {
      // lerp the sprite in view space from the exit spot to the entry
      // spot so it never lags off-screen or pops when the slide ends
      let px = G.p.x + o.fx, py = G.p.y + o.fy + HUD;
      if (G.slide.p0 && G.slide.p1) {
        px = G.slide.p0.x + (G.slide.p1.x - G.slide.p0.x) * e;
        py = G.slide.p0.y + (G.slide.p1.y - G.slide.p0.y) * e + HUD;
      }
      drawPlayer(px, py, o.fx, o.fy);
    }
  } else {
    const c = curCanvas();
    if (c) ctx.drawImage(c, 0, HUD);
    renderEntities();
    if (save.map === 'dun' && G.p && G.p.hasTorch) renderTorch();
  }
  ctx.restore();

  renderHUD();
  renderOverlays();
}

function drawPlayer(px, py, ox, oy) {
  const p = G.p;
  if (!p || p.dead) return;
  ox = ox || 0; oy = oy || 0;
  if (p.invT > 0 && ((G.tick * 12) | 0) % 2 === 0) return;  // i-frame blink
  if (p.atkT > 0) {
    // sword (drawn under the player)
    const t = 1 - p.atkT / 0.22;
    const lunge = Math.sin(Math.min(1, t) * Math.PI) * 5;
    let sx = px - 2, sy = py - 2;
    if (p.dir === 'down') { sx = px; sy = py + 4 + lunge; }
    else if (p.dir === 'up') { sx = px; sy = py - 10 - lunge; }
    else if (p.dir === 'right') { sx = px + 6 + lunge; sy = py - 2; }
    else { sx = px - 10 - lunge; sy = py - 2; }
    ctx.drawImage(SPR.sword(p.dir, 0), sx, sy);
  }
  ctx.drawImage(SPR.player(p.dir, p.frame), px - 2, py - 2);
  if (p.boomer) {
    const bm = p.boomer;
    ctx.save();
    // world coords: add the HUD offset, plus the slide pan so the
    // boomerang stays glued to the screen it was thrown on
    ctx.translate(bm.x + 4 + ox, bm.y + 4 + oy + HUD);
    ctx.rotate(bm.spin);
    ctx.drawImage(SPR.proj('boomerang'), -8, -8);
    ctx.restore();
  }
}

function renderEntities() {
  for (const pk of G.pickups) {
    const bob = Math.sin(pk.t * 5) * 2;
    ctx.drawImage(SPR.item(pk.pname), pk.x, pk.y + HUD + bob);
  }
  for (const c of G.chests) {
    ctx.drawImage(SPR.item(c.opened ? 'chestOpen' : 'chest'), c.x, c.y + HUD);
  }
  for (const n of G.npcs) {
    const bob = Math.sin(n.animT * 2) > 0.92 ? 1 : 0;
    ctx.drawImage(SPR.npc(n.sprite), n.x - 2, n.y - 2 + HUD - bob);
  }
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.hurtT > 0 && ((G.tick * 20) | 0) % 2 === 0) continue;  // hit flash
    ctx.drawImage(ENT.enemySprite(e), e.x - 2, e.y - 2 + HUD);
  }
  if (G.boss && !G.boss.dead) {
    const b = G.boss;
    if (b.state === 'spawn') {
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(G.tick * 10));
    }
    let bx = b.x - 4, by = b.y - 4 + HUD;
    if (b.state === 'wind') {
      // charge telegraph: shudder in place with a "!" so it can be dodged
      bx += ((G.tick * 2 | 0) % 2) ? 1 : -1;
      text('!', b.x + 6, b.y - 8 + HUD, '#ff5555', 8, 'center');
    }
    ctx.drawImage(ENT.bossSprite(b), bx, by);
    ctx.globalAlpha = 1;
  }
  for (const pr of G.projs) {
    ctx.drawImage(SPR.proj(pr.pname), pr.x - 4, pr.y - 4 + HUD);
  }
  drawPlayer(G.p.x, G.p.y + HUD);
  for (const pt of G.parts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.t * 3));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 1, pt.y - 1 + HUD, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function renderTorch() {
  const p = G.p;
  const cx = p.x + 6, cy = p.y + 6 + HUD;
  const r = 92 + Math.sin(G.tick * 9) * 4;   // flicker
  const g = ctx.createRadialGradient(cx, cy, 24, cx, cy, r);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, HUD, VW, VH);
}

function renderHUD() {
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, VW, HUD);
  ctx.fillStyle = '#1c2833';
  ctx.fillRect(0, HUD - 2, VW, 2);
  const p = G.p;
  if (!p) return;
  // hearts
  for (let i = 0; i < p.maxHp; i++) {
    ctx.globalAlpha = i < p.hp ? 1 : 0.22;
    ctx.drawImage(SPR.item('heart'), 6 + i * 15, 8, 16, 16);
  }
  ctx.globalAlpha = 1;
  // owned items
  const items = ['boomerang', 'shield', 'torch', 'amulet', 'giftcard'];
  let ix = 122;
  for (const it of items) {
    if (!save.items[it]) continue;
    ctx.drawImage(SPR.item(it), ix, 9, 14, 14);
    ix += 16;
  }
  // keys
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < save.keys ? 1 : 0.22;
    ctx.drawImage(SPR.item('key'), VW - 22 - (2 - i) * 14, 9, 14, 14);
  }
  ctx.globalAlpha = 1;
  // boss bar
  if (G.boss && !G.boss.dead && G.bossBar > 0) {
    const bw = 140, bx = (VW - bw) / 2, by = HUD + 5;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
    ctx.fillStyle = '#5c1a1a';
    ctx.fillRect(bx, by, bw, 6);
    ctx.fillStyle = '#ff5555';
    ctx.fillRect(bx, by, bw * Math.max(0, G.bossBar), 6);
    text(DUNGEONS[save.dun].bossName, VW / 2, by + 18, '#ffd23e', 8, 'center');
  }
  // screen name banner
  ctx.font = '8px "Press Start 2P", monospace';
  const nw = ctx.measureText(G.screenName).width;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(VW / 2 - nw / 2 - 5, VH + HUD - 13, nw + 10, 12);
  text(G.screenName, VW / 2, VH + HUD - 4, '#ffd23e', 8, 'center');
}

function renderOverlays() {
  if (G.msg) renderMsg();
  if (G.mapOpen) renderMap();
  if (G.state === 'dialogue') renderDialogue();
  else if (G.state === 'itemget') renderItemGet();
  else if (G.state === 'dead') renderDead();
  else if (G.state === 'victory') renderVictory();
  else if (G.state === 'pause') renderPause();
}

function box(x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(8,10,30,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x, y, 2, h); ctx.fillRect(x + w - 2, y, 2, h);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
  ctx.fillRect(x + 2, y + 2, 1, h - 4); ctx.fillRect(x + w - 3, y + 2, 1, h - 4);
}

function renderMsg() {
  const m = G.msg;
  ctx.font = '8px "Press Start 2P", monospace';
  const w = Math.min(VW - 24, ctx.measureText(m.text).width + 16);
  const x = (VW - w) / 2, y = HUD + 14;
  box(x, y, w, 20);
  text(m.text, VW / 2, y + 13, '#fff', 8, 'center');
}

function renderDialogue() {
  const d = G.dlg;
  if (!d) return;
  const x = 8, w = VW - 16, h = 76, y = VH + HUD - 6 - h;
  box(x, y, w, h);
  text(d.name.toUpperCase(), x + 10, y + 16, '#ffd23e', 8);
  const page = d.pages[d.i];
  const revealed = Math.floor(d.char);
  let off = 0, yy = y + 30;
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.fillStyle = '#fff';
  for (const line of page) {
    if (revealed > off) ctx.fillText(line.slice(0, revealed - off), x + 10, yy);
    off += line.length;
    yy += 12;
  }
  if (d.done && ((G.tick * 2) | 0) % 2 === 0) {
    text('\u25BC', x + w - 14, y + 66, '#ffd23e', 8);
  }
}

function renderItemGet() {
  const ig = G.itemGet;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VW, VH + HUD);
  const pop = Math.min(1, ig.t * 4);
  const s = 3 * (0.4 + 0.6 * pop);
  const cx = VW / 2, cy = VH / 2 - 10;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.drawImage(SPR.item(ig.name), -8, -8);
  ctx.restore();
  text('GOT THE ' + (ITEM_NAMES[ig.name] || ig.name) + '!', cx, cy + 44, '#ffd23e', 8, 'center');
  if (ig.t > 0.5 && ((G.tick * 2) | 0) % 2 === 0) {
    text('PRESS A', cx, cy + 62, '#fff', 8, 'center');
  }
}

function renderDead() {
  const a = Math.min(0.75, G.deadT);
  ctx.fillStyle = 'rgba(120,0,0,' + a + ')';
  ctx.fillRect(0, 0, VW, VH + HUD);
  if (G.deadT > 0.4) {
    text('OH NO! YOU DROPPED...', VW / 2, VH / 2, '#fff', 8, 'center');
  }
}

function renderVictory() {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VW, VH + HUD);
  const cx = VW / 2;
  text('THE CHAIRMAN HAS FALLEN!', cx, VH / 2 - 40, '#ffd23e', 8, 'center');
  text('NORTHAMPTON IS SAVED.', cx, VH / 2 - 20, '#fff', 8, 'center');
  text('...until the next town meeting.', cx, VH / 2 + 4, '#9ad1ff', 8, 'center');
  if (G.victoryT > 2 && ((G.tick * 2) | 0) % 2 === 0) {
    text('PRESS A', cx, VH / 2 + 40, '#fff', 8, 'center');
  }
  for (const pt of G.parts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.t * 3));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 1, pt.y - 1 + HUD, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function renderPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VW, VH + HUD);
  const w = 240, x = (VW - w) / 2, y = VH / 2 - 66;
  if (G.controlsOpen) {
    box(x, y, w, 132);
    text('CONTROLS', VW / 2, y + 18, '#ffd23e', 8, 'center');
    const rows = [
      'MOVE: ARROWS OR DPAD',
      'SWORD: X, SPACE, OR A',
      'BOOMERANG: Z OR B',
      'MAP: SELECT TOGGLES',
      'PAUSE: START TOGGLES',
      'BACK: SELECT OR A',
    ];
    for (let i = 0; i < rows.length; i++) {
      text(rows[i], x + 18, y + 40 + i * 14, '#ccd', 8);
    }
    text('PRESS A TO GO BACK', VW / 2, y + 124, '#889', 8, 'center');
    return;
  }
  box(x, y, w, 132);
  text('QUEST', VW / 2, y + 18, '#ffd23e', 8, 'center');
  const opts = ['RESUME',
    'SOUND: ' + (save.sound ? 'ON' : 'OFF'),
    'MUSIC: ' + (save.music ? 'ON' : 'OFF'),
    'MAP',
    'CONTROLS',
    'QUIT TO TITLE'];
  for (let i = 0; i < opts.length; i++) {
    const yy = y + 38 + i * 14;
    if (i === G.pauseSel) text('\u25B8', x + 22, yy, '#ffd23e', 8);
    text(opts[i], x + 36, yy, i === G.pauseSel ? '#fff' : '#aab', 8);
  }
}

/* ---------- big map overlay ---------- */
const MINI_COL = {};
MINI_COL[TILES.GRASS] = '#3a6b2e'; MINI_COL[TILES.FLOWER] = '#4a7d3e';
MINI_COL[TILES.PATH] = '#b89a5e'; MINI_COL[TILES.WATER] = '#2a5fd0';
MINI_COL[TILES.BRIDGE] = '#8a5a2b'; MINI_COL[TILES.TREE] = '#1d4a1d';
MINI_COL[TILES.BUSH] = '#2d5e2d'; MINI_COL[TILES.ROCK] = '#6b6b75';
MINI_COL[TILES.WALL] = '#7a4a22'; MINI_COL[TILES.WALL2] = '#8a5a2b';
MINI_COL[TILES.DOOR] = '#d8c8a0'; MINI_COL[TILES.DOORC] = '#d8c8a0';
MINI_COL[TILES.SAND] = '#c8b47a'; MINI_COL[TILES.ROAD] = '#8b8f96';
let MINIMAP = null;
function buildMiniMap() {
  const c = document.createElement('canvas');
  c.width = 240; c.height = 130;   // 6x5 screens at 2px per tile
  const g = c.getContext('2d');
  for (let sy = 0; sy < 5; sy++) {
    for (let sx = 0; sx < 6; sx++) {
      const ox = sx * 40, oy = sy * 26;
      g.fillStyle = '#3a6b2e';
      g.fillRect(ox, oy, 40, 26);
      const tiles = OW_GRIDS[screenKey(sx, sy)];
      if (!tiles) continue;
      for (let ty = 0; ty < 13; ty++) {
        for (let tx = 0; tx < 20; tx++) {
          g.fillStyle = MINI_COL[tiles[ty][tx]] || '#3a6b2e';
          g.fillRect(ox + tx * 2, oy + ty * 2, 2, 2);
        }
      }
    }
  }
  return c;
}
const MAP_MARKS = [
  { sx: 1, sy: 1, ch: 'S' }, { sx: 1, sy: 3, ch: 'F' },
  { sx: 2, sy: 2, ch: 'T' }, { sx: 3, sy: 2, ch: 'C' },
];

function renderMap() {
  ctx.fillStyle = 'rgba(0,0,0,0.88)';
  ctx.fillRect(0, 0, VW, VH + HUD);
  if (save.map === 'ow') {
    text('MAP OF NOHO', VW / 2, 34, '#ffd23e', 8, 'center');
    if (!MINIMAP) MINIMAP = buildMiniMap();
    const mx = (VW - 240) / 2, my = 50;
    ctx.drawImage(MINIMAP, mx, my);
    ctx.strokeStyle = '#445';
    ctx.strokeRect(mx - 1, my - 1, 242, 132);
    for (const m of MAP_MARKS) {
      text(m.ch, mx + m.sx * 40 + 33, my + m.sy * 26 + 22, '#ffd23e', 8);
    }
    // current screen highlight + player dot
    const cx0 = mx + save.sx * 40, cy0 = my + save.sy * 26;
    if (((G.tick * 4) | 0) % 2 === 0) {
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(cx0 + 0.5, cy0 + 0.5, 39, 25);
    }
    if (G.p) {
      const px = cx0 + 2 + Math.round(G.p.x / 16) * 2;
      const py = cy0 + 2 + Math.round(G.p.y / 16) * 2;
      ctx.fillStyle = ((G.tick * 6) | 0) % 2 === 0 ? '#fff' : '#ffd23e';
      ctx.fillRect(px - 1, py - 1, 4, 4);
    }
    text('S:SMITH F:FORBES T:THORNE C:CITY HALL', VW / 2, my + 150, '#9ad1ff', 8, 'center');
  } else {
    const D = DUNGEONS[save.dun];
    text(D.name + ' - MAP', VW / 2, 34, '#ffd23e', 8, 'center');
    const cityhall = save.dun === 'cityhall';
    const grid = cityhall
      ? { foyer: { x: 0, y: 0 }, arena: { x: 1, y: 0 } }
      : { A: { x: 0, y: 1 }, B: { x: 1, y: 1 }, C: { x: 0, y: 0 }, D: { x: 1, y: 0 } };
    const labels = cityhall
      ? { foyer: 'FOYER', arena: 'CHAMBER' }
      : { A: 'A', B: 'B', C: 'C', D: 'D' };
    const bossRoom = cityhall ? 'arena' : 'D';
    const cw = 100, ch = 60;
    const gx = (VW - cw * 2) / 2, gy = 56;
    for (const r in grid) {
      const cc = grid[r];
      const x0 = gx + cc.x * cw, y0 = gy + cc.y * ch;
      const cur = save.room === r;
      ctx.fillStyle = cur ? '#2a3a5a' : '#131a2b';
      ctx.fillRect(x0 + 3, y0 + 3, cw - 6, ch - 6);
      ctx.strokeStyle = cur ? '#ffd23e' : '#3a4560';
      ctx.strokeRect(x0 + 3.5, y0 + 3.5, cw - 7, ch - 7);
      text(labels[r], x0 + cw / 2, y0 + ch / 2 + 8, cur ? '#fff' : '#889', 8, 'center');
      if (r === bossRoom) text('!', x0 + cw - 14, y0 + 18, '#ff5555', 8, 'center');
      if (cur && G.p) {
        const px = x0 + 3 + Math.round((G.p.x / 320) * (cw - 6));
        const py = y0 + 3 + Math.round((G.p.y / 208) * (ch - 6));
        ctx.fillStyle = ((G.tick * 6) | 0) % 2 === 0 ? '#fff' : '#ffd23e';
        ctx.fillRect(px - 1, py - 1, 4, 4);
      }
    }
  }
  text('A: CLOSE', VW / 2, VH + HUD - 10, '#889', 8, 'center');
}

function renderTitle() {
  ctx.fillStyle = '#0a0e1a';
  ctx.fillRect(0, 0, VW, VH + HUD);
  // Splash art as the title backdrop. The 1200x630 splash is cropped to a
  // 741x630 window centred on the logo so it fills the 320x272 canvas.
  if (SPLASH.complete && SPLASH.naturalWidth) {
    // cover-fit the title art: scale to fill the viewport, centre-crop the excess
    const sw = SPLASH.naturalWidth, sh = SPLASH.naturalHeight, th = VH + HUD;
    const s = Math.max(VW / sw, th / sh);
    const cw = VW / s, ch = th / s;
    ctx.drawImage(SPLASH, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, VW, th);
  }
  const cx = VW / 2;
  // scrim so the menu stays readable over the artwork
  ctx.fillStyle = 'rgba(5,7,15,0.55)';
  ctx.fillRect(0, 128, VW, 88);
  const opts = G.hasSave ? ['NEW GAME', 'CONTINUE'] : ['NEW GAME'];
  for (let i = 0; i < opts.length; i++) {
    const yy = 150 + i * 16;
    if (i === G.menuSel) text('\u25B8', cx - 52, yy, '#ffd23e', 8);
    text(opts[i], cx - 40, yy, i === G.menuSel ? '#fff' : '#889', 8);
  }
  if ((G.tick * 2 | 0) % 2 === 0) text('PRESS START', cx, 196, '#fff', 8, 'center');
  // smaller instructions band
  ctx.fillStyle = 'rgba(5,7,15,0.82)';
  ctx.fillRect(0, VH + HUD - 22, VW, 22);
  text('MOVE: ARROWS/DPAD  SWORD: X/A', cx, VH + HUD - 14, '#9ab', 6, 'center');
  text('BOOM: Z/B  MAP: SELECT  PAUSE: START', cx, VH + HUD - 4, '#9ab', 6, 'center');
}

/* ---------- bindings ---------- */
INPUT.bindTouch(document.body);
cv.addEventListener('pointerdown', function () {
  AUDIO.unlock();
  if (G.state === 'title') {
    if (G.menuSel === 1 && G.hasSave) startGame(true);
    else startGame(false);
  } else if (G.state === 'dialogue' || G.state === 'itemget' || G.state === 'victory') {
    INPUT.tap('a');
  }
});

})();
