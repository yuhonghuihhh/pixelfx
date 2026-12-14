// Ground fire puddle (meteor residual blaze style): coals + short tongues + sparks, no wood logs.
// Tongues / puffs / embers adapted from Sprite Fusion fire VFX, MIT License, Copyright (c) 2026 Hugo Duprez.
import { Rng, fit, mix, hex, rand, WHITE } from "../../core/index.js";
import { noiseFor, hotFirst, flameTongue, firePuff, lick, smokePuff, ember, spark, drift, sparkAt, floorLight, looped, LAYERS, BACK_LAYERS } from "./_lib.js";

export const meta = {
  name: "Ground fire",
  desc: "A patch of fire burning on the floor: glowing coals, short licking tongues, rising sparks and embers — no woodpile, just the blaze left after a meteor or trail.",
  tags: ["fire", "ground", "burn", "scorch", "trail", "ambient", "loop"],
  size: [96, 80],
  origin: [48, 68],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "ground",
  options: {
    palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"],
    height: 14,
    seed: 4,
  },
};

const D = meta.duration, NL = noiseFor(D), SMOKE1 = hex("#5b5566"), ASH = [hex("#2a2530"), hex("#4a4350"), hex("#6b6270")];
const BIG = [[1, 1, 6], [0.8, 0.9, 5], [0.62, 0.78, 4], [0.44, 0.6, 3], [0.26, 0.4, 1], [0.12, 0.22, 0]];

// short tongues off a scorched patch: [x, baseY, height share, half-width, back?]
const TONGUES = [
  [-7, -2, 0.5, 1.7, 1],
  [7, -2, 0.55, 1.7, 1],
  [-4, -3, 0.78, 2.1, 0],
  [4, -3, 0.82, 2.1, 0],
  [0, -3.5, 1, 2.8, 0],
  [-11, -1, 0.32, 1.3, 0],
  [11, -1, 0.34, 1.3, 0],
  [-2, -2.5, 0.45, 1.5, 0],
  [2.5, -2.5, 0.48, 1.5, 0],
];

function coals(p, H, t, S, rx = 14) {
  p.shade(-rx - 1, -2, rx + 1, 3, (x, y, out) => {
    const dx = x / rx, dy = (y + 0.2) / 2.6, d = dx * dx + dy * dy;
    if (d > 1) return;
    const h = rand(Math.floor(x / 2), Math.floor(y), S + 20);
    if (d > 0.58 && h < 0.55) return ASH[h < 0.18 ? 2 : h < 0.35 ? 1 : 0];
    if (h > 0.38) {
      const g = (0.5 + 0.5 * Math.sin((t / D) * Math.PI * 5 + h * 40)) * (1.2 - d);
      out.k = 0.45 * g;
      return g > 0.72 ? H[2] : g > 0.5 ? H[3] : g > 0.28 ? H[4] : H[5];
    }
    return h > 0.2 ? H[6] : H[7];
  });
}

