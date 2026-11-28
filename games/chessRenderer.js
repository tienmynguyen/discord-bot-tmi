const zlib = require("zlib");

// CRC32 lookup table for PNG chunks
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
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
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    sig,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

// 16x16 piece sprites: '.' = transparent, '#' = outline, 'O' = fill
const SPRITES = {
  k: [
    ".......##.......",
    "......#OO#......",
    ".....#OOOO#.....",
    "......#OO#......",
    ".......##.......",
    "...###.##.###...",
    "..#OOO#OO#OOO#..",
    ".#OOOO#OO#OOOO#.",
    ".#OOOOOOOOOOOO#.",
    "..#OOOOOOOOOO#..",
    "..#OOOOOOOOOO#..",
    "...#OOOOOOOO#...",
    "...##########...",
    "..#OOOOOOOOOO#..",
    ".##############.",
    "................",
  ],
  q: [
    ".##....##....##.",
    "#OO#..#OO#..#OO#",
    ".##....##....##.",
    "..#...#OO#...#..",
    ".#O#..#OO#..#O#.",
    ".#O#.#OOOO#.#O#.",
    ".#OO##OOOO##OO#.",
    "..#OOOOOOOOOO#..",
    "..#OOOOOOOOOO#..",
    "...#OOOOOOOO#...",
    "...#OOOOOOOO#...",
    "...##########...",
    "..#OOOOOOOOOO#..",
    ".#OOOOOOOOOOOO#.",
    ".##############.",
    "................",
  ],
  r: [
    "................",
    "..###..##..###..",
    "..#O#.#OO#.#O#..",
    "..#OO##OO##OO#..",
    "..#OOOOOOOOOO#..",
    "...#OOOOOOOO#...",
    "...#OOOOOOOO#...",
    "...#OOOOOOOO#...",
    "...#OOOOOOOO#...",
    "...#OOOOOOOO#...",
    "...#OOOOOOOO#...",
    "..#OOOOOOOOOO#..",
    "..############..",
    ".#OOOOOOOOOOOO#.",
    ".##############.",
    "................",
  ],
  b: [
    ".......##.......",
    "......#OO#......",
    ".......##.......",
    ".....######.....",
    "....#OOOOOO#....",
    "...#OOOO#OOO#...",
    "...#OOO#OOOO#...",
    "...#OO#OOOOO#...",
    "....#OOOOOO#....",
    ".....#OOOO#.....",
    "....#OOOOOO#....",
    "...#OOOOOOOO#...",
    "...##########...",
    "..#OOOOOOOOOO#..",
    ".##############.",
    "................",
  ],
  n: [
    "......####......",
    "....##OOOO#.....",
    "...#OOOOOOO#....",
    "..#OO#OOOOOO#...",
    ".#OOOOOOOOOOO#..",
    ".#OOOOO##OOOO#..",
    "..####..#OOOO#..",
    ".......#OOOOO#..",
    "......#OOOOOO#..",
    ".....#OOOOOOO#..",
    "....#OOOOOOOO#..",
    "...#OOOOOOOOO#..",
    "...###########..",
    "..#OOOOOOOOOO#..",
    ".##############.",
    "................",
  ],
  p: [
    "................",
    "................",
    "......####......",
    ".....#OOOO#.....",
    ".....#OOOO#.....",
    "......####......",
    ".....#OOOO#.....",
    "....#OOOOOO#....",
    "....#OOOOOO#....",
    ".....#OOOO#.....",
    "....#OOOOOO#....",
    "...#OOOOOOOO#...",
    "...##########...",
    "..#OOOOOOOOOO#..",
    ".##############.",
    "................",
  ],
};

// 3x5 bitmap font for coordinates
const FONT = {
  a: ["010", "101", "111", "101", "101"],
  b: ["110", "101", "110", "101", "110"],
  c: ["011", "100", "100", "100", "011"],
  d: ["110", "101", "101", "101", "110"],
  e: ["111", "100", "110", "100", "111"],
  f: ["111", "100", "110", "100", "100"],
  g: ["011", "100", "101", "101", "011"],
  h: ["101", "101", "111", "101", "101"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["110", "001", "010", "100", "111"],
  "3": ["110", "001", "010", "001", "110"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "110", "001", "110"],
  "6": ["011", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
};

function setPixel(buf, width, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= width) return;
  const idx = (y * width + x) * 4;
  if (idx < 0 || idx + 3 >= buf.length) return;
  buf[idx] = r;
  buf[idx + 1] = g;
  buf[idx + 2] = b;
  buf[idx + 3] = a;
}

function fillRect(buf, width, x, y, w, h, color) {
  const [r, g, b] = color;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      setPixel(buf, width, x + dx, y + dy, r, g, b);
    }
  }
}

