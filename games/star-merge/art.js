(function (root) {
  "use strict";

  const P = root.StarPhysics;
  const ink = "#eef3ff";
  const quiet = "#a9b9de";
  const mint = "#83e7e0";
  const lilac = "#d1bbfe";
  const amber = "#ffbd96";
  const panel = "#151c3a";
  const palette = [
    ["#e3befa", "#9064be", "#3b2865"], ["#f0f5ff", "#96bad7", "#3a5583"],
    ["#fbe0be", "#c08467", "#633d50"], ["#ffc397", "#df655b", "#6b283e"],
    ["#a4f6f6", "#4d9be9", "#223b8f"], ["#b4d8ff", "#586ae9", "#282b80"],
    ["#feebbf", "#dfa275", "#925573"], ["#ffedc9", "#b887d7", "#51396e"],
    ["#ffffff", "#a6deff", "#506cd3"], ["#fff6c0", "#ffa766", "#b5426b"],
    ["#a582ef", "#59357e", "#101029"],
  ];
  const font = '"Pocket CJK", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const mono = 'Consolas, "Courier New", monospace';
  const tau = Math.PI * 2;
  const sprites = [];

  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function box(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function text(ctx, value, x, y, options = {}) {
    const { color = ink, size = 15, weight = 600, align = "left", family = font } = options;
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function ellipse(ctx, x, y, rx, ry, color, stroke, width = 1, rotation = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, 0, tau);
    if (color) { ctx.fillStyle = color; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function path(ctx, d, fill, stroke, width = 1) {
    const form = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(form); }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = stroke;
      ctx.stroke(form);
    }
  }

  function radial(ctx, x, y, size, stops) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    return gradient;
  }

  function cross(ctx, x, y, size, color) {
    path(ctx, `M${x - size} ${y} Q${x} ${y - 0.5} ${x} ${y - size}
      Q${x + 0.5} ${y} ${x + size} ${y} Q${x} ${y + 0.5} ${x} ${y + size}
      Q${x - 0.5} ${y} ${x - size} ${y} Z`, color);
  }

  function texture(ctx, tier, r) {
    const rng = seeded(501 + tier * 879);
    ctx.save();
    ctx.scale(r, r);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, tau);
    ctx.clip();
    const [highlight, mid, shadow] = palette[tier];
    ellipse(ctx, 0, 0, 1, 1, radial(ctx, -0.35, -0.39, 1.64, [[0, highlight], [0.57, mid], [1, shadow]]));

    if ([0, 1, 2, 3].includes(tier)) {
      for (let i = 0; i < 13; i++) {
        const x = rng() * 1.8 - 0.9;
        const y = rng() * 1.8 - 0.9;
        const size = 0.05 + rng() * (tier === 1 ? 0.19 : 0.14);
        ellipse(ctx, x, y, size * 1.18, size, shadow + (tier === 0 ? "70" : "43"), highlight + "52", 0.018, (rng() - 0.5) * 2);
        ellipse(ctx, x + size * 0.14, y - size * 0.19, size * 0.73, size * 0.52, shadow + "42");
      }
      if (tier === 0 || tier === 3) {
        path(ctx, "M-1 -0.2 L-0.51 -0.01 L-0.33 0.23 L0.18 0.23 L0.47 0.49 L0.94 0.43",
          null, highlight + "84", 0.048);
        path(ctx, "M-0.92 0.25 L-0.46 0.32 L-0.25 0.61 L0.64 0.67", null, shadow + "80", 0.027);
      }
    } else if (tier === 4) {
      path(ctx, "M-0.95 -0.49 L-0.73 -0.66 L-0.3 -0.68 L-0.19 -0.53 L-0.35 -0.38 L-0.29 -0.27 L-0.51 -0.14 L-0.43 0.07 L-0.59 0.13 L-0.74 -0.13 L-1 -0.2 Z", "#7be2ae", "#98f0be", 0.025);
      path(ctx, "M-0.49 0.13 L-0.19 0.22 L-0.03 0.38 L-0.11 0.59 L-0.35 0.9 L-0.42 0.66 L-0.5 0.48 Z", "#55c9a4", "#8de3b4", 0.021);
      path(ctx, "M0.09 -0.49 L0.39 -0.62 L0.76 -0.56 L1 -0.28 L0.58 0.01 L0.39 -0.15 L0.26 0.17 L0.15 -0.05 L-0.05 -0.15 Z M0.54 0.39 L0.77 0.3 L0.92 0.46 L0.84 0.58 L0.55 0.57 Z", "#86d8aa");
      path(ctx, "M-1 -0.05 Q-0.25 -0.58 1 -0.4 M-1 0.42 Q-0.1 0.5 0.52 0.1 M-0.2 0.85 Q0.26 0.74 0.88 0.77", null, "#f1ffff85", 0.047);
    } else if (tier <= 7) {
      ctx.rotate(tier === 5 ? -0.29 : 0.13);
      for (let i = 0; i < 9; i++) {
        const y = i * 0.235 - 1;
        const striation = `M-1.04 ${y} Q-0.11 ${y + 0.21} 1.05 ${y - 0.07}`;
        path(ctx, striation, null, i % 2 ? highlight + "7d" : shadow + "77", 0.04 + rng() * 0.12);
      }
      if (tier === 6) {
        ellipse(ctx, 0.29, 0.29, 0.23, 0.118, "#b95e69", "#f2a688", 0.034, 0.1);
        ellipse(ctx, 0.3, 0.285, 0.117, 0.045, "#df8278");
      }
    } else if (tier === 8 || tier === 9) {
      for (let i = 0; i < 9; i++) {
        const y = i * 0.24 - 1;
        path(ctx, `M-1.1 ${y} C-0.42 ${y + 0.54} 0.04 ${y - 0.44} 1.12 ${y + 0.14}`,
          null, i % 2 ? "#ffffff71" : mid + "a0", 0.043 + rng() * 0.095);
      }
      for (let i = 0; i < 11; i++) ellipse(ctx, rng() * 1.8 - 0.9, rng() * 1.8 - 0.9, 0.028, 0.028, highlight + "aa");
    }
    const glaze = radial(ctx, -0.41, -0.45, 1.45, [[0, "#ffffff1f"], [0.66, "#ffffff00"], [1, "#0b133f7d"]]);
    ellipse(ctx, 0, 0, 1, 1, glaze, highlight + "a6", 0.052);
    ctx.restore();
  }

  function paintPlanet(ctx, tier, r) {
    const [highlight, mid, shadow] = palette[tier];
    if (tier === 7 || tier === 10) {
      ellipse(ctx, 0, 0, r * 0.97, r * 0.46, shadow + "a0", mid + "ba", r * 0.025, -0.26);
      if (tier === 7) texture(ctx, tier, r * 0.976);
      else {
        ellipse(ctx, 0, 0, r * 0.78, r * 0.78,
          radial(ctx, -r * 0.25, -r * 0.2, r, [[0.1, "#050515"], [0.71, "#11102d"], [1, "#b073dd"]]),
          "#b48bf0", r * 0.027);
        ellipse(ctx, 0, 0, r * 0.43, r * 0.43, "#030511", "#6c427e", r * 0.033);
      }
      ctx.save();
      ctx.rotate(-0.26);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (0.81 + i * 0.046), r * (0.25 + i * 0.056), 0, 0, Math.PI);
        ctx.lineWidth = r * (i % 2 ? 0.034 : 0.018);
        ctx.strokeStyle = i % 2 ? highlight : mid;
        ctx.stroke();
      }
      ctx.restore();
      ellipse(ctx, 0, 0, r * 0.989, r * 0.989, null, highlight + "45", r * 0.016);
    } else {
      texture(ctx, tier, r);
    }
  }

  function sprite(tier) {
    if (sprites[tier]) return sprites[tier];
    const r = P.TIERS[tier].radius;
    const size = Math.ceil((r * 2 + 6) * 2.5);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(size / (r * 2 + 6), 0, 0, size / (r * 2 + 6), size / 2, size / 2);
    paintPlanet(ctx, tier, r);
    sprites[tier] = canvas;
    return canvas;
  }

  function planet(ctx, tier, x, y, radius = P.TIERS[tier].radius, rotation = 0) {
    const size = radius * (2 + 6 / P.TIERS[tier].radius);
    const image = sprite(tier);
    if (!rotation) {
      ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function space(density = 2) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(P.W * density);
    canvas.height = Math.ceil(P.H * density);
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.setTransform(canvas.width / P.W, 0, 0, canvas.height / P.H, 0, 0);
    const gradient = ctx.createLinearGradient(0, 0, P.W, P.H);
    gradient.addColorStop(0, "#0a1027");
    gradient.addColorStop(0.48, "#151c40");
    gradient.addColorStop(1, "#0b1025");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, P.W, P.H);
    ctx.fillStyle = radial(ctx, 80, 225, 295, [[0, "#724eac70"], [1, "#724eac00"]]);
    ctx.fillRect(0, 0, P.W, P.H);
    ctx.fillStyle = radial(ctx, 330, 465, 260, [[0, "#288db952"], [1, "#288db900"]]);
    ctx.fillRect(0, 0, P.W, P.H);
    const rand = seeded(46802);
    for (let i = 0; i < 155; i++) {
      const x = rand() * P.W;
      const y = rand() * P.H;
      const r = 0.35 + rand() * 0.85;
      ctx.globalAlpha = 0.1 + rand() * 0.63;
      if (i % 21 === 0) cross(ctx, x, y, 3.2 + r, i % 2 ? lilac : mint);
      else ellipse(ctx, x, y, r, r, i % 5 ? "#caddff" : "#f7bbd8");
    }
    ctx.globalAlpha = 1;
    return canvas;
  }

  function bay(density) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(312 * density);
    canvas.height = Math.ceil(360 * density);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(canvas.width / 312, 0, 0, canvas.height / 360, 0, 0);
    ctx.translate(-39, -310);
    ellipse(ctx, 195, 482, 140, 147, null, "#728dca15");
    ellipse(ctx, 195, 482, 104, 111, null, "#728dca20");
    ellipse(ctx, 195, 482, 67, 73, null, "#728dca25");
    path(ctx, "M195 314 V643 M45 481 H345", null, "#728dca1a");
    for (let i = 0; i < 11; i++) path(ctx, `M${46 + i * 30} 661 v7`, null, "#7796cc75");
    return canvas;
  }

  root.StarArt = { ink, quiet, mint, lilac, amber, panel, mono, box, text, ellipse, path, radial, cross, planet, space, bay };
})(globalThis);