export function draw(p, t, o) {
  const F = fit(o.palette, 9), H = hotFirst(F), S = o.seed, R = new Rng(S), HC = o.height;
  const N = (rate, seed = 0, off = 0) => NL(t, rate, seed, off);
  const fla = (tt) => 0.74 + 0.16 * NL(tt, 7.3, S + 1) + 0.1 * NL(tt, 19, S + 2), fl = fla(t);
  const GLOW = mix(mix(H[3], H[4], 0.5), WHITE, 0.25), SMOKE = mix(SMOKE1, H[6], 0.25);
  const SPARKS = [H[1], H[2], H[4], H[5]], EMB = [H[1], H[2], H[4], H[6]];

  const T = TONGUES.map(([dx, y, h, w, back], i) => ({
    dx: dx + R.range(-0.35, 0.35), y, h: 2 + HC * h * R.range(0.9, 1.1), w: w * R.range(0.9, 1.1), back, env: h, n: (S * 7 + i) * 13,
  }));
  const lean = (tt) => NL(tt, 0.67, S + 90) * 0.14;
  const height = (i, tt) => {
    const { h, n } = T[i], leap = Math.max(0, NL(tt, 2.8, n + 70) - 0.55) * 1.2;
    return (h + 0.22 * h * NL(tt, 3.3, n) + h * leap) * (0.9 + 0.1 * fla(tt));
  };
  const sweep = (i, tt, h) => NL(tt, 2.2, T[i].n + 40) * (1 + h * 0.08) + lean(tt) * h * 0.85;
  const tip = (i, tt) => {
    const h = height(i, tt);
    return [T[i].dx + sweep(i, tt, h) * 0.85, T[i].y - h * 0.88 + 2, h];
  };
  const tongueAt = (i) => {
    const { dx, y, w, n, back } = T[i], h = height(i, t);
    flameTongue(p, dx, y, h, w, sweep(i, t, h), N, n, H, back ? BACK_LAYERS : w > 2 ? BIG : LAYERS, 0.45, 1.05 + h * 0.04);
  };

  // thin smoke
  looped(t, D, 28, S + 300, (r) => ({ x: r.range(-4, 4), y: -HC * 0.7 - r.range(0, 5), vx: r.range(-2, 2), vy: -r.range(8, 14), life: r.range(1.4, 2.2), s: r.range(1.6, 2.8) }), (q, age) => {
    const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 3, -16, 1.5, 1);
    smokePuff(p, x + NL(t - age, 0.8, S + 60) * (1.5 + 2 * age), y, 1 - age / q.life, q.s, SMOKE);
  });

  // warm pool + coal bed (no logs — just the scorched blaze)
  floorLight(p, 0, 1, 22 + 8 * fl, 6, GLOW, 0.42 + 0.22 * fl);
  coals(p, H, t, S, 13);

  for (let i = 0; i < T.length; i++) if (T[i].back) tongueAt(i);
  // low fire puffs over the coals
  looped(t, D, 90, S + 210, (r) => ({ x: r.range(-10, 10), y: -r.range(1, 6), vx: r.range(-5, 5), vy: -r.range(18, 38), life: r.range(0.14, 0.3), s: r.range(0.9, 1.8), f: r.next() }), (q, age) => {
    const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 0, -90, 5, 3);
    firePuff(p, x, y, 1 - age / q.life, q.s, q.f, H);
  });
  for (let i = 0; i < T.length; i++) if (!T[i].back) tongueAt(i);

  looped(t, D, T.length * 10, S + 220, (r, j) => ({ i: j % T.length, vx: r.range(-3, 3), vy: -r.range(10, 18), s: r.range(0.8, 1.4), life: 0.22 }), (q, age) => {
    const [tx, ty] = tip(q.i, t - age);
    lick(p, tx + q.vx * age, ty - 1 + q.vy * age, 1 - age / q.life, q.s, H);
  });

  // pops / sparks
  looped(t, D, 5, S + 400, (r) => ({ x: r.range(-7, 7), y: -r.range(2, 6), n: r.int(2, 4), seed: r.int(0, 1e6), life: 0.55 }), (q, age) => {
    if (age < 0.07) {
      p.px(q.x, q.y, WHITE);
      p.glow(q.x, q.y, 10, H[1], 0.65 * (1 - age / 0.07));
    }
    const r = new Rng(q.seed);
    for (let j = 0; j < q.n; j++) {
      const a = -Math.PI / 2 + r.range(-0.9, 0.9), sp = r.range(90, 180), life = r.range(0.2, 0.5);
      if (age >= life) continue;
      const [x, y, vx, vy] = sparkAt(q.x, q.y, Math.cos(a) * sp, Math.sin(a) * sp, age, 0);
      spark(p, x, y, vx, vy, 1 - age / life, SPARKS);
    }
  });
  looped(t, D, 22, S + 500, (r) => ({ x: r.range(-5, 5), y: -r.range(4, 12), vx: r.range(-12, 12), vy: -r.range(20, 50), life: r.range(0.8, 1.8), s: r.range(1, 1.5), a: r.range(0, 6.3) }), (q, age) => {
    const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 0, -28, 1.5, 1.5);
    ember(p, x + 5 * Math.sin(age * 2.2 + q.a), y, 1 - age / q.life, q.s, EMB, age * 36 + q.a);
  });

  const br = 0.9 + 0.1 * N(0.67, S + 3);
  const lx = lean(t) * 8;
  p.glow(lx, -HC * 0.4, 34 + 10 * fl, GLOW, 0.5 * br);
  p.glow(lx * 0.5, -HC * 0.7, 18, GLOW, 0.28 * fl);
  p.glow(0, -2, 12, H[1], 0.4 * fl);
  floorLight(p, 0, 0.5, 28, 7, GLOW, 0.28 * fl);
}