function drawChar(buf, width, ch, x, y, scale, color) {
  const glyph = FONT[ch];
  if (!glyph) return;
  for (let gy = 0; gy < 5; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      if (glyph[gy][gx] === "1") {
        fillRect(buf, width, x + gx * scale, y + gy * scale, scale, scale, color);
      }
    }
  }
}

function squareToRC(sq) {
  if (!sq || sq.length !== 2) return null;
  const col = sq.charCodeAt(0) - 97;
  const rank = parseInt(sq[1], 10);
  if (col < 0 || col > 7 || rank < 1 || rank > 8) return null;
  return { r: 8 - rank, c: col };
}

function renderChessBoardPNG(chess, lastMove = null) {
  const SQ = 48; // 48px per square
  const MARGIN_LEFT = 22;
  const MARGIN_BOTTOM = 22;
  const MARGIN_TOP = 8;
  const MARGIN_RIGHT = 8;

  const BOARD_SIZE = SQ * 8; // 384
  const WIDTH = MARGIN_LEFT + BOARD_SIZE + MARGIN_RIGHT; // 414
  const HEIGHT = MARGIN_TOP + BOARD_SIZE + MARGIN_BOTTOM; // 414

  const rgba = Buffer.alloc(WIDTH * HEIGHT * 4);
  const BG = [43, 45, 49]; // Discord dark embed color
  const TEXT = [215, 218, 222];
  const LIGHT = [240, 217, 181];
  const DARK = [181, 136, 99];
  const HL_LIGHT = [205, 210, 106];
  const HL_DARK = [170, 162, 58];
  const CHECK_RED = [220, 75, 85];

  fillRect(rgba, WIDTH, 0, 0, WIDTH, HEIGHT, BG);

  const fromRC = lastMove ? squareToRC(lastMove.from) : null;
  const toRC = lastMove ? squareToRC(lastMove.to) : null;
  const inCheck = chess.inCheck();
  const turn = chess.turn();
  const board = chess.board();

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isLight = (r + c) % 2 === 0;
      const isHighlight =
        (fromRC && fromRC.r === r && fromRC.c === c) ||
        (toRC && toRC.r === r && toRC.c === c);

      let sqColor = isHighlight ? (isLight ? HL_LIGHT : HL_DARK) : (isLight ? LIGHT : DARK);

      const piece = board[r][c];
      if (inCheck && piece && piece.type === "k" && piece.color === turn) {
        sqColor = CHECK_RED;
      }

      const sx = MARGIN_LEFT + c * SQ;
      const sy = MARGIN_TOP + r * SQ;
      fillRect(rgba, WIDTH, sx, sy, SQ, SQ, sqColor);

      if (piece) {
        const sprite = SPRITES[piece.type];
        const fill = piece.color === "w" ? [255, 255, 255] : [30, 30, 34];
        const outline = piece.color === "w" ? [28, 28, 32] : [235, 235, 235];
        const scale = 3; // 16 * 3 = 48px

        for (let py = 0; py < 16; py++) {
          for (let px = 0; px < 16; px++) {
            const ch = sprite[py][px];
            if (ch === ".") continue;
            const col = ch === "#" ? outline : fill;
            fillRect(rgba, WIDTH, sx + px * scale, sy + py * scale, scale, scale, col);
          }
        }
      }
    }
  }

  // Draw rank labels (8..1) on left
  for (let r = 0; r < 8; r++) {
    const label = String(8 - r);
    drawChar(rgba, WIDTH, label, 7, MARGIN_TOP + r * SQ + 19, 2, TEXT);
  }

  // Draw file labels (a..h) on bottom
  for (let c = 0; c < 8; c++) {
    const label = String.fromCharCode(97 + c);
    drawChar(rgba, WIDTH, label, MARGIN_LEFT + c * SQ + 21, MARGIN_TOP + BOARD_SIZE + 6, 2, TEXT);
  }

  return encodePNG(WIDTH, HEIGHT, rgba);
}

module.exports = { renderChessBoardPNG };

