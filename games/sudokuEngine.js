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

const FONT = {
  A: ["010", "101", "111", "101", "101"],
  B: ["110", "101", "110", "101", "110"],
  C: ["011", "100", "100", "100", "011"],
  D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"],
  F: ["111", "100", "110", "100", "100"],
  G: ["011", "100", "101", "101", "011"],
  H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["110", "001", "010", "100", "111"],
  "3": ["110", "001", "010", "001", "110"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "110", "001", "110"],
  "6": ["011", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "110"],
};

function fillRect(buf, width, x, y, w, h, [r, g, b]) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const idx = ((y + dy) * width + (x + dx)) * 4;
      if (idx >= 0 && idx + 3 < buf.length) {
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = 255;
      }
    }
  }
}

function drawChar(buf, width, ch, x, y, scale, color) {
  const g = FONT[ch];
  if (!g) return;
  for (let gy = 0; gy < 5; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      if (g[gy][gx] === "1") {
        fillRect(buf, width, x + gx * scale, y + gy * scale, scale, scale, color);
      }
    }
  }
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isValid(grid, r, c, val) {
  for (let i = 0; i < 9; i++) {
    if (grid[r][i] === val || grid[i][c] === val) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      if (grid[br + dr][bc + dc] === val) return false;
    }
  }
  return true;
}

function solveGrid(grid) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const n of nums) {
          if (isValid(grid, r, c, n)) {
            grid[r][c] = n;
            if (solveGrid(grid)) return true;
            grid[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function generateSudoku(difficulty = "medium") {
  const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
  solveGrid(solution);

  const puzzle = solution.map((r) => [...r]);
  const removeCount = difficulty === "easy" ? 32 : difficulty === "hard" ? 54 : 44;

  const positions = shuffle(Array.from({ length: 81 }, (_, i) => i));
  for (let i = 0; i < removeCount; i++) {
    const idx = positions[i];
    puzzle[Math.floor(idx / 9)][idx % 9] = 0;
  }

  return {
    difficulty,
    fixed: puzzle.map((r) => r.map((v) => v !== 0)),
    board: puzzle,
    solution,
  };
}

function isSudokuSolved(board) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = board[r][c];
      if (v < 1 || v > 9) return false;
      board[r][c] = 0;
      const ok = isValid(board, r, c, v);
      board[r][c] = v;
      if (!ok) return false;
    }
  }
  return true;
}

function renderSudokuPNG(board, fixed) {
  const CELL = 40;
  const ML = 26;
  const MT = 26;
  const MR = 10;
  const MB = 10;
  const SIZE = CELL * 9; // 360
  const W = ML + SIZE + MR; // 396
  const H = MT + SIZE + MB; // 396

  const rgba = Buffer.alloc(W * H * 4);
  const BG = [43, 45, 49];
  const LABEL = [215, 218, 222];
  const CELL_A = [255, 255, 255];
  const CELL_B = [238, 242, 248];
  const GRID_THIN = [180, 186, 196];
  const GRID_BOLD = [30, 34, 40];
  const FIXED_TXT = [25, 28, 34];
  const USER_TXT = [37, 99, 235];

  fillRect(rgba, W, 0, 0, W, H, BG);

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const blockParity = (Math.floor(r / 3) + Math.floor(c / 3)) % 2 === 0;
      const cx = ML + c * CELL;
      const cy = MT + r * CELL;
      fillRect(rgba, W, cx, cy, CELL, CELL, blockParity ? CELL_A : CELL_B);

      const val = board[r][c];
      if (val >= 1 && val <= 9) {
        const col = fixed[r][c] ? FIXED_TXT : USER_TXT;
        drawChar(rgba, W, String(val), cx + 14, cy + 10, 4, col);
      }
    }
  }

  // Thin grid lines
  for (let i = 0; i <= 9; i++) {
    const pos = i * CELL;
    const isBold = i % 3 === 0;
    const thick = isBold ? 3 : 1;
    const col = isBold ? GRID_BOLD : GRID_THIN;
    fillRect(rgba, W, ML + pos - Math.floor(thick / 2), MT, thick, SIZE, col);
    fillRect(rgba, W, ML, MT + pos - Math.floor(thick / 2), SIZE, thick, col);
  }

  // Column headers A-I & Row headers 1-9
  for (let i = 0; i < 9; i++) {
    drawChar(rgba, W, String.fromCharCode(65 + i), ML + i * CELL + 16, 8, 2, LABEL);
    drawChar(rgba, W, String(i + 1), 10, MT + i * CELL + 14, 2, LABEL);
  }

  return encodePNG(W, H, rgba);
}

module.exports = {
  generateSudoku,
  isSudokuSolved,
  renderSudokuPNG,
};

