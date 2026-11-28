const zlib = require("zlib");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, makeChunk("IHDR", ihdr), makeChunk("IDAT", idat), makeChunk("IEND", Buffer.alloc(0))]);
}

// 3x5 bitmap font
const FONT = {
  A: ["010", "101", "111", "101", "101"], B: ["110", "101", "110", "101", "110"],
  C: ["011", "100", "100", "100", "011"], D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"], F: ["111", "100", "110", "100", "100"],
  G: ["011", "100", "101", "101", "011"], H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"], J: ["001", "001", "001", "101", "010"],
  K: ["101", "101", "110", "101", "101"], L: ["100", "100", "100", "100", "111"],
  M: ["101", "111", "101", "101", "101"], N: ["101", "111", "111", "111", "101"],
  O: ["010", "101", "101", "101", "010"], P: ["110", "101", "110", "100", "100"],
  Q: ["010", "101", "101", "111", "011"], R: ["110", "101", "110", "101", "101"],
  S: ["011", "100", "010", "001", "110"], T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"], V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "101", "111", "101"], X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"], Z: ["111", "001", "010", "100", "111"],
  "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"],
  "2": ["110", "001", "010", "100", "111"], "3": ["110", "001", "010", "001", "110"],
  "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "110", "001", "110"],
  "6": ["011", "100", "111", "101", "111"], "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "110"],
  "-": ["000", "000", "111", "000", "000"], ":": ["000", "010", "000", "010", "000"],
  ".": ["000", "000", "000", "000", "010"], "/": ["001", "001", "010", "100", "100"],
  "*": ["101", "010", "111", "010", "101"], " ": ["000", "000", "000", "000", "000"],
};

// 10x10 class sprites: '.' empty, '#' outline, 'O' fill, '+' accent
const UNIT_SPRITES = {
  knight: [
    "...####...",
    "..#OOOO#..",
    "..#O++O#..",
    "..######..",
    ".##OOOO##.",
    ".#OOOOOO#.",
    ".#+OOOO+#.",
    "..#OOOO#..",
    "..#O##O#..",
    "..##..##..",
  ],
  archer: [
    "....##....",
    "...#OO#...",
    "..#OOOO#..",
    ".+#OOOO#..",
    "+.#OOOO#..",
    "+.#OOOO#..",
    ".+#OOOO#..",
    "..#OOOO#..",
    "..#O##O#..",
    "..##..##..",
  ],
  mage: [
    "....##....",
    "...#++#...",
    "..#++++#..",
    ".########.",
    "..#OOOO#..",
    "..#OOOO#..",
    ".#OOOOOO#.",
    ".#O++++O#.",
    "..#OOOO#..",
    "..######..",
  ],
  assassin: [
    "...####...",
    "..#OOOO#..",
    "..#O++O#..",
    "..######..",
    "...#OO#...",
    ".+##OO##+.",
    "+..#OO#..+",
    "...#OO#...",
    "..#O##O#..",
    "..##..##..",
  ],
  healer: [
    "...+##+...",
    "..#+OO+#..",
    "..#OOOO#..",
    "...####...",
    "..#OOOO#..",
    ".#OO++OO#.",
    ".#OOOOOO#.",
    "..#OOOO#..",
    "..#O##O#..",
    "..######..",
  ],
  dragon: [
    ".#......#.",
    ".##....##.",
    "..#OOOO#..",
    "..#O++O#..",
    ".##OOOO##.",
    "#OOOOOOOO#",
    "#O#OOOO#O#",
    "..#OOOO#..",
    ".#O#..#O#.",
    ".##....##.",
  ],
};

const COST_COLORS = {
  1: [130, 140, 155],
  2: [34, 197, 94],
  3: [59, 130, 246],
  4: [168, 85, 247],
  5: [245, 158, 11],
};

function setPx(buf, w, h, x, y, [r, g, b]) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= w || iy >= h) return;
  const idx = (iy * w + ix) * 4;
  buf[idx] = r;
  buf[idx + 1] = g;
  buf[idx + 2] = b;
  buf[idx + 3] = 255;
}

function fillRect(buf, w, h, x, y, rw, rh, col) {
  for (let dy = 0; dy < rh; dy++) {
    for (let dx = 0; dx < rw; dx++) {
      setPx(buf, w, h, x + dx, y + dy, col);
    }
  }
}

function strokeRect(buf, w, h, x, y, rw, rh, thick, col) {
  fillRect(buf, w, h, x, y, rw, thick, col);
  fillRect(buf, w, h, x, y + rh - thick, rw, thick, col);
  fillRect(buf, w, h, x, y, thick, rh, col);
  fillRect(buf, w, h, x + rw - thick, y, thick, rh, col);
}

