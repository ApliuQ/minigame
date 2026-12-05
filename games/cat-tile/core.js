(function (root) {
  "use strict";

  const WIDTH = 390;
  const HEIGHT = 820;
  const TILE_W = 50;
  const TILE_H = 52;
  const CAPACITY = 7;
  const TOOLS = ["undo", "stash", "shuffle"];
  const PROFILES = [
    [[9], 3, 1],
    [[12, 3], 4, 1], [[15, 6], 5, 1], [[18, 6], 5, 2],
    [[18, 9], 6, 2], [[19, 11], 6, 2], [[21, 12], 7, 2],
    [[23, 13], 7, 2], [[23, 16], 8, 2], [[24, 15, 3], 8, 2],
    [[25, 15, 5], 8, 3], [[26, 16, 6], 9, 3], [[27, 16, 8], 9, 3],
    [[27, 18, 9], 10, 3], [[27, 18, 12], 10, 3], [[28, 19, 13], 10, 3],
    [[29, 20, 14, 3], 11, 3], [[29, 21, 15, 7], 11, 3],
    [[30, 22, 18, 8], 12, 3], [[30, 24, 21, 12], 12, 3],
  ];

  function seedOf(key) {
    let seed = 2166136261;
    for (const char of String(key)) seed = Math.imul(seed ^ char.codePointAt(0), 16777619);
    return seed >>> 0;
  }

  function random(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mix(items, rng) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function dateKey(date = new Date()) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function withCovers(tiles) {
    return tiles.map((tile) => ({
      ...tile,
      covers: tiles.filter((other) => other.layer > tile.layer
        && Math.abs(other.x - tile.x) < TILE_W
        && Math.abs(other.y - tile.y) < TILE_H).map((other) => other.id),
    }));
  }

  function layout(counts, rng) {
    const tiles = [];
    counts.forEach((count, layer) => {
      const offset = layer % 2 ? 0.5 : 0;
      const slots = [];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 6 - 2 * offset; col++) {
          const x = col + offset - 2.5;
          const y = row + offset - 2.25;
          slots.push({
            x: 195 + x * 54, y: 397 + y * 55, layer,
            weight: x * x + y * y + rng() * 9,
          });
        }
      }
      slots.sort((a, b) => a.weight - b.weight);
      slots.slice(0, count).forEach(({ x, y, layer }) => {
        tiles.push({ id: tiles.length, x, y, layer });
      });
    });
    return withCovers(tiles);
  }

  function route(tiles, rng) {
    const left = new Set(tiles.map((tile) => tile.id));
    const path = [];
    while (left.size) {
      const free = tiles.filter((tile) => left.has(tile.id) && !tile.covers.some((id) => left.has(id)));
      const chosen = free[Math.floor(rng() * free.length)];
      left.delete(chosen.id);
      path.push(chosen.id);
    }
    return path;
  }

  function assign(tiles, groups, span, rng) {
    const solution = route(tiles, rng);
    const groupsLeft = mix(groups, rng);
    const kinds = new Map();
    let offset = 0;
    while (groupsLeft.length) {
      const wave = [];
      while (groupsLeft.length && wave.length < span) {
        const next = groupsLeft.findIndex((kind) => !wave.includes(kind));
        if (next < 0) break;
        wave.push(groupsLeft.splice(next, 1)[0]);
      }
      // At most three distinct triplets: without a match only six slots can be occupied.
      for (const kind of mix([...wave, ...wave, ...wave], rng)) {
        kinds.set(solution[offset++], kind);
      }
    }
    return { tiles: tiles.map((tile) => ({ ...tile, kind: kinds.get(tile.id) })), solution };
  }

  function tutorial() {
    const tiles = Array.from({ length: 9 }, (_, id) => {
      const row = Math.floor(id / 3);
      const col = id % 3;
      return { id, x: 195 + (col - 1) * 65, y: 397 + (row - 1) * 63,
        layer: 0, covers: [], kind: (row + col) % 3 };
    });
    return { tiles, solution: [0, 5, 7, 1, 3, 8, 2, 4, 6] };
  }

  function makeBoard({ mode = "levels", level = 1, date = dateKey() } = {}) {
    const key = mode === "daily" ? `daily:${date}` : `${mode}:${level}`;
    const seed = seedOf(key);
    const isTutorial = mode === "levels" && level === 1;
    const difficulty = mode === "daily" ? 11 + seed % 8
      : mode === "endless" ? Math.min(PROFILES.length, 7 + level * 2) : level;
    const [counts, colors, span] = PROFILES[difficulty - 1];
    const rng = random(seed);
    const groups = Array.from({ length: counts.reduce((a, b) => a + b, 0) / 3 },
      (_, i) => i % colors);
    const plan = isTutorial ? tutorial() : assign(layout(counts, rng), groups, span, rng);
    return { ...plan, mode, level, date, seed, span, isTutorial };
  }

  function createSession(board) {
    return {
      board, tiles: board.tiles.map((tile) => ({ ...tile })),
      remaining: new Set(board.tiles.map((tile) => tile.id)),
      tray: [], reserve: [], history: [], status: "playing",
      moves: 0, cleared: 0, score: 0, combo: 0, bestCombo: 0, sinceClear: 0,
      charges: { undo: 1, stash: 1, shuffle: 1 },
      rewards: { undo: false, stash: false, shuffle: false },
      spent: 0, shuffles: 0,
    };
  }

  function isFree(state, id) {
    return state.remaining.has(id) && !state.tiles[id].covers.some((other) => state.remaining.has(other));
  }

  function remember(state) {
    return {
      remaining: new Set(state.remaining),
      tray: [...state.tray],
      reserve: [...state.reserve],
      moves: state.moves, cleared: state.cleared, score: state.score, combo: state.combo,
      bestCombo: state.bestCombo, sinceClear: state.sinceClear,
    };
  }

  function select(state, id) {
    if (state.status !== "playing") return null;
    const reserveIndex = state.reserve.indexOf(id);
    if (reserveIndex < 0 && !isFree(state, id)) return null;
    state.history.push(remember(state));
    if (reserveIndex >= 0) state.reserve.splice(reserveIndex, 1);
    else state.remaining.delete(id);

    const { kind } = state.tiles[id];
    const adjacent = state.tray.findLastIndex((other) => state.tiles[other].kind === kind);
    state.tray.splice(adjacent < 0 ? state.tray.length : adjacent + 1, 0, id);
    state.moves++;
    state.sinceClear++;
    const match = state.tray.filter((other) => state.tiles[other].kind === kind);
    if (match.length === 3) {
      state.tray = state.tray.filter((other) => state.tiles[other].kind !== kind);
      state.combo = state.sinceClear <= 3 ? state.combo + 1 : 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.score += 100 + 35 * (state.combo - 1);
      state.sinceClear = 0;
      state.cleared += 3;
    } else if (state.sinceClear >= 3) {
      state.combo = 0;
    }
    if (!state.remaining.size && !state.tray.length && !state.reserve.length) state.status = "won";
    else if (state.tray.length === CAPACITY) state.status = "lost";
    return { kind, matched: match.length === 3, combo: state.combo, status: state.status };
  }

  function toolReady(state, tool) {
    if (tool === "undo") return state.status !== "won" && state.history.length > 0;
    if (state.status !== "playing") return false;
    if (tool === "stash") return state.tray.length >= 3 && !state.reserve.length;
    if (tool === "shuffle") return state.remaining.size > 0;
    return false;
  }

  function shuffle(state) {
    const ids = new Set([...state.remaining, ...state.tray, ...state.reserve]);
    const tiles = state.tiles.filter((tile) => ids.has(tile.id));
    const counts = Array(12).fill(0);
    for (const tile of tiles) counts[tile.kind]++;
    const groups = counts.flatMap((count, kind) => Array(count / 3).fill(kind));
    const rng = random(seedOf(`${state.board.seed}:shuffle:${++state.shuffles}`));
    const plan = assign(tiles, groups, state.board.span, rng);
    for (const tile of plan.tiles) state.tiles[tile.id] = tile;
    state.remaining = ids;
    state.tray = [];
    state.reserve = [];
    state.combo = 0;
    state.sinceClear = 0;
    return plan.solution;
  }

  function useTool(state, tool) {
    if (!state.charges[tool] || !toolReady(state, tool)) return null;
    state.charges[tool]--;
    state.spent++;
    if (tool === "undo") {
      Object.assign(state, state.history.pop(), { status: "playing" });
      return { tool };
    }
    state.history.length = 0;
    if (tool === "stash") {
      state.reserve = state.tray.splice(0, 3);
      return { tool };
    }
    return { tool, solution: shuffle(state) };
  }

  function grantTool(state, tool) {
    if (!TOOLS.includes(tool) || state.charges[tool] || state.rewards[tool]) return false;
    state.charges[tool] = 1;
    state.rewards[tool] = true;
    return true;
  }

  function stars(state) {
    return state.status !== "won" ? 0 : state.spent === 0 ? 3 : state.spent <= 2 ? 2 : 1;
  }

  const api = { WIDTH, HEIGHT, TILE_W, TILE_H, CAPACITY, TOOLS, levelCount: PROFILES.length,
    dateKey, makeBoard, createSession, isFree, select, toolReady, useTool, grantTool, stars };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CatTile = api;
})(globalThis);
