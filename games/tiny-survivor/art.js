(function (root) {
  "use strict";

  const ink = "#284139", muted = "#526c58", paper = "#fff2ce", cream = "#fff8e0";
  const teal = "#28776a", gold = "#f2bc5d", red = "#c95057", dark = "#1f5f56";
  const font = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const mono = 'Consolas, "Courier New", monospace';
  const cache = new Map();

  function text(ctx, text, x, y, options = {}) {
    const { size = 15, color = ink, weight = 600, align = "left", face = font } = options;
    ctx.font = `${weight} ${size}px ${face}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  function box(ctx, x, y, w, h, radius, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function ellipse(ctx, x, y, rx, ry, fill, stroke, width = 1.4) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function path(ctx, form, fill, edge, width = 1.6) {
    const shape = typeof form === "string" ? new Path2D(form) : form;
    if (fill) { ctx.fillStyle = fill; ctx.fill(shape); }
    if (edge) {
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(shape);
    }
  }
  function eyes(ctx, gap, y, color = ink) {
    ellipse(ctx, -gap, y, 1.2, 2.0, color);
    ellipse(ctx, gap, y, 1.2, 2.0, color);
  }
  function bloom(ctx, x, y, color, size = 4) {
    ellipse(ctx, x - size * 0.6, y, size * 0.65, size * 0.5, color);
    ellipse(ctx, x + size * 0.6, y, size * 0.65, size * 0.5, color);
    ellipse(ctx, x, y - size * 0.55, size * 0.5, size * 0.65, color);
    ellipse(ctx, x, y + size * 0.55, size * 0.5, size * 0.65, color);
    ellipse(ctx, x, y, size * 0.35, size * 0.35, "#ecbc63");
  }

  function chick(ctx) {
    ellipse(ctx, 0, 8, 11, 7, "#ffc65e", ink);
    path(ctx, "M-9 14 q-4 4 3 4 M6 14 q7 3 3 4", null, "#b86738", 2.4);
    ellipse(ctx, 0, -3, 14, 12, "#ffdb78", ink);
    path(ctx, "M-14 -9 Q-10 -21 1 -21 Q10 -21 15 -9 L11 -7 Q-2 -10 -14 -6 Z", "#68bba0", ink);
    path(ctx, "M2 -20 Q4 -27 11 -26 Q10 -22 7 -20", "#92d379", ink, 1.1);
    ellipse(ctx, -8, 1, 2.5, 1.5, "#ef9d75");
    ellipse(ctx, 8, 1, 2.5, 1.5, "#ef9d75");
    eyes(ctx, 5, -2);
    path(ctx, "M-3 1 Q0 0 3 1 Q0 5 -3 1 Z", "#e98948", "#a86443", 0.9);
    path(ctx, "M-8 7 Q0 11 9 6 L4 13 L-4 12 Z", "#4b947d", ink, 1);
  }

  function bunny(ctx) {
    path(ctx, "M-9 -9 Q-17 -29 -8 -26 Q-3 -26 -2 -12 M4 -12 Q5 -31 12 -27 Q17 -25 10 -8",
      "#eecffc", ink);
    path(ctx, "M-8 -13 Q-12 -24 -9 -24 M8 -13 Q11 -22 11 -24", null, "#c995d6", 1.8);
    ellipse(ctx, 0, 10, 11, 7, "#9b87d7", ink);
    ellipse(ctx, 0, -2, 13, 11, "#f2e0ff", ink);
    eyes(ctx, 5.2, -2);
    ellipse(ctx, 0, 2, 1.5, 1.1, "#b973a4");
    ellipse(ctx, -8, 2, 2.2, 1.4, "#e6a3ba");
    ellipse(ctx, 8, 2, 2.2, 1.4, "#e6a3ba");
    path(ctx, "M-7 8 L0 13 L7 8", null, "#655092", 2);
    ellipse(ctx, 0, 12.4, 2.2, 2.2, "#ffdb7f", ink, 0.9);
  }

  function fox(ctx) {
    path(ctx, "M4 9 Q18 5 19 13 Q14 19 8 16 Z", "#f38e59", ink);
    path(ctx, "M15 10 Q19 11 19 13 L15 16 L12 14 Z", "#ffefd2");
    ellipse(ctx, 0, 9, 11, 7, "#f69a68", ink);
    path(ctx, "M-14 0 L-13 -17 L-6 -12 Q0 -14 6 -12 L14 -17 L14 0 Q10 9 0 9 Q-10 8 -14 0 Z", "#ffab6f", ink);
    path(ctx, "M-13 -2 Q-7 -3 0 1 Q6 -3 13 -2 Q11 8 0 8 Q-10 7 -13 -2 Z", "#fff1d5");
    path(ctx, "M-11 -12 L-7 -9 L-11 -6 Z M11 -12 L7 -9 L11 -6 Z", "#cf715c");
    eyes(ctx, 5.7, -3.2);
    ellipse(ctx, 0, 2, 1.6, 1, ink);
    path(ctx, "M-7 9 L0 13 L8 7", null, "#418b83", 2.3);
  }

  function slime(ctx, color = "#8dd783", edge = "#3c6a54") {
    path(ctx, "M-15 8 Q-14 -2 -7 -9 Q0 -13 7 -8 Q14 -4 15 7 Q13 13 0 13 Q-13 13 -15 8 Z", color, edge);
    ellipse(ctx, -5, -5, 3.6, 2.2, "#f9ffdc95");
    eyes(ctx, 4.2, 3.5);
    path(ctx, "M-1.8 7 Q0 9 1.8 7", null, edge, 1.05);
  }

  const sprites = {
    chick, bunny, fox, slime,
    frog(ctx) {
      ellipse(ctx, 0, 9, 10, 8, "#80ba71", ink);
      path(ctx, "M-14 2 Q-16 -10 -9 -12 Q-5 -13 -3 -9 H3 Q6 -14 11 -11 Q17 -9 14 2 Q8 12 0 9 Q-10 11 -14 2 Z", "#b5df91", ink);
      eyes(ctx, 7, -5);
      path(ctx, "M-4 2 Q0 6 4 2", null, ink, 1.2);
      path(ctx, "M-4 8 L5 8 L1 13 H5 L-3 18 L-1 13 H-5 Z", "#edc34d", ink, 1);
    },
    sprout(ctx) {
      slime(ctx, "#a8cceb", "#526d9e");
      path(ctx, "M0 -8 Q-5 -16 -2 -19 Q4 -17 4 -11 Q8 -17 11 -15 Q10 -10 3 -8", "#85d3a9", ink, 1.1);
    },
    ram(ctx) {
      ellipse(ctx, 0, 2, 12, 12, "#e99570", "#663b48");
      for (const direction of [-1, 1]) {
        ctx.save(); ctx.scale(direction, 1);
        path(ctx, "M7 -7 Q18 -13 17 0 Q16 7 11 4 Q9 2 12 -1 Q13 -5 8 -3 Z", "#ffe6b1", "#68484a");
        ctx.restore();
      }
      eyes(ctx, 4.2, 2);
      path(ctx, "M-7 -3 l5 2 M7 -3 l-5 2", null, "#873e51", 1.2);
      ellipse(ctx, 0, 7, 4.5, 2.5, "#d67c6e");
    },
    witch(ctx) {
      path(ctx, "M-13 11 Q-12 -6 -1 -12 Q10 -10 14 10 Q7 17 -13 11 Z", "#a98bd2", "#504473");
      path(ctx, "M-15 -6 L-5 -9 L0 -19 Q3 -20 7 -16 L7 -10 L15 -7 Q3 -1 -15 -6 Z", "#7265a9", "#504473");
      ellipse(ctx, 0, 2, 8.7, 7.1, "#efd7ff");
      eyes(ctx, 3.8, 0.8);
      ellipse(ctx, 11, 6, 3, 3, "#ffe79c", "#8b6289", 0.8);
    },
    mushroom(ctx) {
      ellipse(ctx, 0, 5, 9, 10, "#ffdfae", "#7e4d4f");
      path(ctx, "M-17 -2 Q-13 -14 0 -15 Q14 -15 17 -1 Q15 4 0 3 Q-16 4 -17 -2 Z", "#ed887f", "#793f56");
      ellipse(ctx, -8, -5, 3.2, 2.1, "#ffe6ba");
      ellipse(ctx, 1, -10, 4.1, 2.5, "#ffe6ba");
      ellipse(ctx, 9, -3, 3, 1.9, "#ffe6ba");
      eyes(ctx, 3.5, 8);
    },
    elite(ctx) {
      slime(ctx, "#ffd581", "#a26343");
      path(ctx, "M-9 -6 L-11 -18 L-5 -13 L0 -21 L5 -13 L11 -18 L9 -6 Z", "#ecaa5a", "#8c5e3f");
      ellipse(ctx, 0, -10, 2.4, 2.1, "#c9779b");
    },
    boss(ctx) {
      path(ctx, "M-17 6 Q-18 -5 -10 -12 Q0 -19 10 -12 Q18 -4 17 7 Q15 15 0 15 Q-15 15 -17 6 Z", "#6eb8a3", "#274c49");
      path(ctx, "M-13 -10 L-16 -22 L-8 -17 L-6 -24 L1 -18 L6 -24 L8 -17 L16 -22 L13 -10 Z", "#a6d79c", "#3c7358");
      ellipse(ctx, 0, -13, 3.2, 2, "#efbb68");
      eyes(ctx, 6, 1);
      path(ctx, "M-5 6 Q0 3 5 6 Q0 10 -5 6 Z", "#4d7660", "#375c56", 0.8);
      ellipse(ctx, -12, 4, 2.9, 1.7, "#b3db9c");
      ellipse(ctx, 12, 4, 2.9, 1.7, "#b3db9c");
    },
    gem(ctx) {
      path(ctx, "M0 -7 L5 -2 L4 4 L0 7 L-4 4 L-5 -2 Z", "#75dddb", "#327988", 1.2);
      path(ctx, "M0 -6 L-3 -1 L0 4 L3 -1 Z", "#cbfff0");
    },
    chest(ctx) {
      box(ctx, -12, -5, 24, 17, 4, "#e79d54", "#664747", 1.5);
      path(ctx, "M-12 -3 Q-11 -12 0 -12 Q11 -12 12 -3 Z", "#ffd782", "#7d5744");
      box(ctx, -3, -3, 6, 8, 1, "#fff0aa", "#8c5d43", 1);
    },
    heart(ctx) {
      path(ctx, "M0 9 Q-17 -1 -9 -9 Q-4 -12 0 -6 Q4 -12 9 -9 Q17 -1 0 9 Z", "#fa8f91", "#943e62");
      path(ctx, "M-6 -6 Q-10 -5 -7 -1", null, "#ffe2c8", 1.8);
    },
    magnet(ctx) {
      path(ctx, "M-9 -8 V0 A9 9 0 0 0 9 0 V-8 H4 V0 A4 4 0 0 1 -4 0 V-8 Z", "#e88ca9", "#814a7c");
      path(ctx, "M-9 -6 H-4 M4 -6 H9", null, "#f9e2ff", 2.2);
    },
    coin(ctx) {
      ellipse(ctx, 0, 0, 9, 9, "#f6cb64", "#956845");
      ellipse(ctx, 0, 0, 5.9, 5.9, null, "#ffebaa", 1.2);
      path(ctx, "M-2 0 H2 M0 -3 V3", null, "#a37342", 1);
    },
  };

  function bitmap(id, flash) {
    const key = flash ? `${id}:flash` : id;
    if (cache.has(key)) return cache.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 132;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(2.5, 0, 0, 2.5, 66, 72);
    sprites[id](ctx);
    if (flash) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "#fffae7c9";
      ctx.fillRect(-33, -33, 66, 66);
    }
    cache.set(key, canvas);
    return canvas;
  }

  function sprite(ctx, id, x, y, size = 40, flip = 1, flash = false) {
    const image = bitmap(id, flash);
    if (flip < 0) {
      ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
      ctx.drawImage(image, -size / 2, -size * 0.545, size, size);
      ctx.restore();
    } else ctx.drawImage(image, x - size / 2, y - size * 0.545, size, size);
  }

  function compactSprite(id, size, flash = false) {
    const scaled = document.createElement("canvas");
    scaled.width = scaled.height = Math.round(size);
    const source = scaled.getContext("2d", { willReadFrequently: true });
    source.drawImage(bitmap(id, flash), 0, 0, scaled.width, scaled.height);
    const pixels = source.getImageData(0, 0, scaled.width, scaled.height);
    let left = scaled.width, top = scaled.height, right = 0, bottom = 0;
    for (let y = 0; y < scaled.height; y++) {
      for (let x = 0; x < scaled.width; x++) {
        if (!pixels.data[(y * scaled.width + x) * 4 + 3]) continue;
        left = Math.min(x, left); top = Math.min(y, top);
        right = Math.max(x + 1, right); bottom = Math.max(y + 1, bottom);
      }
    }
    const canvas = document.createElement("canvas");
    canvas.width = right - left; canvas.height = bottom - top;
    canvas.getContext("2d").drawImage(scaled, left, top, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    return { canvas, left: left - scaled.width / 2, top: top - scaled.height * 0.545 };
  }

  const paths = Object.fromEntries(Object.entries({
    knife: "M-10 10 L-4 4 M-7 1 L-1 7 M-3 3 L1 -8 L11 -11 L8 -1 L-3 3",
    orb: "M-9 2 a9 6 -32 1 1 17 -4 a9 6 -32 1 1 -17 4 M-1 -5 L2 3 M-4 0 L5 -2",
    lightning: "M0 -11 L-7 2 L-1 2 L-3 11 L8 -3 L2 -3 L4 -11 Z",
    fire: "M3 -11 Q3 -4 -1 -1 Q-3 -5 -3 -6 Q-11 3 -7 8 Q0 13 7 8 Q13 2 3 -11 Z",
    boomerang: "M-9 -9 Q-12 0 -4 8 Q3 13 11 6 L7 3 Q1 6 -2 0 L-4 -9 Z",
    shield: "M0 -11 L9 -7 V1 Q9 8 0 11 Q-9 8 -9 1 V-7 Z M-4 0 L-1 4 L5 -3",
    haste: "M-9 -6 L-3 0 L-9 6 M-1 -6 L5 0 L-1 6 M7 -6 L13 0 L7 6",
    power: "M-8 9 L7 -7 M0 -9 H9 V0 M-10 3 L-4 9 M-9 -7 H-3 M-6 -10 V-4",
    vigor: "M0 9 C-18 1 -8 -13 0 -5 C8 -13 18 1 0 9 Z",
    coins: "M0 -9 A9 9 0 1 1 0 9 A9 9 0 1 1 0 -9 M-4 0 H4 M0 -4 V4",
  }).map(([id, d]) => [id, new Path2D(d)]));
  paths.magnet = new Path2D("M-8 -8 V1 A8 8 0 0 0 8 1 V-8 M-8 -3 H-4 M4 -3 H8");
  paths.heal = paths.vigor;
  paths.ward = paths.shield;

  function glyph(ctx, id, x, y, size = 1, color = ink, rotation = 0) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
    if (rotation) ctx.rotate(rotation);
    path(ctx, paths[id], null, color, 1.85);
    ctx.restore();
  }

  function meadow() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 288;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    ctx.fillStyle = "#b7d398";
    ctx.fillRect(0, 0, 144, 144);
    ellipse(ctx, 43, 44, 36, 29, "#c6db9d56");
    ellipse(ctx, 100, 102, 38, 33, "#a5c78c4d");
    for (let i = 0; i < 38; i++) {
      const x = 4 + (i * 37 + 11) % 136, y = 4 + (i * 59 + 9) % 136;
      if (i % 13 === 0) bloom(ctx, x, y, "#f9eec2", 2.1);
      else if (i % 3 === 0) path(ctx, `M${x - 2} ${y} q1 0.4 2 3 l2 -4`, null, "#7ba8739c", 0.8);
      else ellipse(ctx, x, y, 1, 0.75, "#8eac74aa");
    }
    return canvas;
  }

  root.TinyArt = { ink, muted, paper, cream, teal, gold, red, dark, mono, text, box, ellipse, path, bloom, sprite, glyph, meadow, compactSprite };
})(globalThis);
