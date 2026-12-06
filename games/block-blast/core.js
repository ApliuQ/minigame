(function (root) {
  "use strict";
  const N = 8, FULL = (1n << 64n) - 1n, LEVELS = 30;
  const shape = (name, rows) => {
    const cells = rows.flatMap((line,y) => Array.from(line,(cell,x) => cell === "#" ? [x,y] : null).filter(Boolean));
    return { name, cells, w: rows[0].length, h: rows.length };
  };
  const forms = [
    ["dot",["#"]],["h2",["##"]],["v2",["#","#"]],["h3",["###"]],["v3",["#","#","#"]],
    ["h4",["####"]],["v4",["#","#","#","#"]],["h5",["#####"]],["v5",["#","#","#","#","#"]],
    ["square",["##","##"]],["big",["###","###","###"]],["wide",["###","###"]],["tall",["##","##","##"]],
    ["l0",["#.","##"]],["l1",["##","#."]],["l2",[".#","##"]],["l3",["##",".#"]],
    ["bend0",["#..","#..","###"]],["bend1",["###","..#","..#"]],["bend2",["###","#..","#.."]],["bend3",["..#","..#","###"]],
    ["tee0",["###",".#."]],["tee1",[".#.","###"]],["tee2",["#.","##","#."]],["tee3",[".#","##",".#"]],
    ["zig0",["##.",".##"]],["zig1",[".##","##."]],["zig2",["#.","##",".#"]],["zig3",[".#","##","#."]],
  ];
  const SHAPES = forms.map(([name,rows]) => shape(name,rows));
  const BITS = Array.from({ length:64 },(_,i) => 1n << BigInt(i));
  const ROWS = Array.from({ length:N },(_,y) => 255n << BigInt(y * N));
  const COLS = Array.from({ length:N },(_,x) => BITS.reduce((mask,bit,i) => i % N === x ? mask | bit : mask,0n));
  const POS = SHAPES.map((s) => {
    const values = [];
    for (let y = 0; y <= N - s.h; y++) for (let x = 0; x <= N - s.w; x++) {
      const indices = s.cells.map(([dx,dy]) => (y + dy) * N + x + dx);
      values.push({ x,y,indices,mask:indices.reduce((v,i) => v | BITS[i],0n) });
    }
    return values;
  });
  const GEMS = ["ruby","jade","amber","opal"];
  const POINTS = ["Good","Great","Excellent","Unbelievable"];
  const CENTER = [18,19,20,26,27,28,34,35,36];
  const empty = () => Array(64).fill(0);
  function rng(seed) {
    return () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  }
  function maskOf(grid) { return grid.reduce((mask,v,i) => v ? mask | BITS[i] : mask,0n); }
  function lineMask(mask) {
    let cleared = 0n;
    for (const line of ROWS) if ((mask & line) === line) cleared |= line;
    for (const line of COLS) if ((mask & line) === line) cleared |= line;
    return cleared;
  }
  function possible(mask,id) { return POS[id].some((p) => !(p.mask & mask)); }
  function backtrack(mask,ids,budget = 16000) {
    const order = ids.map((id,i) => ({ id,i })).sort((a,b) => SHAPES[b.id].cells.length - SHAPES[a.id].cells.length);
    const seen = new Set();
    function walk(board,remaining) {
      if (!remaining) return [];
      if (--budget < 0) return null;
      const key = `${board}:${remaining}`;
      if (seen.has(key)) return null;
      const tried = new Set();
      for (const { id,i } of order) {
        if (!(remaining & (1 << i)) || tried.has(id)) continue;
        tried.add(id);
        for (const p of POS[id]) {
          if (board & p.mask) continue;
          const placed = board | p.mask;
          const suffix = walk(placed & ~lineMask(placed),remaining ^ (1 << i));
          if (suffix) return [{ slot:i,x:p.x,y:p.y },...suffix];
          if (budget < 0) return null;
        }
      }
      seen.add(key);
      return null;
    }
    return walk(mask,(1 << ids.length) - 1);
  }
  function weights(score) {
    const tier = Math.min(1,Math.max(0,score / 2600));
    return SHAPES.map((s,i) => {
      const size = s.cells.length;
      if (!i) return 9 - tier * 7;
      return size <= 3 ? 10 - tier * 6 : size <= 4 ? 6 + tier * 2 : 3 + tier * 6;
    });
  }
  function deal(mask,score,random = Math.random) {
    const w = weights(score), total = w.reduce((a,b) => a + b,0);
    function pick() {
      let point = random() * total;
      for (let i = 0; i < w.length; i++) if ((point -= w[i]) < 0) return i;
      return w.length - 1;
    }
    const safe = SHAPES.map((_,id) => id).filter((id) => possible(mask,id));
    if (!safe.length) return null;
    for (let i = 0; i < 22; i++) {
      const ids = [pick(),pick(),pick()];
      if (backtrack(mask,ids,2500)) return ids;
    }
    const one = safe.slice(0,9).sort((a,b) => SHAPES[b].cells.length - SHAPES[a].cells.length);
    for (const id of one) if (backtrack(mask,[id,0,0])) return [id,0,0];
    return null;
  }
  function analyze(grid,id,x,y,paint = 1) {
    const s = SHAPES[id];
    if (!s || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + s.w > N || y + s.h > N) return null;
    const p = POS[id][y * (N - s.w + 1) + x], mask = maskOf(grid);
    if (mask & p.mask) return null;
    const board = mask | p.mask;
    const rows = [], cols = [], cells = [], gems = [0,0,0,0];
    ROWS.forEach((line,i) => { if ((line & board) === line) rows.push(i); });
    COLS.forEach((line,i) => { if ((line & board) === line) cols.push(i); });
    const gone = lineMask(board);
    for (let i = 0; i < 64; i++) if (gone & BITS[i]) {
      const color = grid[i] || paint;
      cells.push({ i,color });
      if (color >= 10) gems[color - 10]++;
    }
    return { indices:p.indices, rows, cols, cells, gems, mask:board & ~gone, perfect:gone !== 0n && board === gone };
  }
  function adventure(index) {
    const random = rng(1601 + index * 7307);
    const stage = Math.floor(index / 6), grid = empty(), goal = [0,0,0,0], route = [], packs = [];
    const lines = 3 + stage, gapCount = 1 + Math.floor((stage + 1) / 2);
    const transpose = index % 3 === 1 || (index % 3 === 2 && stage % 2 === 1);
    const axis = Array.from({ length:8 },(_,i) => i);
    for (let i = 7; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [axis[i],axis[j]] = [axis[j],axis[i]];
    }
    if (stage >= 2) {
      const adjacent = axis.indexOf(axis[0] === 7 ? 6 : axis[0] + 1);
      [axis[1],axis[adjacent]] = [axis[adjacent],axis[1]];
    }
    const at = (a,b) => transpose ? a * N + b : b * N + a;
    const colorCount = Math.min(4,1 + stage);
    for (let j = 0; j < lines; j++) {
      const row = axis[j], gaps = new Set();
      let count = gapCount;
      if (stage > 0 && (index + j) % 3 === 0) count--;
      if (stage >= 2 && j < 2) count = Math.max(2,count);
      for (let n = 0; n < count; n++) {
        const lo = n * 2;
        const start = stage >= 2 && j < 2 && n === 0 ? index % 2 : lo + Math.floor(random() * 2);
        const len = n === count - 1 ? 1 + Math.floor(random() * Math.min(3 + stage % 2,7 - start)) : 1;
        for (let k = start; k < start + len; k++) gaps.add(k);
        const id = len === 1 ? 0 : (len - 1) * 2 - 1 + Number(transpose);
        if (stage >= 2 && j < 2 && n === 0 && len === 1) {
          if (j === 0) {
            const side = Math.min(axis[0],axis[1]);
            route.push({ id:transpose ? 1 : 2,x:transpose ? side : start,y:transpose ? start : side });
          }
          continue;
        }
        route.push({ id,x:transpose ? row : start,y:transpose ? start : row });
      }
      const filled = axis.filter((col) => !gaps.has(col));
      for (const a of filled) grid[at(a,row)] = 1 + (row + j + index) % 7;
      const gem = (index + j % colorCount) % 4;
      grid[at(filled[0],row)] = 10 + gem;
      goal[gem]++;
      if (stage >= 2 && j % 2 === 0) {
        const second = (gem + 1) % 4;
        grid[at(filled[1],row)] = 10 + second;
        goal[second]++;
      }
    }
    for (const row of axis.slice(lines,7)) {
      for (let col = 0; col < 8; col++) if (random() < 0.14 + stage * 0.065) grid[at(col,row)] = 1 + (col + row) % 7;
    }
    const limit = route.length + (stage === 0 ? 2 : stage <= 2 ? 1 : 0);
    for (let i = 0; i < route.length; i += 3) {
      const group = route.slice(i,i + 3);
      while (group.length < 3) group.push({ id:0 });
      if (stage > 0 && (i + index) % 2 === 0) group.reverse();
      packs.push(group.map((m) => m.id));
      for (const m of group) m.slot = group.indexOf(m);
    }
    return { index,grid,goal,packs,limit,route,transpose };
  }
  function pieces(ids,turn) { return ids ? ids.map((id,i) => ({ id,color:1 + (id * 3 + i * 2 + turn) % 7 })) : []; }
  function next(run) {
    const ids = run.mode === "classic" ? deal(maskOf(run.grid),run.score,run.random) :
      run.level.packs[run.round] ?? [0,0,0];
    run.tray = pieces(ids,run.round++);
  }
  function create(mode = "classic",index = 0,random = Math.random) {
    const level = mode === "adventure" ? adventure(index) : null;
    const run = { mode,level,random,grid:level ? level.grid.slice() : empty(), score:0,combo:0,round:0,turn:0,
      collected:[0,0,0,0], status:"play",revived:false };
    next(run);
    return run;
  }
  function available(run,piece) { return Boolean(piece && possible(maskOf(run.grid),piece.id)); }
  function check(run) {
    if (run.level && run.collected.every((n,i) => n >= run.level.goal[i])) run.status = "won";
    else if (run.level && run.turn >= run.level.limit) run.status = "timeout";
    else {
      if (run.tray.every((p) => !p)) next(run);
      run.status = run.tray.some((p) => available(run,p)) ? "play" : "stuck";
    }
  }
  function place(run,slot,x,y) {
    const piece = run.tray[slot];
    if (run.status !== "play" || !piece) return null;
    const move = analyze(run.grid,piece.id,x,y,piece.color);
    if (!move) return null;
    for (const i of move.indices) run.grid[i] = piece.color;
    for (const { i } of move.cells) run.grid[i] = 0;
    move.gems.forEach((n,i) => run.collected[i] += n);
    run.tray[slot] = null;
    run.turn++;
    const lines = move.rows.length + move.cols.length;
    run.combo = lines ? run.combo + 1 : 0;
    const multiplier = Math.min(5,run.combo);
    const delta = move.indices.length + lines * lines * 24 * multiplier + (move.perfect ? 300 : 0);
    run.score += delta;
    check(run);
    return { ...move,delta,multiplier,praise:lines ? POINTS[Math.min(3,lines - 1 + (run.combo - 1) + Number(move.perfect) * 2)] : null };
  }
  function canRevive(run) {
    if (run.revived || run.status !== "stuck") return false;
    if (!run.level) return true;
    const trial = run.grid.slice();
    for (const i of CENTER) trial[i] = 0;
    const remaining = run.collected.slice();
    for (const color of trial) if (color >= 10) remaining[color - 10]++;
    if (remaining.some((n,i) => n < run.level.goal[i])) return false;
    let budget = 2500;
    const seen = new Set();
    function wins(state) {
      if (state.status === "won") return true;
      if (state.status !== "play" || budget <= 0) return false;
      const key = `${state.turn}:${state.round}:${state.tray.map((p) => p?.id ?? "-")}:${state.grid.map((v) => v < 10 ? Number(Boolean(v)) : v).join(",")}:${state.collected}`;
      if (seen.has(key)) return false;
      seen.add(key);
      const mask = maskOf(state.grid);
      for (const [slot,piece] of state.tray.entries()) {
        if (!piece) continue;
        for (const p of POS[piece.id]) {
          if (p.mask & mask) continue;
          if (budget-- <= 0) return false;
          const candidate = { ...state, grid:state.grid.slice(), tray:state.tray.slice(), collected:state.collected.slice() };
          place(candidate,slot,p.x,p.y);
          if (wins(candidate)) return true;
        }
      }
      return false;
    }
    return wins({ ...run, grid:trial, status:"play" });
  }
  function revive(run) {
    if (!canRevive(run)) return null;
    run.revived = true;
    const cleared = CENTER.filter((i) => run.grid[i]).map((i) => ({ i,color:run.grid[i] }));
    for (const i of CENTER) run.grid[i] = 0;
    if (!run.level && !run.tray.some((p) => available(run,p))) next(run);
    run.combo = 0;
    check(run);
    return cleared;
  }
  const api = { N,FULL,LEVELS,SHAPES,GEMS,CENTER,empty,rng,maskOf,possible,backtrack,weights,deal,analyze,adventure,create,available,place,canRevive,revive };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Blast = api;
})(globalThis);
