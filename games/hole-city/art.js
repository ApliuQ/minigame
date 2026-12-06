(function (root) {
  "use strict";
  const S = root.HoleSim;
  const ink = "#273c65", faded = "#55719c", white = "#fff9ea", dark = "#172344", indigo = "#3d62a0";
  const colors = [["#ffd284","#d78e63","#a86159"],["#9ce0d3","#599db8","#526ca2"],
    ["#ffada6","#ce6e80","#8e5b83"],["#cfbffc","#9684ca","#70619b"]];
  const font = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const mono = 'Consolas, "Courier New", monospace';
  const cache = new Map();
  function text(ctx, value, x, y, { size = 14, color = ink, weight = 700, align = "left", face = font } = {}) {
    ctx.font = `${weight} ${size}px ${face}`;
    ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillStyle = color; ctx.fillText(value, x, y);
  }
  function box(ctx, x, y, w, h, r, fill, stroke, width = 1) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function ellipse(ctx, x, y, rx, ry, fill, stroke, width = 1) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function poly(ctx, points, fill, stroke, width = 1) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) {
      if (!i) ctx.moveTo(points[0], points[1]); else ctx.lineTo(points[i], points[i + 1]);
    }
    if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function block(ctx, x, y, w, d, h, palette) {
    const g = d * 0.55, q = y - h;
    const top = [x - w / 2, q, x - w / 2 + d, q - g, x + w / 2 + d, q - g, x + w / 2, q];
    poly(ctx, [x - w / 2, q, x + w / 2, q, x + w / 2, y, x - w / 2, y], palette[1]);
    poly(ctx, [x + w / 2, q, x + w / 2 + d, q - g, x + w / 2 + d, y - g, x + w / 2, y], palette[2]);
    poly(ctx, top, palette[0], "#3c52703b");
  }
  function cylinder(ctx, x, y, r, h, light, shade) {
    box(ctx, x - r, y - h, r * 2, h, 0, shade);
    ellipse(ctx, x, y, r, r * 0.47, shade);
    ellipse(ctx, x, y - h, r, r * 0.49, light, "#435b7e40");
  }
  const models = {
    cone(ctx) {
      block(ctx, -1, 0, 12, 3, 2, ["#ffc377","#dd8a66","#ad615d"]);
      poly(ctx, [-5,-3,0,-17,5,-3], "#f18350", "#bb5c51");
      poly(ctx, [-2,-11,2,-11,3,-8,-3,-8], "#fff1a9");
    },
    hydrant(ctx) {
      cylinder(ctx, 0, 0, 6.5, 11, "#fbab91", "#bc565d");
      cylinder(ctx, 0, -11, 7.5, 2.5, "#f8cfaa", "#e17a75");
      ellipse(ctx, -5, -6, 3, 3, "#e78f82");
    },
    person(ctx, c) {
      box(ctx, -4, -6, 3, 7, 1, "#405884"); box(ctx, 1, -6, 3, 7, 1, "#405884");
      box(ctx, -5.5, -17, 11, 11, 3, c[1]);
      ellipse(ctx, 0, -19, 4.2, 5, "#f2bd94", "#8a657b");
      ellipse(ctx, -0.8, -22, 4.1, 2.3, c[2]);
    },
    crate(ctx) {
      block(ctx, -3, 0, 17, 6, 9, ["#fbd894","#c89463","#9d7657"]);
      poly(ctx, [-9,-8,3,-2], null, "#f5c57e", 1.8);
      poly(ctx, [-5,-9,-1,-12,6,-12], null, "#ad8058");
    },
    bin(ctx, c) {
      cylinder(ctx, 0, 0, 6.7, 12, c[0], c[2]);
      cylinder(ctx, 0, -11, 8, 3, c[0], c[1]);
      poly(ctx, [-3,-9,-3,-3,3,-3,3,-9], null, "#e4eddc91");
    },
    umbrella(ctx, c) {
      box(ctx, -1, -21, 2, 22, 1, "#776987");
      ellipse(ctx, 0, -20, 13, 4, c[2]);
      poly(ctx, [-13,-21,-5,-28,0,-30,7,-27,13,-21], c[0], c[1]);
      poly(ctx, [0,-29,-3,-21,4,-21], c[1]);
      ellipse(ctx, 0, 1, 5, 2, c[2]);
    },
    bench(ctx) {
      for (const x of [-11, 10]) box(ctx, x, -6, 3, 7, 1, "#76718d");
      block(ctx, -3, -4, 27, 6, 3, ["#f4c489","#b68160","#8a695e"]);
      block(ctx, 0, -8, 27, 4, 5, ["#fedb9a","#db9e6d","#ae765c"]);
    },
    bike(ctx, c) {
      for (const x of [-8, 8]) ellipse(ctx, x, -4, 5, 5, null, "#475478", 2);
      poly(ctx, [-8,-4,-2,-11,3,-4,-8,-4,1,-4,6,-13,8,-4], null, c[2], 1.8);
      poly(ctx, [-5,-12,0,-12], null, "#38466b", 2);
    },
    shrub(ctx, c) {
      cylinder(ctx, 0, 0, 9, 5, "#d2dc92", "#aa8b73");
      for (const [x,y,r] of [[-6,-9,6],[4,-11,8],[0,-15,7]]) ellipse(ctx, x, y, r, r * 0.86, "#88be8a", "#65937c");
      ellipse(ctx, 1, -17, 2, 1.7, c[0]);
    },
    cart(ctx, c) {
      ellipse(ctx, -8, -1, 4, 4, "#434e73"); ellipse(ctx, 9, -1, 4, 4, "#434e73");
      block(ctx, -4, -3, 22, 10, 10, c);
      box(ctx, -12, -23, 2, 11, 1, c[2]); box(ctx, 10, -23, 2, 11, 1, c[2]);
      block(ctx, -4, -22, 25, 9, 3, ["#fff1bd",c[1],c[2]]);
    },
    car(ctx, c) {
      for (const x of [-13, 10]) ellipse(ctx, x, -1, 4, 4, "#354463");
      block(ctx, -5, -2, 32, 10, 7, c);
      block(ctx, -4, -9, 18, 8, 6, ["#d7f4f3","#85b3ce",c[2]]);
      box(ctx, -20, -6, 5, 3, 1, "#fff4a6");
    },
    tree(ctx, c) {
      cylinder(ctx, 0, 0, 4, 21, "#d6ab86", "#9d765e");
      for (const [x,y,rx,ry,shade] of [[-8,-28,11,13,"#70a981"],[7,-31,12,13,"#5c9b80"],[-1,-37,13,12,"#96c993"]]) {
        ellipse(ctx, x, y, rx, ry, shade, "#5a8d745f");
      }
      ellipse(ctx, -7, -39, 2.6, 2.6, c[0]);
      ellipse(ctx, 8, -30, 2, 2, c[0]);
    },
    van(ctx, c) {
      for (const x of [-15, 13]) ellipse(ctx, x, 0, 4.3, 4.3, "#384765");
      block(ctx, -8, -3, 35, 15, 19, c);
      box(ctx, -23, -20, 10, 7, 1.5, "#a6d6e4");
      box(ctx, -8, -16, 15, 2.5, 1.2, "#fff3c4");
      box(ctx, -8, -11, 10, 2, 1, "#fff3c4");
    },
    kiosk(ctx, c) {
      block(ctx, -9, 0, 43, 17, 22, ["#f8d0a5","#e4a98e","#a88497"]);
      box(ctx, -18, -18, 23, 11, 2, "#566e94");
      block(ctx, -10, -23, 48, 18, 6, c);
      for (const x of [-28,-16,-4,8]) box(ctx, x, -23, 5, 5, 1, "#f6f1cfbd");
    },
    house(ctx, c) {
      block(ctx, -12, 0, 56, 23, 32, ["#fff1cd","#eac7a5","#baa4b5"]);
      for (const x of [-34,-4]) {
        box(ctx, x, -23, 10, 10, 1.5, "#85b3cc", "#fcedd0");
        poly(ctx, [x + 5,-22,x + 5,-14], null, "#e6f2e9");
      }
      box(ctx, -22, -16, 12, 16, 2, "#a484a0");
      poly(ctx, [-44,-29,-14,-49,16,-29], c[1], c[2]);
      poly(ctx, [-14,-49,9,-62,39,-42,16,-29], c[0], c[2]);
      poly(ctx, [-42,-29,16,-29,39,-42], null, c[2], 2);
    },
  };
  function sprite(ctx, obj, x, y, angle = 0, scale = 1) {
    const id = `${obj.kind}:${obj.variant}`;
    if (!cache.has(id)) {
      const image = document.createElement("canvas");
      image.width = 190; image.height = 176;
      const pen = image.getContext("2d");
      pen.setTransform(2, 0, 0, 2, 94, 146);
      models[obj.kind](pen, colors[obj.variant]);
      cache.set(id, image);
    }
    const image = cache.get(id);
    if (angle || scale !== 1) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
      ctx.drawImage(image, -47, -73, 95, 88); ctx.restore();
    } else ctx.drawImage(image, x - 47, y - 73, 95, 88);
  }
  function ring(ctx, x, y, radius, skin, spin = 0) {
    const r = radius, c = S.SKINS.find((s) => s.id === skin) ?? S.SKINS[0];
    ellipse(ctx, x, y + 3, r + 3, r * 0.69 + 3, "#29375b46");
    ellipse(ctx, x, y, r + 2, r * 0.69 + 2, c.base, "#334467", 1);
    const fade = ctx.createLinearGradient(0, y - r, 0, y + r);
    fade.addColorStop(0, "#141f40"); fade.addColorStop(1, c.base);
    ellipse(ctx, x, y, r - 2, Math.max(2, r * 0.69 - 2), fade, c.edge, Math.max(1.5, Math.min(3.5, r / 9)));
    ellipse(ctx, x, y + r * 0.13, r * 0.52, r * 0.24, "#111b37a0");
    for (let i = 0; i < 3; i++) {
      const a = spin + i * Math.PI * 2 / 3;
      ellipse(ctx, x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.49, Math.max(0.8, r * 0.045), Math.max(0.6, r * 0.035), c.edge);
    }
  }
  function pave(ctx, run) {
    const { theme, tiles } = run, s = S.CELL;
    ctx.fillStyle = theme.path;
    ctx.fillRect(0, 0, S.WORLD_W, S.WORLD_H);
    for (const tile of tiles) {
      const x = tile.col * s, y = tile.row * s;
      const { kind, variant } = tile;
      if (kind === "water") {
        box(ctx, x + 4, y + 4, s - 8, s - 8, 18, theme.water);
        for (let j = 0; j < 6; j++) {
          const waveX = x + 14 + (j * 49 + variant * 7) % 110, waveY = y + 15 + j * 22;
          poly(ctx, [waveX,waveY,waveX + 7,waveY - 2,waveX + 16,waveY], null, "#e0f9f193", 2);
        }
        continue;
      }
      box(ctx, x + 10, y + 10, s - 20, s - 20, 13, kind === "pier" ? "#e9c191" : theme.block, "#f8f2d882", 2);
      box(ctx, x + 20, y + 21, s - 40, s - 42, kind === "rows" ? 5 : 14, kind === "plaza" || kind === "pier" ? theme.block : theme.ground);
      if (kind === "rows" || kind === "pier") {
        for (let i = 35; i < 125; i += 16) poly(ctx, [x + 21,y + i,x + 128,y + i], null, "#fff3cc70", 2);
      } else {
        for (let i = 0; i < 11; i++) {
          const dx = (i * 37 + variant * 11) % 93, dy = (i * 29 + variant * 9) % 92;
          ellipse(ctx, x + 30 + dx, y + 29 + dy, 1.3, 0.9, "#fff8d998");
        }
      }
      for (let i = 0; i < 3; i++) {
        box(ctx, x + 45 + i * 27, y + 1, 12, 1.5, 0.7, "#fff4d9a0");
        box(ctx, x + 2, y + 49 + i * 25, 1.5, 10, 0.7, "#fff4d9a0");
      }
    }
  }
  root.HoleArt = { ink, faded, white, dark, indigo, mono, text, box, ellipse, poly, sprite, ring, pave };
})(globalThis);