function drawLine(buf, w, h, x0, y0, x1, y1, thick, col) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    fillRect(buf, w, h, x - Math.floor(thick / 2), y - Math.floor(thick / 2), thick, thick, col);
  }
}

function drawText(buf, w, h, text, x, y, scale, col) {
  const upper = String(text).toUpperCase();
  let curX = x;
  for (const ch of upper) {
    const g = FONT[ch];
    if (g) {
      for (let gy = 0; gy < 5; gy++) {
        for (let gx = 0; gx < 3; gx++) {
          if (g[gy][gx] === "1") {
            fillRect(buf, w, h, curX + gx * scale, y + gy * scale, scale, scale, col);
          }
        }
      }
      curX += 4 * scale;
    } else {
      curX += 3 * scale;
    }
  }
}

function drawUnitTile(buf, W, H, x, y, size, unit, isEnemy) {
  const costCol = COST_COLORS[unit.cost] || COST_COLORS[1];
  const bg = isEnemy ? [48, 28, 38] : [26, 40, 62];
  fillRect(buf, W, H, x + 2, y + 2, size - 4, size - 4, bg);
  strokeRect(buf, W, H, x + 2, y + 2, size - 4, size - 4, 2, costCol);

  // Sprite
  const sprite = UNIT_SPRITES[unit.sprite] || UNIT_SPRITES.knight;
  const fill = isEnemy ? [240, 100, 120] : [96, 185, 255];
  const accent = [250, 215, 100];
  const outline = [16, 18, 24];

  const sprScale = 2; // 10x10 * 2 = 20x20
  const sx = x + Math.floor((size - 20) / 2);
  const sy = y + 10;

  for (let py = 0; py < 10; py++) {
    for (let px = 0; px < 10; px++) {
      const c = sprite[py][px];
      if (c === ".") continue;
      const col = c === "#" ? outline : c === "+" ? accent : fill;
      fillRect(buf, W, H, sx + px * sprScale, sy + py * sprScale, sprScale, sprScale, col);
    }
  }

  // Stars at top (1..3)
  const stars = unit.stars || 1;
  const starCol = stars === 3 ? [255, 215, 0] : stars === 2 ? [210, 225, 245] : [185, 130, 85];
  const starWidth = stars * 7 - 2;
  const starStartX = x + Math.floor((size - starWidth) / 2);
  for (let s = 0; s < stars; s++) {
    fillRect(buf, W, H, starStartX + s * 7, y + 4, 5, 4, starCol);
  }

  // Item dots top-right
  const items = unit.items || [];
  for (let i = 0; i < Math.min(3, items.length); i++) {
    fillRect(buf, W, H, x + size - 9, y + 5 + i * 6, 4, 4, [255, 200, 60]);
  }

  // Name short tag
  drawText(buf, W, H, unit.short || "UNK", x + Math.floor((size - 12) / 2), y + size - 19, 1, [235, 240, 245]);

  // HP bar & Mana bar
  const barW = size - 10;
  const hpRatio = unit.maxHp > 0 ? Math.max(0, Math.min(1, (unit.hp ?? unit.maxHp) / unit.maxHp)) : 1;
  const hpCol = isEnemy ? [239, 68, 68] : [34, 197, 94];
  fillRect(buf, W, H, x + 5, y + size - 11, barW, 4, [20, 22, 28]);
  fillRect(buf, W, H, x + 5, y + size - 11, Math.floor(barW * hpRatio), 4, hpCol);

  const manaRatio = unit.manaMax > 0 ? Math.max(0, Math.min(1, (unit.mana || 0) / unit.manaMax)) : 0;
  fillRect(buf, W, H, x + 5, y + size - 6, barW, 2, [20, 22, 28]);
  fillRect(buf, W, H, x + 5, y + size - 6, Math.floor(barW * manaRatio), 2, [59, 130, 246]);
}

