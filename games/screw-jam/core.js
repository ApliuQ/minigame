(function (root) {
  "use strict";
  const W = 390, H = 820, LEVELS = 30, TOP = 211, BOTTOM = 640, CAPACITY = 5;
  const COLORS = [
    { name: "莓红", fill: "#df6864", dark: "#a93f48", light: "#ffb29c", stamp: "circle" },
    { name: "海蓝", fill: "#5eaed2", dark: "#36658e", light: "#b6e6ef", stamp: "diamond" },
    { name: "蜂黄", fill: "#edb64c", dark: "#a9732c", light: "#ffe4a4", stamp: "triangle" },
    { name: "薄荷", fill: "#72b699", dark: "#397b6a", light: "#c3e8bf", stamp: "leaf" },
    { name: "藤紫", fill: "#a986c7", dark: "#6b4e8f", light: "#e6cced", stamp: "square" },
    { name: "陶橘", fill: "#e38e58", dark: "#9d573b", light: "#f8c09a", stamp: "cross" },
  ];
  const TOOLS = ["hole", "hammer", "clear"];
  const FULL = 7;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function rnd(seed) {
    return () => {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    };
  }
  function shuffled(values, rand) {
    const a = [...values];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function world(pose, x, y = 0) {
    const c = Math.cos(pose.angle), s = Math.sin(pose.angle);
    return { x: pose.x + c * x - s * y, y: pose.y + s * x + c * y };
  }
  function pinPoint(board, pin) { return world(board, board.pins[pin]); }
  function countPins(mask) { return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1); }
  function pivotOf(board, mask) {
    const i = mask === 1 ? 0 : mask === 2 ? 1 : 2;
    return { ...pinPoint(board, i), arm: board.pins[i] };
  }
  function around(pivot, angle) {
    return { x: pivot.x - Math.cos(angle) * pivot.arm, y: pivot.y - Math.sin(angle) * pivot.arm, angle };
  }
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function hanging(board, pivot) {
    return board.angle + wrap(pivot.arm < 0 ? Math.PI / 2 - board.angle : -Math.PI / 2 - board.angle);
  }
  function poseOf(board, mask) {
    if (countPins(mask) !== 1) return board;
    const pivot = pivotOf(board, mask);
    return around(pivot, hanging(board, pivot));
  }
  function covers(board, pose, x, y, allowance = 0) {
    const dx = x - pose.x, dy = y - pose.y, c = Math.cos(pose.angle), s = Math.sin(pose.angle);
    const localX = c * dx + s * dy, localY = -s * dx + c * dy;
    const radius = board.h / 2;
    return Math.hypot(Math.max(0, Math.abs(localX) - (board.w / 2 - radius)), localY) <= radius + allowance;
  }
  function exposed(level, masks, broken, b, i, poses) {
    if (!(masks[b] & (1 << i))) return false;
    const { x, y } = pinPoint(level.boards[b], i);
    for (let j = b + 1; j < masks.length; j++) {
      if (!masks[j] || broken[j]) continue;
      const board = level.boards[j];
      if (covers(board, poses?.[j] ?? poseOf(board, masks[j]), x, y, 3)) return false;
    }
    return true;
  }
  function candidates(level, masks, broken) {
    const poses = level.boards.map((board, i) => poseOf(board, masks[i]));
    const moves = [];
    for (let b = masks.length - 1; b >= 0; b--) {
      if (!masks[b]) continue;
      for (let i = 0; i < 3; i++) if (exposed(level, masks, broken, b, i, poses)) moves.push(b * 3 + i);
    }
    return moves;
  }
  function colorAt(level, move) { return level.boards[Math.floor(move / 3)].colors[move % 3]; }
  function rack() { return { index: 0, filled: 0, tray: [], reserve: [] }; }
  function add(level, x, color, capacity) {
    const packed = [];
    let full = false;
    if (color === level.queue[x.index]) x.filled++;
    else if (x.tray.length >= capacity) full = true;
    else x.tray.push(color);
    while (!full && x.filled === 3) {
      packed.push(level.queue[x.index++]);
      x.filled = 0;
      for (const store of [x.reserve, x.tray]) {
        for (let i = 0; i < store.length && x.filled < 3;) {
          if (store[i] === level.queue[x.index]) { store.splice(i, 1); x.filled++; }
          else i++;
        }
      }
    }
    return { packed, full: full || x.tray.length >= capacity, moved: !full };
  }
  const centers = [[101,309],[258,329],[179,395],[100,468],[276,476],[185,544],[158,330],[239,418],
    [132,527],[222,493],[205,302],[83,392],[294,397],[193,457],[267,543],[116,580],[237,566],[195,367]];

  function generate(number) {
    const n = clamp(Math.trunc(number) || 1, 1, LEVELS), rand = rnd(n * 187349 + 46639);
    const count = n === 1 ? 1 : Math.min(18, 2 + Math.floor(n * 0.55));
    const boards = Array.from({ length: count }, (_, k) => {
      const [x, y] = count === 1 ? [195, 420] : centers[k];
      const w = count === 1 ? 232 : 136 + Math.floor(rand() * 39);
      const angle = n === 1 ? -0.15 : (k % 2 ? -1 : 1) * (0.23 + rand() * (k > 4 ? 1.09 : 0.78));
      return { x: x + (rand() - 0.5) * 17, y: y + (rand() - 0.5) * 21, w, h: 48 + Math.floor(rand() * 8),
        angle, pins: [-w * 0.29, rand() < 0.5 ? -8 : 8, w * 0.29], material: k % 3 === 1 ? "acrylic" : "wood",
        tint: (k + n - 1) % COLORS.length, colors: [] };
    });
    const masks = boards.map(() => FULL), broken = boards.map(() => false), level = { number: n, boards, queue: [] };
    const order = [];
    while (order.length < count * 3) {
      const moves = candidates(level, masks, broken);
      const top = Math.floor(moves[0] / 3);
      const options = n < 4 || rand() < 0.4 ? moves.filter((id) => Math.floor(id / 3) === top) : moves;
      const move = options[Math.floor(rand() * options.length)];
      masks[Math.floor(move / 3)] &= ~(1 << (move % 3));
      order.push(move);
    }
    const palette = n < 3 ? 2 : n < 7 ? 3 : n < 13 ? 4 : n < 21 ? 5 : 6;
    for (let i = 0; i < count; i++) {
      const prev = level.queue.at(-1);
      const colors = [...Array(palette).keys()].filter((c) => c !== prev);
      level.queue.push(n === 1 ? 0 : colors[Math.floor(rand() * colors.length)]);
    }
    let sequence = level.queue.flatMap((color) => [color, color, color]);
    if (n >= 3) {
      const block = n < 7 ? 6 : 9;
      for (let start = 0; start < sequence.length; start += block) {
        const end = Math.min(sequence.length, start + block);
        const source = sequence.slice(start, end);
        let selected = source, weight = -1;
        for (let attempt = 0; attempt < 56; attempt++) {
          const trial = shuffled(source, rand), state = { ...rack(), index: start / 3 };
          let peak = 0;
          for (const color of trial) {
            if (add(level, state, color, CAPACITY).full) { peak = -1; break; }
            peak = Math.max(peak, state.tray.length);
          }
          const goal = n < 8 ? 2 : n < 15 ? 3 : 4;
          if (peak < 0 || peak > goal || peak <= weight) continue;
          selected = trial; weight = peak;
          if (peak === goal) break;
        }
        sequence.splice(start, source.length, ...selected);
      }
    }
    order.forEach((move, i) => { boards[Math.floor(move / 3)].colors[move % 3] = sequence[i]; });
    return level;
  }

  function solve(level, limit = 180000) {
    const masks = level.boards.map(() => FULL), clear = masks.map(() => false);
    const visited = new Set();
    const path = [];
    let nodes = 0;
    function search(state) {
      if (state.index === level.queue.length) return true;
      if (++nodes > limit) return false;
      const key = `${masks.join("")}:${state.index}:${state.filled}:${[...state.tray].sort().join("")}`;
      if (visited.has(key)) return false;
      visited.add(key);
      const desired = level.queue[state.index];
      const moves = candidates(level, masks, clear).sort((a, b) =>
        Number(colorAt(level, b) === desired) - Number(colorAt(level, a) === desired));
      for (const move of moves) {
        const next = { ...state, tray: [...state.tray], reserve: [] };
        if (add(level, next, colorAt(level, move), CAPACITY).full) continue;
        const board = Math.floor(move / 3), bit = 1 << (move % 3);
        masks[board] ^= bit;
        path.push(move);
        if (search(next)) return true;
        path.pop();
        masks[board] ^= bit;
      }
      return false;
    }
    return search(rack()) ? path : null;
  }

  function create(level) {
    return { level, masks: level.boards.map(() => FULL), broken: level.boards.map(() => false), rack: rack(),
      status: "playing", capacity: CAPACITY, stock: Object.fromEntries(TOOLS.map((id) => [id, 1])),
      ads: {}, used: 0, remaining: level.boards.length * 3 };
  }
  function remove(run, b, i) {
    if (run.status !== "playing" || !exposed(run.level, run.masks, run.broken, b, i)) return null;
    const board = run.level.boards[b];
    const before = poseOf(board, run.masks[b]), point = pinPoint(board, i), color = board.colors[i];
    const mask = run.masks[b] &= ~(1 << i);
    const result = add(run.level, run.rack, color, run.capacity);
    run.remaining--;
    if (result.full) run.status = "lost";
    else if (!run.remaining) run.status = "won";
    return { ...result, b, i, point, color, before, mask, loose: run.broken[b] };
  }
  function canUse(run, id, board) {
    if (!TOOLS.includes(id) || run.status === "won" || !run.stock[id]) return false;
    if (id === "hole") return run.capacity < CAPACITY + 2;
    if (id === "clear") return run.rack.tray.length > 0;
    return run.status === "playing" && Boolean(run.masks[board] && !run.broken[board]);
  }
  function use(run, id, b) {
    if (!canUse(run, id, b)) return false;
    run.stock[id]--; run.used++;
    if (id === "hole") run.capacity++;
    if (id === "clear") run.rack.reserve.push(...run.rack.tray.splice(0));
    if (id === "hammer") run.broken[b] = true;
    if (run.status === "lost" && run.rack.tray.length < run.capacity) run.status = "playing";
    return true;
  }
  function refill(run, id) {
    if (!TOOLS.includes(id) || run.ads[id] || run.stock[id] || run.status === "won") return false;
    run.ads[id] = true;
    run.stock[id]++;
    return true;
  }
  function stars(run) { return run.status === "won" ? Math.max(1, 3 - run.used) : 0; }

  function hinged(board, mask, seconds) {
    const pivot = pivotOf(board, mask), goal = hanging(board, pivot);
    if (seconds >= 0.49) return around(pivot, goal);
    const t = Math.max(0, seconds);
    const angle = goal + (board.angle - goal) * Math.exp(-9.5 * t) * (Math.cos(13 * t) + 9.5 / 13 * Math.sin(13 * t));
    return around(pivot, angle);
  }
  function falling(pose, seconds, direction) {
    return { x: pose.x + seconds * direction * 38, y: pose.y + 44 * seconds + 890 * seconds ** 2,
      angle: pose.angle + direction * (2 * seconds + 3.1 * seconds ** 2) };
  }

  const api = { W, H, TOP, BOTTOM, LEVELS, COLORS, TOOLS, generate, solve, pinPoint, covers, poseOf,
    candidates, exposed, create, remove, canUse, use, refill, stars, hinged, falling };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ScrewSim = api;
})(globalThis);
