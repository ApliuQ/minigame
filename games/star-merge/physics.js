(function (root) {
  "use strict";

  const W = 390;
  const H = 820;
  const DT = 1 / 120;
  const LEFT = 30;
  const RIGHT = 360;
  const ROOF = 180;
  const FLOOR = 668;
  const LAUNCH = 221;
  const WARNING = 278;
  const GRACE = 0.88;
  const LIMIT = 2;
  const MAX_SPEED = 720;
  const CONTACT = 0.32;
  const SLOP = 0.06;
  const TIERS = [
    ["陨石", 12, "#bc9aee", 0], ["月球", 17, "#b2d5f1", 15],
    ["水星", 23, "#deb398", 35], ["火星", 30, "#fa8c71", 65],
    ["地球", 38, "#6fdad2", 110], ["海王星", 47, "#84a5ff", 175],
    ["木星", 57, "#ffc68e", 260], ["土星", 68, "#e6b6f9", 380],
    ["白矮星", 80, "#aeddfb", 525], ["太阳", 93, "#ffd083", 720],
    ["黑洞", 106, "#c89bfd", 1000],
  ].map(([name, radius, color, points]) => ({ name, radius, color, points }));

  const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));

  function random(world) {
    let seed = world.seed;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    world.seed = seed >>> 0;
    return world.seed / 4294967296;
  }

  function pull(world) {
    if (!world.queue.length) {
      const bag = [0, 0, 0, 1, 1, 2, 2, 3];
      if (world.highest >= 5) bag.push(3, 4);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random(world) * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      world.queue.push(...bag);
    }
    return world.queue.shift();
  }

  function createWorld(seed = Math.floor(Math.random() * 4294967296)) {
    const world = {
      seed: (seed >>> 0) || 123456789, time: 0, readyAt: 0, bodies: [], events: [],
      nextId: 1, queue: [0, 0, 0, 0, 1, 2, 1, 2], current: 0, next: 0, drops: 0,
      score: 0, highest: 0, combo: 0, lastMerge: -Infinity, overflow: 0,
      status: "playing", sleepFor: 0, sleeping: false,
    };
    world.current = pull(world);
    world.next = pull(world);
    return world;
  }

  function wake(world) {
    world.sleeping = false;
    world.sleepFor = 0;
  }

  function addBody(world, tier, x, y, options = {}) {
    const r = TIERS[tier].radius;
    const inv = 144 / (r * r);
    const body = {
      id: world.nextId++, tier, x, y, oldX: x, oldY: y, r, inv, posInv: 12 / r, spinInv: 2 * inv / (r * r),
      vx: options.vx ?? 0, vy: options.vy ?? 0, spin: options.spin ?? 0, angle: options.angle ?? 0,
      age: options.age ?? 0,
    };
    confine(body);
    world.bodies.push(body);
    wake(world);
    return body;
  }

  function aimX(tier, x) {
    const r = TIERS[tier].radius;
    return clamp(x, LEFT + r + 1, RIGHT - r - 1);
  }

  function drop(world, x) {
    if (world.status !== "playing" || world.time < world.readyAt) return "cooldown";
    const r = TIERS[world.current].radius;
    x = aimX(world.current, x);
    if (world.bodies.some((body) => Math.hypot(x - body.x, LAUNCH - body.y) < r + body.r + 2)) return "blocked";
    addBody(world, world.current, x, LAUNCH, { vy: 64 });
    world.lastMerge = -Infinity;
    world.combo = 0;
    world.readyAt = world.time + 0.34;
    world.current = world.next;
    world.next = pull(world);
    world.drops++;
    return "dropped";
  }

  function confine(b) {
    b.x = clamp(b.x, LEFT + b.r, RIGHT - b.r);
    b.y = clamp(b.y, ROOF + b.r, FLOOR - b.r);
  }

  function advance(b) {
    b.oldX = b.x;
    b.oldY = b.y;
    b.vx *= 0.997;
    b.vy = b.vy * 0.999 + 1090 * DT;
    const limit = b.vx * b.vx + b.vy * b.vy;
    if (limit > MAX_SPEED * MAX_SPEED) {
      const scale = MAX_SPEED / Math.sqrt(limit);
      b.vx *= scale;
      b.vy *= scale;
    }
    b.spin = clamp(b.spin * 0.991, -9, 9);
    b.angle = (b.angle + b.spin * DT) % (Math.PI * 2);
    b.x += b.vx * DT;
    b.y += b.vy * DT;
  }

  function pairs(bodies, gap) {
    const ordered = [...bodies].sort((a, b) => a.x - a.r - (b.x - b.r) || a.id - b.id);
    const result = [];
    for (let i = 0; i < ordered.length - 1; i++) {
      const a = ordered[i];
      const right = a.x + a.r + gap;
      for (let j = i + 1; j < ordered.length; j++) {
        const b = ordered[j];
        if (b.x - b.r > right) break;
        if (Math.abs(b.y - a.y) <= a.r + b.r + gap) result.push([a, b]);
      }
    }
    return result;
  }

  function sweep(a, b, radius) {
    const dx = a.oldX - b.oldX;
    const dy = a.oldY - b.oldY;
    const sx = a.x - b.x - dx;
    const sy = a.y - b.y - dy;
    const square = sx * sx + sy * sy;
    const dot = dx * sx + dy * sy;
    const start = dx * dx + dy * dy - radius * radius;
    const disc = dot * dot - square * start;
    if (start <= 0 || dot >= 0 || disc <= 0 || square < 0.01) return false;
    const time = (-dot - Math.sqrt(disc)) / square;
    if (time < 0 || time >= 1) return false;
    for (const body of [a, b]) {
      body.x = body.oldX + (body.x - body.oldX) * time;
      body.y = body.oldY + (body.y - body.oldY) * time;
    }
    return true;
  }

  function merge(world, a, b) {
    const tier = a.tier + 1;
    const body = addBody(world, tier, (a.x + b.x) / 2, (a.y + b.y) / 2, {
      vx: (a.vx + b.vx) * 0.32,
      vy: (a.vy + b.vy) * 0.28,
      spin: (a.spin + b.spin) * 0.28,
      age: Math.max(a.age, b.age),
    });
    world.combo = world.time - world.lastMerge <= 1.0 ? world.combo + 1 : 1;
    world.lastMerge = world.time;
    const value = Math.round(TIERS[tier].points * (1 + 0.35 * (world.combo - 1)));
    world.score += value;
    world.highest = Math.max(world.highest, tier);
    world.events.push({ type: "merge", x: body.x, y: body.y, tier, combo: world.combo, value });
  }

  function impacts(world) {
    const consumed = new Set();
    const matches = [];
    for (const [a, b] of pairs(world.bodies, MAX_SPEED * DT * 2)) {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const radius = a.r + b.r;
      const touching = dx * dx + dy * dy <= (radius + SLOP) ** 2 || sweep(a, b, radius);
      if (touching && a.tier === b.tier && a.tier < TIERS.length - 1) matches.push([a, b]);
    }
    matches.sort(([a, b], [c, d]) => Math.min(a.id, b.id) - Math.min(c.id, d.id)
      || Math.max(a.id, b.id) - Math.max(c.id, d.id));
    for (const [a, b] of matches) {
      if (consumed.has(a.id) || consumed.has(b.id)) continue;
      consumed.add(a.id);
      consumed.add(b.id);
      merge(world, a, b);
    }
    if (consumed.size) world.bodies = world.bodies.filter((body) => !consumed.has(body.id));
    return consumed.size > 0;
  }

  function project(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const total = a.r + b.r;
    const square = dx * dx + dy * dy;
    if (square > (total - SLOP) ** 2) return 0;
    const distance = Math.sqrt(square);
    const overlap = total - distance;
    const x = distance > 0.0001 ? dx / distance : 1;
    const y = distance > 0.0001 ? dy / distance : 0;
    const ax = (x > 0 ? a.x - a.r > LEFT : a.x + a.r < RIGHT) ? a.posInv : 0;
    const bx = (x < 0 ? b.x - b.r > LEFT : b.x + b.r < RIGHT) ? b.posInv : 0;
    const ay = (y > 0 ? a.y - a.r > ROOF : a.y + a.r < FLOOR) ? a.posInv : 0;
    const by = (y < 0 ? b.y - b.r > ROOF : b.y + b.r < FLOOR) ? b.posInv : 0;
    const effective = x * x * (ax + bx) + y * y * (ay + by);
    if (effective < 0.003 && Math.abs(x) > 0.95) {
      a.y -= 1.2;
      b.y += 1.2;
      return overlap;
    }
    const correction = (overlap - SLOP) * 0.86 / Math.max(effective, (a.posInv + b.posInv) * 0.21);
    a.x -= x * correction * ax;
    a.y -= y * correction * ay;
    b.x += x * correction * bx;
    b.y += y * correction * by;
    return overlap;
  }

  function contact(a, b, nx, ny) {
    const inv = a.inv + (b?.inv ?? 0);
    const normalSpeed = ((b?.vx ?? 0) - a.vx) * nx + ((b?.vy ?? 0) - a.vy) * ny;
    return {
      a, b, nx, ny, mass: 1 / inv,
      tangentMass: 1 / (inv + a.r * a.r * a.spinInv + (b ? b.r * b.r * b.spinInv : 0)),
      target: normalSpeed < -100 ? -0.17 * normalSpeed : 0,
      jn: 0, jt: 0,
    };
  }

  function contacts(bodies) {
    const list = [];
    for (const a of bodies) {
      if (a.y + a.r >= FLOOR - CONTACT) list.push(contact(a, null, 0, 1));
      if (a.x - a.r <= LEFT + CONTACT) list.push(contact(a, null, -1, 0));
      if (a.x + a.r >= RIGHT - CONTACT) list.push(contact(a, null, 1, 0));
      if (a.y - a.r <= ROOF + CONTACT) list.push(contact(a, null, 0, -1));
    }
    const bodyContacts = [];
    for (const [a, b] of pairs(bodies, CONTACT)) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= a.r + b.r + CONTACT) {
        bodyContacts.push(contact(a, b, distance > 0.0001 ? dx / distance : 1, distance > 0.0001 ? dy / distance : 0));
      }
    }
    bodyContacts.sort((a, b) => b.a.y + b.b.y - a.a.y - a.b.y);
    return list.concat(bodyContacts);
  }

  function resolve(entry) {
    const { a, b, nx, ny } = entry;
    const normalSpeed = ((b?.vx ?? 0) - a.vx) * nx + ((b?.vy ?? 0) - a.vy) * ny;
    const nextNormal = Math.max(0, entry.jn + (entry.target - normalSpeed) * entry.mass);
    const dn = nextNormal - entry.jn;
    entry.jn = nextNormal;
    a.vx -= dn * nx * a.inv;
    a.vy -= dn * ny * a.inv;
    if (b) {
      b.vx += dn * nx * b.inv;
      b.vy += dn * ny * b.inv;
    }

    const tx = -ny;
    const ty = nx;
    const speed = ((b?.vx ?? 0) - a.vx) * tx + ((b?.vy ?? 0) - a.vy) * ty
      - a.spin * a.r - (b ? b.spin * b.r : 0);
    const friction = (b ? 0.54 : 0.68) * entry.jn;
    const nextTangent = clamp(entry.jt - speed * entry.tangentMass, -friction, friction);
    const dt = nextTangent - entry.jt;
    entry.jt = nextTangent;
    a.vx -= dt * tx * a.inv;
    a.vy -= dt * ty * a.inv;
    a.spin -= dt * a.r * a.spinInv;
    if (b) {
      b.vx += dt * tx * b.inv;
      b.vy += dt * ty * b.inv;
      b.spin -= dt * b.r * b.spinInv;
    }
  }

  function dampAndSleep(world) {
    const quiet = world.bodies.every((b) =>
      Math.hypot(b.vx, b.vy) < 12 && Math.abs(b.spin * b.r) < 13);
    world.sleepFor = quiet ? world.sleepFor + DT : 0;
    if (world.sleepFor < 0.64) return;
    for (const b of world.bodies) b.vx = b.vy = b.spin = 0;
    world.sleeping = true;
  }

  function step(world) {
    if (world.status !== "playing") return;
    world.time += DT;
    for (const body of world.bodies) body.age += DT;
    if (!world.sleeping) {
      for (const body of world.bodies) advance(body);
      const merged = impacts(world);
      let nearby;
      for (let i = 0; i < (merged ? 32 : 18); i++) {
        for (const body of world.bodies) confine(body);
        if (i % 3 === 0) nearby = pairs(world.bodies, 2);
        let deepest = 0;
        for (const [a, b] of nearby) deepest = Math.max(deepest, project(a, b));
        if (i >= 5 && deepest < 0.24) break;
      }
      for (const body of world.bodies) confine(body);
      const manifold = contacts(world.bodies);
      for (let i = 0; i < 8; i++) for (const entry of manifold) resolve(entry);
      dampAndSleep(world);
    }
    const exposed = world.bodies.some((body) => body.age >= GRACE && body.y - body.r < WARNING - 1);
    world.overflow = exposed ? world.overflow + DT : 0;
    if (world.overflow + 1e-9 >= LIMIT) {
      world.status = "lost";
      world.events.push({ type: "lost" });
    }
  }

  function removeBody(world, id) {
    if (world.status !== "playing") return false;
    const index = world.bodies.findIndex((body) => body.id === id);
    if (index < 0) return false;
    const [body] = world.bodies.splice(index, 1);
    world.combo = 0;
    world.lastMerge = -Infinity;
    world.events.push({ type: "remove", x: body.x, y: body.y, tier: body.tier });
    wake(world);
    return true;
  }

  function shake(world) {
    if (world.status !== "playing" || !world.bodies.length) return false;
    for (const body of world.bodies) {
      body.vx += (random(world) - 0.5) * 210;
      body.vy -= 50 + random(world) * 88;
      body.spin += (random(world) - 0.5) * 3;
    }
    wake(world);
    return true;
  }

  const api = { W, H, DT, LEFT, RIGHT, ROOF, FLOOR, LAUNCH, WARNING, GRACE, LIMIT, TIERS,
    createWorld, aimX, drop, addBody, step, removeBody, shake };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StarPhysics = api;
})(globalThis);
