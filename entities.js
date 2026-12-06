// The Legend of Noho - entities: player, enemies, bosses, projectiles, pickups, NPCs
(function (global) {
  'use strict';

  const T = global.TILES;
  const SPR = global.SPR;

  const VW = 320, VH = 208; // game view size (HUD strip excluded)

  // solid tiles for movement
  const SOLID = new Set([T.TREE, T.ROCK, T.WALL, T.WALL2, T.DOOR, T.DOORC,
    T.WATER, T.DBLOCK, T.CRATE, T.SIGN, T.BUSH, T.DWALL]);

  function solidAt(tiles, px, py) {
    const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    if (tx < 0 || ty < 0 || tx >= 20 || ty >= 13) return true;
    return SOLID.has(tiles[ty][tx]);
  }
  function tileAt(tiles, px, py) {
    const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    if (tx < 0 || ty < 0 || tx >= 20 || ty >= 13) return -1;
    return tiles[ty][tx];
  }

  // Move an entity's pixel box (w,h) by dx,dy with tile collision.
  // Returns {x, y, hit} where hit=true if blocked on that axis.
  function moveBox(x, y, dx, dy, w, h, tiles) {
    let hit = false;
    // X axis
    if (dx !== 0) {
      let nx = x + dx;
      const edge = dx > 0 ? nx + w - 1 : nx;
      const y0 = y + 1, y1 = y + h - 2;
      let blocked = solidAt(tiles, edge, y0) || solidAt(tiles, edge, y1) ||
        solidAt(tiles, edge, (y0 + y1) / 2);
      if (blocked) {
        hit = true;
        // snap to tile boundary
        nx = dx > 0 ? Math.floor(edge / 16) * 16 - w : (Math.floor(edge / 16) + 1) * 16;
      }
      x = nx;
    }
    // Y axis
    if (dy !== 0) {
      let ny = y + dy;
      const edge = dy > 0 ? ny + h - 1 : ny;
      const x0 = x + 1, x1 = x + w - 2;
      let blocked = solidAt(tiles, x0, edge) || solidAt(tiles, x1, edge) ||
        solidAt(tiles, (x0 + x1) / 2, edge);
      if (blocked) {
        hit = true;
        ny = dy > 0 ? Math.floor(edge / 16) * 16 - h : (Math.floor(edge / 16) + 1) * 16;
      }
      y = ny;
    }
    return { x, y, hit };
  }

  function dist(ax, ay, bx, by) {
    const dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // --- tinted sprite cache (dungeon enemy palette swaps) ---
  const tintCache = {};
  function tint(src, color) {
    const key = (tintCache._k = (tintCache._k || 0) + 1, src.__tintKey || (src.__tintKey = 's' + tintCache._k));
    const ck = key + color;
    if (tintCache[ck]) return tintCache[ck];
    const c = SPR.canvasOf(src.width, src.height);
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = color;
    g.globalAlpha = 0.35;
    g.fillRect(0, 0, c.width, c.height);
    tintCache[ck] = c;
    return c;
  }

  // ================= PLAYER =================
  const ENT = {};

  ENT.makePlayer = function (x, y) {
    return {
      kind: 'player', x, y, w: 12, h: 12, // hitbox smaller than 16px sprite
      dir: 'down', frame: 0, animT: 0, moving: false,
      speed: 75,
      hp: 6, maxHp: 6,
      atkT: 0, atkHit: false,      // sword swing timer
      boomer: null,                // active boomerang
      hasBoomerang: false, hasShield: false, hasTorch: false,
      hasAmulet: false, hasGiftcard: false,
      keys: 0,
      invT: 0,                     // i-frames
      knock: null,                 // knockback velocity
      dead: false,
    };
  };

  // sword hitbox in front of player during swing
  ENT.swordBox = function (p) {
    if (p.atkT <= 0) return null;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    const R = 14; // reach
    const s = 12; // width
    if (p.dir === 'up') return { x: cx - s / 2, y: cy - R, w: s, h: R };
    if (p.dir === 'down') return { x: cx - s / 2, y: cy, w: s, h: R };
    if (p.dir === 'left') return { x: cx - R, y: cy - s / 2, w: R, h: s };
    return { x: cx, y: cy - s / 2, w: R, h: s };
  };

  ENT.boxHit = function (a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  };

  // ================= ENEMIES =================
  const ENEMY_DEFS = {
    academic: { hp: 1, speed: 32, hearts: 1, w: 12, h: 12 },
    social: { hp: 1, speed: 40, hearts: 1, w: 12, h: 12 },
    nepo: { hp: 1, speed: 55, hearts: 2, w: 12, h: 12 },
    guard: { hp: 2, speed: 26, hearts: 1, w: 12, h: 12 },
  };

  ENT.makeEnemy = function (kind, x, y, opts) {
    opts = opts || {};
    const d = ENEMY_DEFS[kind] || ENEMY_DEFS.academic;
    return {
      kind: 'enemy', ekind: kind,
      x, y, w: d.w, h: d.h,
      hp: opts.hp || d.hp, maxHp: opts.hp || d.hp,
      speed: d.speed * (opts.speedMul || 1),
      hearts: d.hearts,
      dir: 'down', frame: 0, animT: 0,
      state: 'patrol', stateT: 0,
      vx: 0, vy: 0,
      stunT: 0, hurtT: 0, dead: false,
      shootT: 1 + Math.random() * 2,
      dun: !!opts.dungeon, // dungeon variant: tinted + faster
      knock: null,
    };
  };

  ENT.updateEnemy = function (e, dt, player, tiles, spawnProj) {
    if (e.dead) return;
    e.animT += dt;
    if (e.hurtT > 0) e.hurtT -= dt;
    if (e.stunT > 0) {
      e.stunT -= dt;
      return; // stunned: no move, no shoot
    }
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
    const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
    const d = dist(ecx, ecy, pcx, pcy);

    let mx = 0, my = 0;

    if (e.ekind === 'academic') {
      // patrol; throw paper when aligned & close
      e.stateT -= dt;
      if (e.stateT <= 0) {
        e.stateT = 1 + Math.random() * 1.5;
        const dirs = ['up', 'down', 'left', 'right'];
        e.dir = dirs[Math.floor(Math.random() * 4)];
      }
      if (e.dir === 'up') my = -1; else if (e.dir === 'down') my = 1;
      else if (e.dir === 'left') mx = -1; else mx = 1;
      e.shootT -= dt;
      if (e.shootT <= 0 && d < 110 && !player.dead) {
        e.shootT = 2.2 + Math.random();
        // throw toward player
        const ang = Math.atan2(pcy - ecy, pcx - ecx);
        spawnProj('paper', ecx, ecy, Math.cos(ang) * 75, Math.sin(ang) * 75, 'enemy');
      }
    } else if (e.ekind === 'social') {
      // chase in bursts, else patrol
      e.stateT -= dt;
      if (d < 110 && !player.dead) {
        if (e.state !== 'chase') { e.state = 'chase'; e.stateT = 0.7; }
        const ang = Math.atan2(pcy - ecy, pcx - ecx);
        mx = Math.cos(ang); my = Math.sin(ang);
        e.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up');
      } else {
        e.state = 'patrol';
        if (e.stateT <= 0) {
          e.stateT = 1.2 + Math.random();
          const dirs = ['up', 'down', 'left', 'right'];
          e.dir = dirs[Math.floor(Math.random() * 4)];
        }
        if (e.dir === 'up') my = -1; else if (e.dir === 'down') my = 1;
        else if (e.dir === 'left') mx = -1; else mx = 1;
      }
    } else if (e.ekind === 'nepo') {
      // fast zigzag toward player
      if (d < 160 && !player.dead) {
        const ang = Math.atan2(pcy - ecy, pcx - ecx);
        const zig = Math.sin(e.animT * 6) * 0.9;
        const a2 = ang + zig;
        mx = Math.cos(a2); my = Math.sin(a2);
        e.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up');
      } else {
        e.stateT -= dt;
        if (e.stateT <= 0) {
          e.stateT = 0.8 + Math.random();
          const dirs = ['up', 'down', 'left', 'right'];
          e.dir = dirs[Math.floor(Math.random() * 4)];
        }
        if (e.dir === 'up') my = -1; else if (e.dir === 'down') my = 1;
        else if (e.dir === 'left') mx = -1; else mx = 1;
      }
    } else { // guard
      e.stateT -= dt;
      if (e.stateT <= 0) {
        e.stateT = 1.5 + Math.random();
        const dirs = ['up', 'down', 'left', 'right'];
        e.dir = dirs[Math.floor(Math.random() * 4)];
      }
      if (e.dir === 'up') my = -1; else if (e.dir === 'down') my = 1;
      else if (e.dir === 'left') mx = -1; else mx = 1;
    }

    // knockback overrides
    if (e.knock) {
      mx = e.knock.vx / 60; my = e.knock.vy / 60;
      e.knock.t -= dt;
      if (e.knock.t <= 0) e.knock = null;
    }

    const sp = e.speed * (e.dun ? 1.25 : 1) * (e.ekind === 'social' && e.state === 'chase' ? 1.5 : 1);
    const res = moveBox(e.x, e.y, mx * sp * dt, my * sp * dt, e.w, e.h, tiles);
    if (res.hit && (mx !== 0 || my !== 0)) {
      // bounce: pick new direction
      e.stateT = 0;
    }
    e.x = res.x; e.y = res.y;
    e.frame = (mx !== 0 || my !== 0) ? (Math.floor(e.animT * 8) % 2) : 0;
  };

  ENT.enemySprite = function (e) {
    let s = SPR.enemy(e.ekind, e.dir, e.frame);
    if (e.dir === 'left') s = SPR.flip(s);
    if (e.dun) s = tint(s, '#7b4fd8');
    return s;
  };

  // ================= BOSSES (32x32) =================
  const BOSS_DEFS = {
    forager: { hp: 6, speed: 55 },
    tenured: { hp: 8, speed: 22 },
    shusher: { hp: 8, speed: 45 },
    chairman: { hp: 12, speed: 26 },
  };

  ENT.makeBoss = function (kind, x, y) {
    const d = BOSS_DEFS[kind] || BOSS_DEFS.forager;
    return {
      kind: 'boss', bkind: kind,
      x, y, w: 24, h: 24,
      hp: d.hp, maxHp: d.hp, speed: d.speed,
      dir: 'down', frame: 0, animT: 0,
      state: 'spawn', stateT: 1.0, // spawn = transform-in animation
      shootT: 1.5, chargeVx: 0, chargeVy: 0,
      hurtT: 0, dead: false, phase: 1,
      knock: null,
    };
  };

  ENT.updateBoss = function (b, dt, player, tiles, spawnProj) {
    if (b.dead) return;
    b.animT += dt;
    if (b.hurtT > 0) b.hurtT -= dt;
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
    const ecx = b.x + b.w / 2, ecy = b.y + b.h / 2;
    const d = dist(ecx, ecy, pcx, pcy);

    if (b.state === 'spawn') {
      b.stateT -= dt;
      if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 0.8; }
      return;
    }

    // chairman phase change
    if (b.bkind === 'chairman' && b.phase === 1 && b.hp <= b.maxHp / 2) {
      b.phase = 2;
      b.state = 'transform';
      b.stateT = 0.8;
      b.speed = 40;
      return;
    }
    if (b.state === 'transform') {
      b.stateT -= dt;
      if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 0.4; }
      return;
    }

    if (b.knock) {
      const res = moveBox(b.x, b.y, b.knock.vx * dt, b.knock.vy * dt, b.w, b.h, tiles);
      b.x = res.x; b.y = res.y;
      b.knock.t -= dt;
      if (b.knock.t <= 0) b.knock = null;
      return;
    }

    b.stateT -= dt;
    let mx = 0, my = 0;

    if (b.bkind === 'forager') {
      // wind up (telegraphed), then charge along an axis at a fixed,
      // dodgeable speed, then pause. chargeV* is a UNIT vector — the
      // mover multiplies by b.speed, so raw values here would teleport.
      if (b.state === 'idle') {
        if (b.stateT <= 0) {
          b.state = 'wind'; b.stateT = 0.45;
          const ang = Math.atan2(pcy - ecy, pcx - ecx);
          // snap to dominant axis for a chunky charge
          if (Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang))) {
            b.chargeVx = Math.sign(Math.cos(ang)) || 1; b.chargeVy = 0;
          } else {
            b.chargeVx = 0; b.chargeVy = Math.sign(Math.sin(ang)) || 1;
          }
        }
      } else if (b.state === 'wind') {
        if (b.stateT <= 0) { b.state = 'charge'; b.stateT = 1.1; }
      } else if (b.state === 'charge') {
        mx = b.chargeVx * 2.2; my = b.chargeVy * 2.2;
        if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 0.9; }
      }
    } else if (b.bkind === 'tenured') {
      // slow drift toward player + paper spreads
      if (d > 30) {
        const ang = Math.atan2(pcy - ecy, pcx - ecx);
        mx = Math.cos(ang); my = Math.sin(ang);
      }
      b.shootT -= dt;
      if (b.shootT <= 0 && !player.dead) {
        b.shootT = 2.0;
        const base = Math.atan2(pcy - ecy, pcx - ecx);
        for (const off of [-0.35, 0, 0.35]) {
          spawnProj('paper', ecx, ecy, Math.cos(base + off) * 85, Math.sin(base + off) * 85, 'enemy');
        }
      }
    } else if (b.bkind === 'shusher') {
      // hover + dash bursts; spores
      if (b.state === 'idle') {
        if (d > 40) {
          const ang = Math.atan2(pcy - ecy, pcx - ecx);
          mx = Math.cos(ang) * 0.5; my = Math.sin(ang) * 0.5;
        }
        if (b.stateT <= 0) { b.state = 'dash'; b.stateT = 0.5;
          const ang = Math.atan2(pcy - ecy, pcx - ecx);
          b.chargeVx = Math.cos(ang) * 170; b.chargeVy = Math.sin(ang) * 170;
        }
      } else if (b.state === 'dash') {
        mx = b.chargeVx / 170; my = b.chargeVy / 170;
        if (b.stateT <= 0) { b.state = 'idle'; b.stateT = 1.1; }
      }
      b.shootT -= dt;
      if (b.shootT <= 0 && !player.dead) {
        b.shootT = 2.6;
        spawnProj('spore', ecx, ecy, (pcx - ecx) / d * 60, (pcy - ecy) / d * 60, 'enemy');
      }
    } else if (b.bkind === 'chairman') {
      // walk toward player, throw stamps
      if (d > 26) {
        const ang = Math.atan2(pcy - ecy, pcx - ecx);
        mx = Math.cos(ang); my = Math.sin(ang);
      }
      b.shootT -= dt;
      if (b.shootT <= 0 && !player.dead) {
        b.shootT = b.phase === 1 ? 1.9 : 1.2;
        const base = Math.atan2(pcy - ecy, pcx - ecx);
        if (b.phase === 1) {
          spawnProj('stamp', ecx, ecy, Math.cos(base) * 55, Math.sin(base) * 55, 'enemy', true);
        } else {
          for (const off of [-0.6, -0.3, 0, 0.3, 0.6]) {
            spawnProj('stamp', ecx, ecy, Math.cos(base + off) * 65, Math.sin(base + off) * 65, 'enemy', true);
          }
        }
      }
    }

    b.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left')
      : (my !== 0 ? (my > 0 ? 'down' : 'up') : b.dir);
    const res = moveBox(b.x, b.y, mx * b.speed * dt, my * b.speed * dt, b.w, b.h, tiles);
    if (res.hit) {
      // stopped by wall: end charge early
      if (b.state === 'charge' || b.state === 'dash') { b.state = 'idle'; b.stateT = 0.8; }
    }
    b.x = res.x; b.y = res.y;
    b.frame = Math.floor(b.animT * 4) % 2;
  };

  ENT.bossSprite = function (b) {
    return SPR.boss(b.bkind, b.frame);
  };

  // ================= PROJECTILES =================
  ENT.makeProj = function (name, x, y, vx, vy, owner, homing) {
    return {
      kind: 'proj', pname: name,
      x: x - 4, y: y - 4, w: 8, h: 8,
      vx, vy, owner, homing: !!homing,
      life: 4, dead: false, spin: 0,
    };
  };

  ENT.updateProj = function (pr, dt, player, tiles) {
    pr.life -= dt;
    if (pr.life <= 0) { pr.dead = true; return; }
    pr.spin += dt * 10;
    if (pr.homing && pr.owner === 'enemy' && !player.dead) {
      // gentle homing
      const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
      const cx = pr.x + 4, cy = pr.y + 4;
      const want = Math.atan2(pcy - cy, pcx - cx);
      const cur = Math.atan2(pr.vy, pr.vx);
      let diff = want - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));
      const sp = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy);
      const na = cur + turn;
      pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
    }
    const res = moveBox(pr.x, pr.y, pr.vx * dt, pr.vy * dt, pr.w, pr.h, tiles);
    if (res.hit) { pr.dead = true; return; }
    pr.x = res.x; pr.y = res.y;
  };

  // ================= PICKUPS =================
  // name: heart | key | pie | boomerang | shield | torch | amulet | giftcard
  ENT.makePickup = function (name, x, y) {
    return {
      kind: 'pickup', pname: name,
      x: x - 8, y: y - 8, w: 16, h: 16,
      t: 0, dead: false,
    };
  };

  ENT.updatePickup = function (pk, dt, p) {
    pk.t += dt;
    // gentle magnet: drift toward a nearby player so chest items are reachable
    if (p && !p.dead) {
      const dx = (p.x + 6) - (pk.x + 8), dy = (p.y + 6) - (pk.y + 8);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 30 && d > 1) {
        pk.x += dx / d * 70 * dt;
        pk.y += dy / d * 70 * dt;
      }
    }
  };

  // ================= NPC =================
  ENT.makeNPC = function (def) {
    return {
      kind: 'npc', name: def.name, text: def.text,
      x: def.x * 16 + 2, y: def.y * 16 + 2, w: 12, h: 12,
      sprite: def.name,
      animT: Math.random() * 10,
    };
  };

  ENT.updateNPC = function (n, dt) {
    n.animT += dt;
  };

  // ================= CHEST (overworld / interactable) =================
  ENT.makeChest = function (def) {
    return {
      kind: 'chest', item: def.item,
      x: def.x * 16, y: def.y * 16, w: 16, h: 16,
      opened: false, animT: 0,
    };
  };

  // ================= WORLD-EDGE TRANSITION HELPERS =================
  // Can the player leave the screen through this edge at their position?
  // Checks the destination screen's edge tiles for solidity.
  ENT.edgeBlocked = function (destTiles, edge, pos) {
    // pos: {x, y} in px of player center
    if (edge === 'left' || edge === 'right') {
      const tx = edge === 'left' ? 0 : 19;
      const ty0 = Math.max(0, Math.floor((pos.y - 8) / 16));
      const ty1 = Math.min(12, Math.floor((pos.y + 8) / 16));
      for (let ty = ty0; ty <= ty1; ty++) {
        if (!SOLID.has(destTiles[ty][tx])) return false;
      }
      return true;
    }
    const ty = edge === 'up' ? 0 : 12;
    const tx0 = Math.max(0, Math.floor((pos.x - 8) / 16));
    const tx1 = Math.min(19, Math.floor((pos.x + 8) / 16));
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!SOLID.has(destTiles[ty][tx])) return false;
    }
    return true;
  };

  ENT.VW = VW; ENT.VH = VH;
  ENT.SOLID = SOLID;
  ENT.solidAt = solidAt;
  ENT.tileAt = tileAt;
  ENT.moveBox = moveBox;
  ENT.dist = dist;
  ENT.tint = tint;

  global.ENT = ENT;
})(typeof window !== 'undefined' ? window : globalThis);