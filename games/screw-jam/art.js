(function (root) {
  "use strict";
  const { COLORS } = root.ScrewSim;
  const ink = "#482e22", muted = "#775847", paper = "#fff4de", brass = "#f0b962";
  const primary = "#a34735", cream = "#ffe7bd", teal = "#326b62";
  const font = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const mono = 'Consolas, "Courier New", monospace';
  const cache = new Map();

  function text(ctx, value, x, y, { size = 14, color = ink, weight = 700, align = "left", face = font } = {}) {
    ctx.font = `${weight} ${size}px ${face}`;
    ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }
  function box(ctx, x, y, w, h, r, fill, stroke, width = 1) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function circle(ctx, x, y, r, fill, stroke, width = 1) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function line(ctx, shape, stroke, width = 1, fill) {
    const path = typeof shape === "string" ? new Path2D(shape) : shape;
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke(path);
    }
  }
  const glyphs = Object.fromEntries(Object.entries({
    circle: "M0 -4 A4 4 0 1 1 0 4 A4 4 0 1 1 0 -4",
    diamond: "M0 -5 L5 0 L0 5 L-5 0 Z", triangle: "M0 -5 L5 4 H-5 Z",
    leaf: "M-4 4 Q-7 -4 5 -5 Q5 5 -4 4", square: "M-4 -4 H4 V4 H-4 Z",
    cross: "M-4 0 H4 M0 -4 V4",
    hole: "M0 -9 A9 9 0 1 1 0 9 A9 9 0 1 1 0 -9 M-4 0 H4 M0 -4 V4",
    hammer: "M-2 -3 L-10 7 L-7 10 L2 0 M-7 -6 L-3 -10 L9 -2 L5 3 Z",
    clear: "M-8 -2 V8 H8 V-2 M0 4 V-9 M-5 -4 L0 -9 L5 -4",
    sound: "M-9 -3 H-5 L1 -8 V8 L-5 3 H-9 Z M4 -5 Q10 0 4 5 M7 -8 Q15 0 7 8",
    muted: "M-9 -3 H-5 L1 -8 V8 L-5 3 H-9 Z M5 -4 L12 4 M12 -4 L5 4",
    pause: "M-4 -7 V7 M4 -7 V7",
    star: "M0 -10 L3 -3 L10 -3 L5 2 L6 9 L0 5 L-6 9 L-5 2 L-10 -3 L-3 -3 Z",
  }).map(([id, shape]) => [id, new Path2D(shape)]));
  function glyph(ctx, id, x, y, size, color, fill) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
    line(ctx, glyphs[id], color, 1.7, fill); ctx.restore();
  }

  function screw(ctx, x, y, id, radius = 10, angle = 0, height = 0) {
    const color = COLORS[id], key = `${id}:${radius}`;
    let image = cache.get(key);
    if (!image) {
      image = document.createElement("canvas");
      const side = (radius * 2 + 9);
      image.width = image.height = side * 2;
      const pen = image.getContext("2d");
      pen.setTransform(2, 0, 0, 2, side, side);
      circle(pen, 0, 2.2, radius + 1, "#50303262");
      circle(pen, 0, 0, radius, color.dark, "#68473a", 0.9);
      const metal = pen.createLinearGradient(0, -radius, 0, radius);
      metal.addColorStop(0, color.light); metal.addColorStop(0.6, color.fill); metal.addColorStop(1, color.dark);
      circle(pen, 0, -0.7, radius - 1.4, metal, color.light, 0.65);
      glyph(pen, color.stamp, 0, -1, radius / 10, color.dark);
      cache.set(key, image);
    }
    ctx.save(); ctx.translate(x, y);
    if (height > 0) {
      box(ctx, -2, -height, 4, height + 1, 1.5, "#997b69");
      for (let y = -height; y < 0; y += 2) line(ctx, `M-2 ${y} l4 -1`, "#e6cfc0", 0.7);
    }
    ctx.translate(0, -height);
    if (angle) ctx.rotate(angle);
    const side = image.width / 2;
    ctx.drawImage(image, -side / 2, -side / 2, side, side);
    ctx.restore();
  }

  function panel(ctx, b, pose, mask, animatePin = -1) {
    ctx.save(); ctx.translate(pose.x, pose.y); ctx.rotate(pose.angle);
    const { w, h } = b, color = COLORS[b.tint];
    box(ctx, -w / 2 + 2, -h / 2 + 5, w, h, h / 2, "#3f29282f");
    const finish = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    finish.addColorStop(0, color.light); finish.addColorStop(0.35, color.fill); finish.addColorStop(1, color.dark);
    box(ctx, -w / 2, -h / 2, w, h, h / 2, finish, color.dark, 2);
    box(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, (h - 8) / 2, null, color.light, 1.2);
    if (b.material === "wood") {
      for (let k = 0; k < 4; k++) {
        const y = -15 + k * 9, x = w * (0.37 + (k % 2) * 0.05);
        line(ctx, `M${-x} ${y} Q${-x / 3} ${y - 9} ${x / 4} ${y - 3} T${x} ${y}`, "#713d3529", 1.2);
      }
    } else {
      box(ctx, -w * 0.37, -h * 0.35, w * 0.44, 5, 2, "#ffffff76");
      circle(ctx, w * 0.23, -h * 0.3, 2.5, "#fff6dcbb");
      box(ctx, w * 0.22, h * 0.24, w * 0.16, 4, 2, "#ffffff3c");
    }
    for (let i = 0; i < 3; i++) {
      circle(ctx, b.pins[i], 1, 9, "#71473c73", "#ffe6ba7d");
      if ((mask & (1 << i)) && i !== animatePin) screw(ctx, b.pins[i], 0, b.colors[i], 11, -pose.angle);
    }
    ctx.restore();
  }

  function crate(ctx, x, y, colorId, count, small = false) {
    const c = COLORS[colorId], w = small ? 82 : 182, h = small ? 56 : 64;
    box(ctx, x, y + 4, w, h, 13, c.dark);
    box(ctx, x, y, w, h, 13, c.fill, c.dark, 1.4);
    box(ctx, x + 4, y + 4, w - 8, h - 8, 10, null, c.light);
    glyph(ctx, c.stamp, x + 20, y + 18, 0.9, "#432c29");
    text(ctx, c.name, x + 32, y + 18, { size: 12 });
    if (small) return;
    text(ctx, `${count} / 3`, x + w - 14, y + 18, { size: 11, align: "right", face: mono });
    for (let i = 0; i < 3; i++) {
      const sx = x + 40 + i * 50;
      circle(ctx, sx, y + 42, 12, "#633e3657", c.light);
      if (i < count) screw(ctx, sx, y + 42, colorId, 9);
    }
  }
  root.ScrewArt = { ink, muted, paper, cream, brass, primary, teal, mono, text, box, circle, line, glyph, screw, panel, crate };
})(globalThis);
