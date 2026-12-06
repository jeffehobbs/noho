#!/usr/bin/env node
/*
 * make-icons.js — generates all PWA icons for The Legend of Noho.
 *
 * Pure Node, zero dependencies: builds PNGs by hand (IHDR/IDAT/IEND chunks
 * with zlib deflate + CRC32). Art is a 32x32 pixel grid (a golden triforce
 * over a Northampton-blue sky with a green commons strip) scaled up with
 * nearest-neighbor so it stays crisp pixel art.
 *
 * Usage: node tools/make-icons.js   (writes icons into the repo root)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ---------------------------------------------------------------- PNG writer

const crcTable = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  // scanlines with filter byte 0
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ------------------------------------------------------------------- art data

const N = 32; // master grid

// palette
const SKY_TOP = [0x2b, 0x1e, 0x6b];    // deep indigo
const SKY_BOT = [0x4a, 0x3a, 0xa8];    // lighter indigo
const GRASS   = [0x3d, 0xb3, 0x4e];    // bright common green
const GRASS_D = [0x2a, 0x8a, 0x38];
const GOLD    = [0xff, 0xd2, 0x3e];
const GOLD_D  = [0xd9, 0x9a, 0x17];
const WHITE   = [0xff, 0xff, 0xff];
const TRANS   = null;                  // transparent

function makeGrid(fill) {
  const g = new Array(N * N).fill(fill);
  return g;
}

function setPx(g, x, y, c) {
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  g[y * N + x] = c;
}

function inTriTriForce(x, y) {
  // big triangle: apex (16,4), base y=26, base halfwidth 11
  if (y < 4 || y > 26) return false;
  const half = (y - 4) / 2;
  if (Math.abs(x - 16) > half) return false;
  // hole (inverted medial triangle): top edge y=15 x 10.5..21.5, apex (16,26)
  if (y >= 15 && y <= 26) {
    const hh = (26 - y) / 2;
    if (Math.abs(x - 16) < hh) return false;
  }
  return true;
}

function drawMaster(opts) {
  const { scale = 1, offsetX = 0, offsetY = 0, fullBg = true } = opts || {};
  const g = makeGrid(TRANS);
  // background: sky gradient + grass strip
  for (let y = 0; y < N; y++) {
    const t = Math.min(1, y / (N - 1));
    const sky = [
      Math.round(SKY_TOP[0] + (SKY_BOT[0] - SKY_TOP[0]) * t),
      Math.round(SKY_TOP[1] + (SKY_BOT[1] - SKY_TOP[1]) * t),
      Math.round(SKY_TOP[2] + (SKY_BOT[2] - SKY_TOP[2]) * t),
    ];
    for (let x = 0; x < N; x++) {
      setPx(g, x, y, fullBg ? sky : TRANS);
    }
  }
  // grass strip (bottom 5 rows) with a little hill
  for (let x = 0; x < N; x++) {
    const hill = Math.round(2 * Math.sin((x / N) * Math.PI));
    for (let y = N - 5 + hill; y < N; y++) {
      setPx(g, x, y, (y % 2 === 0) ? GRASS : GRASS_D);
    }
  }
  // triforce with offset/scale about center
  const cx = 16, cy = 15;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      // inverse map: source coords
      const sx = (x - offsetX - cx) / scale + cx;
      const sy = (y - offsetY - cy) / scale + cy;
      const ix = Math.round(sx), iy = Math.round(sy);
      if (inTriTriForce(ix, iy)) {
        // shading: darker gold on lower-right edges
        const edge = inTriTriForce(ix + 1, iy) && inTriTriForce(ix, iy + 1);
        setPx(g, x, y, edge ? GOLD : (iy > 20 ? GOLD_D : GOLD));
      }
    }
  }
  // sparkle: a couple of white pixels
  setPx(g, 7, 6, WHITE);
  setPx(g, 25, 9, WHITE);
  return g;
}

function gridToRGBA(grid, size) {
  const out = Buffer.alloc(size * size * 4);
  const step = N / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = Math.min(N - 1, Math.floor(x * step));
      const gy = Math.min(N - 1, Math.floor(y * step));
      const c = grid[gy * N + gx];
      const o = (y * size + x) * 4;
      if (!c) { out[o + 3] = 0; continue; }
      out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
    }
  }
  return out;
}

// ------------------------------------------------------------------- outputs

const root = path.join(__dirname, '..');

function write(name, size, grid) {
  const buf = encodePNG(size, size, gridToRGBA(grid, size));
  fs.writeFileSync(path.join(root, name), buf);
  console.log('wrote', name, `(${size}x${size}, ${buf.length} bytes)`);
}

// standard icons: full-bleed background, art at 100%
write('icon-192.png', 192, drawMaster({}));
write('icon-512.png', 512, drawMaster({}));
// maskable: full-bleed background, art scaled to 72% inside the safe zone
write('icon-maskable-512.png', 512, drawMaster({ scale: 0.72, offsetY: 0 }));
// apple touch icon: opaque, no transparency
write('apple-touch-icon.png', 180, drawMaster({}));
// favicon: tiny — skip the grass detail, keep the triforce bold
write('favicon.png', 32, drawMaster({}));

console.log('done.');