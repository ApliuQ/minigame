(function (root) {
  "use strict";

  const ink = "#3f2926";
  const muted = "#77574d";
  const paper = "#f9ead6";
  const rust = "#963f37";
  const cream = "#fffaf0";
  const accent = "#f0b26b";
  const teal = "#326b61";
  const chinese = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", sans-serif';
  const serif = '"STSong", "Songti SC", "SimSun", "Pocket CJK", Georgia, serif';
  const names = ["奶油喵", "橘子喵", "墨墨喵", "小鱼干", "团饭", "毛线球",
    "梅花爪", "鲜牛奶", "小铃铛", "抹茶杯", "花点喵", "玩具鼠"];
  const colors = ["#f1c18e", "#e48f60", "#696282", "#7db0ad", "#9aae7c", "#c77d88",
    "#e3a195", "#7e9fb4", "#edbf65", "#84a489", "#cb967c", "#c29dbb"];

  function box(ctx, x, y, w, h, radius, fill, stroke, weight = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
  }

  function text(ctx, value, x, y, options = {}) {
    const { color = ink, size = 16, weight = 600, font = chinese, align = "left", maxWidth } = options;
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    if (maxWidth) ctx.fillText(value, x, y, maxWidth);
    else ctx.fillText(value, x, y);
  }

  function line(ctx, d, color = ink, width = 1.8) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke(new Path2D(d));
  }

  function path(ctx, d, fill, stroke = ink, width = 1.8) {
    const p = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p);
    }
    if (stroke) {
      ctx.lineJoin = "round";
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke(p);
    }
  }

  function ellipse(ctx, x, y, rx, ry, fill, stroke) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  function star(ctx, x, y, radius, fill, stroke) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5 - Math.PI / 2;
      const r = radius * (i % 2 ? 0.46 : 1);
      ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  function cat(ctx, kind) {
    const fur = { 0: "#ffe5ad", 1: "#eea369", 2: "#6a617f", 10: "#fff0d8" }[kind];
    const dark = kind === 2;
    const features = dark ? "#fff0d5" : ink;
    path(ctx, "M-17 0 Q-19 -8 -16 -17 Q-15 -19 -12 -17 L-6 -12 Q0 -14 6 -12 L13 -17 Q17 -19 17 -15 Q19 -7 17 0 Q20 6 17 11 Q13 17 0 17 Q-13 17 -17 11 Q-20 5 -17 0 Z", fur);
    path(ctx, "M-15 -14 L-9 -10 L-14 -7 Z M15 -14 L9 -10 L14 -7 Z", dark ? "#b397b3" : "#df8b83", null);
    if (kind === 1) line(ctx, "M-4 -11 L-3 -7 M0 -12 L0 -7 M4 -11 L3 -7", "#a35d46", 1.7);
    if (kind === 0) path(ctx, "M-3 -12 Q0 -14 5 -12 Q6 -7 1 -6 Q-4 -6 -3 -12 Z", "#edb973", null);
    if (kind === 10) {
      path(ctx, "M-17 0 Q-18 -5 -17 -9 L-9 -11 Q-3 -7 -5 -3 Q-8 0 -17 1 Z", "#aa6949", null);
      path(ctx, "M17 0 Q20 9 14 13 Q10 16 6 16 Q4 10 9 7 Z", "#e8a260", null);
    }
    ellipse(ctx, -12, 7, 2.6, 1.5, dark ? "#b797a7" : "#e99183");
    ellipse(ctx, 12, 7, 2.6, 1.5, dark ? "#b797a7" : "#e99183");
    if (kind === 0) line(ctx, "M-10 3 Q-8 0 -6 3 M6 3 Q8 0 10 3", features, 1.7);
    else {
      ellipse(ctx, -8, 2.5, 1.25, 1.8, features);
      ellipse(ctx, 8, 2.5, 1.25, 1.8, features);
    }
    path(ctx, "M-2 5 Q0 4 2 5 L0 7 Z", dark ? "#e1a2a4" : "#9b504d", null);
    line(ctx, "M-4 8 Q-2 11 0 8 Q2 11 4 8", features, 1.3);
  }

  const objects = {
    3(ctx) {
      path(ctx, "M-17 0 Q-6 -14 9 -6 L16 -11 L17 10 L9 5 Q-5 14 -17 0 Z", "#96c5c1");
      line(ctx, "M-3 -7 Q2 0 -3 7 M5 -4 L7 0 L5 4", "#478880", 1.6);
      ellipse(ctx, -10, -1, 1.65, 1.65, ink);
    },
    4(ctx) {
      path(ctx, "M-17 8 Q-14 -1 -5 -14 Q0 -19 5 -14 Q14 -1 17 8 Q18 14 12 15 L-12 15 Q-18 14 -17 8 Z", "#fff3d4");
      path(ctx, "M-7 15 L-6 4 Q0 1 6 4 L7 15 Z", "#527363");
      ellipse(ctx, -6, -4, 2.3, 1.4, "#f1b59b");
      ellipse(ctx, 6, -4, 2.3, 1.4, "#f1b59b");
    },
    5(ctx) {
      ellipse(ctx, -1, -1, 13, 13, "#e49ba4", ink);
      line(ctx, "M-12 -6 Q0 -5 7 8 M-9 -10 Q1 -10 10 4 M-4 -13 Q6 -11 11 -2 M-11 6 Q-1 7 3 11 M10 7 Q10 15 16 14 Q20 11 17 9", "#9b576b");
    },
    6(ctx) {
      path(ctx, "M0 -1 C5 -1 13 6 12 11 Q12 16 6 15 Q0 12 -6 15 Q-12 16 -12 11 C-13 6 -5 -1 0 -1 Z", "#efa6a0");
      ellipse(ctx, -13, -3, 3.6, 4.5, "#efa6a0", ink);
      ellipse(ctx, -5, -9, 3.7, 4.9, "#efa6a0", ink);
      ellipse(ctx, 5, -9, 3.7, 4.9, "#efa6a0", ink);
      ellipse(ctx, 13, -3, 3.6, 4.5, "#efa6a0", ink);
    },
    7(ctx) {
      path(ctx, "M-11 -7 L-7 -15 L7 -15 L11 -7 L11 14 L-11 14 Z", "#f7f0db");
      path(ctx, "M-11 0 L11 0 L11 8 L-11 8 Z", "#8bb5c7", null);
      line(ctx, "M-11 -7 L11 -7 M-7 -15 L-7 -18 L7 -18 L7 -15", ink, 1.6);
      path(ctx, "M0 1 L3 5 Q0 9 -3 5 Z", "#fff6e1", null);
    },
    8(ctx) {
      ellipse(ctx, 0, -13, 3, 3, "#f8d183", ink);
      path(ctx, "M-8 -6 Q-7 -12 0 -12 Q7 -12 8 -6 L10 5 L14 10 Q9 13 0 13 Q-9 13 -14 10 L-10 5 Z", "#f2c775");
      ellipse(ctx, 0, 13, 3.3, 2.5, "#d19652", ink);
      line(ctx, "M-5 -4 Q-4 -8 -1 -9 M-10 9 Q0 11 10 9", "#a46d40", 1.5);
    },
    9(ctx) {
      path(ctx, "M9 -6 Q22 -7 18 4 Q16 8 10 7", null);
      path(ctx, "M-15 -7 L12 -7 L10 7 Q8 13 -1 13 Q-11 13 -13 7 Z", "#97b99c");
      ellipse(ctx, -1.5, -7, 13.5, 4.2, "#f7d399", ink);
      line(ctx, "M-4 -12 Q-8 -16 -4 -18 M3 -12 Q0 -16 4 -18 M-10 15 L11 15", "#53755d", 1.5);
    },
    11(ctx) {
      line(ctx, "M8 6 Q19 13 19 3 Q18 -2 16 0", "#9d638d");
      ellipse(ctx, -10, -6, 5, 6, "#d1accb", ink);
      ellipse(ctx, -1, -8, 5.5, 6, "#d1accb", ink);
      path(ctx, "M-17 6 Q-15 -4 -4 -5 Q5 -7 11 1 Q15 10 5 12 Q-7 14 -17 6 Z", "#beb0d0");
      ellipse(ctx, -9, 4, 1.4, 1.55, ink);
      ellipse(ctx, -17, 7, 2, 1.7, "#a4648b");
    },
  };

  function icon(ctx, kind, x, y, size = 43) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 44, size / 44);
    if ([0, 1, 2, 10].includes(kind)) cat(ctx, kind);
    else objects[kind](ctx);
    ctx.restore();
  }

  const cards = new Map();
  function card(ctx, kind, x, y, w, h, { blocked = false, layer = 0, highlight = false } = {}) {
    const key = `${kind}:${w}:${h}:${blocked}:${layer % 2}:${highlight}`;
    let sprite = cards.get(key);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = (w + 6) * 3;
      sprite.height = (h + 12) * 3;
      const tile = sprite.getContext("2d");
      tile.scale(3, 3);
      drawCard(tile, kind, w / 2 + 3, h / 2 + 3, w, h, blocked, layer, highlight);
      cards.set(key, sprite);
    }
    ctx.drawImage(sprite, x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 12);
  }

  function drawCard(ctx, kind, x, y, w, h, blocked, layer, highlight) {
    const left = x - w / 2;
    const top = y - h / 2;
    if (!blocked) box(ctx, left - 1, top + 5, w + 2, h + 2, 9, "#4e332940");
    box(ctx, left, top + 4, w, h, 9, blocked ? "#897066" : "#bd8d72");
    box(ctx, left, top, w, h, 9, blocked ? "#ab998c" : layer % 2 ? "#fff4dc" : "#fff9ea",
      highlight ? "#c06a43" : blocked ? "#836c61" : "#d7ad90", highlight ? 2 : 1);
    box(ctx, left + 4, top + 4, w - 8, h - 8, 6, null, blocked ? "#927b6e" : "#f0dcc2");
    ctx.save();
    if (blocked) ctx.globalAlpha = 0.42;
    icon(ctx, kind, x, y, w * 0.82);
    ctx.restore();
  }

  root.CatArt = { ink, muted, paper, rust, cream, accent, teal, serif, names, colors,
    box, text, path, line, ellipse, star, icon, card };
})(globalThis);
