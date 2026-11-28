const path = require("path");
const initStockfish = require("stockfish");

// Fallback pure-JS piece values
const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

let engineInstance = null;
let engineReady = false;
let currentListener = null;
let queue = Promise.resolve();

let useAsmFallback = false;

function getEnginePath() {
  try {
    const pkgDir = path.dirname(require.resolve("stockfish/package.json"));
    return path.join(pkgDir, "bin", useAsmFallback ? "stockfish-19-asm.js" : "stockfish-19-lite.js");
  } catch {
    return "";
  }
}

function getEngine() {
  if (engineInstance) return engineInstance;
  const engPath = getEnginePath();
  const onMsg = (line) => {
    if (typeof currentListener === "function") {
      currentListener(String(line));
    }
  };
  engineInstance = engPath ? initStockfish(engPath, onMsg) : initStockfish(onMsg);
  return engineInstance;
}

function sendUci(engine, cmd) {
  if (typeof engine.processCommand === "function") {
    engine.processCommand(cmd);
  } else if (typeof engine.postMessage === "function") {
    engine.postMessage(cmd);
  }
}

function runStockfishTask(fen, skillLevel, moveTimeMs) {
  const task = () =>
    new Promise((resolve, reject) => {
      let timer;
      try {
        const engine = getEngine();

        const initAndGo = () => {
          currentListener = (line) => {
            if (line.startsWith("bestmove")) {
              clearTimeout(timer);
              currentListener = null;
              const parts = line.split(/\s+/);
              resolve(parts[1] && parts[1] !== "(none)" ? parts[1] : null);
            }
          };
          sendUci(engine, `setoption name Skill Level value ${skillLevel}`);
          sendUci(engine, `position fen ${fen}`);
          sendUci(engine, `go movetime ${moveTimeMs}`);
        };

        timer = setTimeout(() => {
          currentListener = null;
          reject(new Error("Stockfish timeout"));
        }, moveTimeMs + 3000);

        if (!engineReady) {
          currentListener = (line) => {
            if (line === "readyok") {
              engineReady = true;
              initAndGo();
            }
          };
          sendUci(engine, "uci");
          sendUci(engine, "isready");
        } else {
          initAndGo();
        }
      } catch (err) {
        clearTimeout(timer);
        currentListener = null;
        reject(err);
      }
    });

  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
}

function uciToMove(chess, uci) {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  const moves = chess.moves({ verbose: true });
  return (
    moves.find(
      (m) => m.from === from && m.to === to && (!promotion || m.promotion === promotion)
    ) || null
  );
}

function fallbackMove(chess) {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  moves.sort((a, b) => {
    const sa = a.captured ? PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece] : 0;
    const sb = b.captured ? PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece] : 0;
    return sb - sa;
  });
  return moves[0];
}

async function chooseBotMove(chess, difficulty = "medium") {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (difficulty === "easy") {
    const captures = moves.filter((m) => m.captured);
    if (captures.length > 0 && Math.random() < 0.5) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const config =
    difficulty === "gm"
      ? { skill: 20, time: 600 }
      : difficulty === "hard"
      ? { skill: 16, time: 350 }
      : { skill: 5, time: 150 };

  try {
    const uci = await runStockfishTask(chess.fen(), config.skill, config.time);
    const move = uciToMove(chess, uci);
    if (move) return move;
  } catch (err) {
    console.error("Stockfish fallback:", err.message);
  }

  return fallbackMove(chess);
}

function analyzeMate(fen, moveTimeMs = 200) {
  const task = () =>
    new Promise((resolve, reject) => {
      let timer;
      try {
        const engine = getEngine();
        let bestMate = null;
        let bestMove = null;

        const initAndGo = () => {
          currentListener = (line) => {
            const m = line.match(/score mate (-?\d+)/);
            if (m) {
              bestMate = parseInt(m[1], 10);
            } else if (line.includes("score cp ")) {
              bestMate = null;
            }
            if (line.startsWith("bestmove")) {
              clearTimeout(timer);
              currentListener = null;
              const parts = line.split(/\s+/);
              bestMove = parts[1] && parts[1] !== "(none)" ? parts[1] : null;
              resolve({ mate: bestMate, bestMove });
            }
          };
          sendUci(engine, "setoption name Skill Level value 20");
          sendUci(engine, `position fen ${fen}`);
          sendUci(engine, `go movetime ${moveTimeMs}`);
        };

        timer = setTimeout(() => {
          currentListener = null;
          engineInstance = null;
          engineReady = false;
          useAsmFallback = true;
          reject(new Error("Stockfish mate timeout"));
        }, moveTimeMs + 5000);

        if (!engineReady) {
          currentListener = (line) => {
            if (line === "readyok") {
              engineReady = true;
              initAndGo();
            }
          };
          sendUci(engine, "uci");
          sendUci(engine, "isready");
        } else {
          initAndGo();
        }
      } catch (err) {
        clearTimeout(timer);
        currentListener = null;
        reject(err);
      }
    });

  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
}

module.exports = { chooseBotMove, analyzeMate };