function renderTftArenaPNG({
  roundLabel = "1-1",
  playerName = "YOU",
  playerHp = 100,
  playerLevel = 3,
  playerGold = 10,
  enemyName = "BOT",
  enemyHp = 100,
  allyUnits = [],  // { row: 0..3 (ally side), col: 0..6, ... }
  enemyUnits = [], // { row: 0..3 (enemy side), col: 0..6, ... }
  bench = [],      // array length <= 8
  vfx = [],        // { from: {r, c}, to: {r, c}, type: "atk"|"skill" } (r in 0..7 global)
}) {
  const W = 560;
  const H = 560;
  const rgba = Buffer.alloc(W * H * 4);

  // Background
  fillRect(rgba, W, H, 0, 0, W, H, [18, 21, 30]);
  strokeRect(rgba, W, H, 2, 2, W - 4, H - 4, 2, [55, 65, 92]);

  // Top HUD Bar
  fillRect(rgba, W, H, 4, 4, W - 8, 42, [25, 29, 42]);
  fillRect(rgba, W, H, 4, 46, W - 8, 2, [200, 155, 60]);

  drawText(rgba, W, H, `RND ${roundLabel}`, 14, 18, 2, [245, 200, 90]);
  drawText(rgba, W, H, `LV.${playerLevel}  ${playerGold}G`, 130, 18, 2, [210, 220, 235]);
  drawText(rgba, W, H, `${playerName.slice(0, 6)}:${playerHp}`, 275, 18, 2, [74, 222, 128]);
  drawText(rgba, W, H, `${enemyName.slice(0, 6)}:${enemyHp}`, 425, 18, 2, [248, 113, 113]);

  // Arena Grid: 8 rows x 7 cols
  const CELL = 52;
  const GAP = 4;
  const START_X = 64;
  const START_Y = 58;

  const tileCenter = (gr, gc) => {
    const offset = gr % 2 === 1 ? Math.floor((CELL + GAP) / 2) : 0;
    const tx = START_X + gc * (CELL + GAP) + offset;
    const ty = START_Y + gr * (CELL - 2);
    return { tx, ty, cx: tx + CELL / 2, cy: ty + CELL / 2 };
  };

  for (let r = 0; r < 8; r++) {
    const isEnemySide = r < 4;
    const tileBg = isEnemySide ? [34, 25, 36] : [24, 33, 48];
    const tileBorder = isEnemySide ? [82, 43, 59] : [45, 74, 115];

    for (let c = 0; c < 7; c++) {
      const { tx, ty } = tileCenter(r, c);
      fillRect(rgba, W, H, tx, ty, CELL, CELL - 4, tileBg);
      strokeRect(rgba, W, H, tx, ty, CELL, CELL - 4, 1, tileBorder);

      // Show A1..D7 label on ally side
      if (!isEnemySide) {
        const rowChar = String.fromCharCode(65 + (r - 4)); // A, B, C, D
        drawText(rgba, W, H, `${rowChar}${c + 1}`, tx + 4, ty + 4, 1, [75, 100, 135]);
      }
    }
  }

  // Center Divider
  const divY = START_Y + 4 * (CELL - 2) - 2;
  fillRect(rgba, W, H, 24, divY, W - 48, 2, [110, 85, 160]);

  // Draw Enemy Units (r = 0..3)
  for (const u of enemyUnits) {
    if (u.hp <= 0) continue;
    const { tx, ty } = tileCenter(u.row, u.col);
    drawUnitTile(rgba, W, H, tx, ty, CELL - 4, u, true);
  }

  // Draw Ally Units (u.row 0..3 -> global 4..7)
  for (const u of allyUnits) {
    if (u.hp <= 0) continue;
    const gr = u.globalRow !== undefined ? u.globalRow : u.row + 4;
    const { tx, ty } = tileCenter(gr, u.col);
    drawUnitTile(rgba, W, H, tx, ty, CELL - 4, u, false);
  }

  // Draw Combat VFX beams
  for (const fx of vfx) {
    const a = tileCenter(fx.from.r, fx.from.c);
    const b = tileCenter(fx.to.r, fx.to.c);
    const col = fx.type === "skill" ? [250, 204, 21] : [226, 232, 240];
    drawLine(rgba, W, H, a.cx, a.cy, b.cx, b.cy, fx.type === "skill" ? 3 : 2, col);
  }

  // Bench Section (bottom)
  const benchY = START_Y + 8 * (CELL - 2) + 12;
  fillRect(rgba, W, H, 16, benchY - 6, W - 32, 2, [200, 155, 60]);
  drawText(rgba, W, H, "BENCH", 18, benchY + 18, 1, [200, 155, 60]);

  const BENCH_X = 64;
  for (let i = 0; i < 8; i++) {
    const bx = BENCH_X + i * (CELL + 4);
    fillRect(rgba, W, H, bx, benchY, CELL, CELL - 4, [24, 28, 38]);
    strokeRect(rgba, W, H, bx, benchY, CELL, CELL - 4, 1, [70, 78, 100]);
    drawText(rgba, W, H, `B${i + 1}`, bx + 4, benchY + 4, 1, [90, 100, 120]);

    if (bench[i]) {
      drawUnitTile(rgba, W, H, bx, benchY, CELL - 4, bench[i], false);
    }
  }

  return encodePNG(W, H, rgba);
}

module.exports = { renderTftArenaPNG };

