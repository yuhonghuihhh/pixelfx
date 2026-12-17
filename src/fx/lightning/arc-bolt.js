// Combat-directed bolt: continuous jagged arc from hand to a live target (toX, toY).
import { fit, clamp, rng, WHITE } from "../../core/index.js";
import { VOLT, stroke } from "./_lib.js";

export const meta = {
  name: "Arc bolt",
  desc: "A combat bolt from the hand straight to a target.",
  tags: ["lightning", "electric", "combat", "directional", "one-shot"],
  size: [360, 140],
  origin: [24, 110],
  duration: 0.38,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    palette: VOLT,
    handX: 12,
    handY: -28,
    toX: 140,
    toY: -24,
    seed: 3,
  },
};

/** Continuous polyline hand → target with side jitter (always connected). */
function makeBolt(r, x0, y0, x1, y1, segs = 10) {
  const pts = [[x0, y0]];
  const dx = x1 - x0, dy = y1 - y0;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  for (let i = 1; i < segs; i++) {
    const u = i / segs;
    // taper jaggedness toward ends so it stays rooted on hand and foe
    const amp = 7 * Math.sin(Math.PI * u);
    const j = r.range(-1, 1) * amp;
    pts.push([x0 + dx * u + nx * j, y0 + dy * u + ny * j]);
  }
  pts.push([x1, y1]);
  return { paths: [{ pts, w: 1 }] };
}

export function create(o) {
  const C = fit(o.palette, 8);
  let t = 0;
  return {
    update(dt) {
      t += dt;
    },
    draw(p) {
      const hx = o.handX ?? 12, hy = o.handY ?? -28;
      const tx = Math.min(300, Math.max(28, o.toX ?? 140));
      const ty = o.toY ?? -24;
      const f = Math.floor(t * 30 + 1e-4);
      const fade = t < 0.26 ? 1 : clamp(1 - (t - 0.26) / 0.12);
      if (fade < 0.02) return;

      // flicker by reseeding, but endpoints always hand → foe (no gaps)
      const r = rng(o.seed, 19, f >> 1);
      const bolt = makeBolt(r, hx, hy, tx, ty, 10);
      const k = (f % 2 ? 0.88 : 1) * fade;
      stroke(p, bolt, k, C, 0.9, { light: 0.5 * fade });

      const hk = Math.min(1, fade * 1.2);
      p.circle(hx, hy, 2 * hk, C[5]);
      p.circle(hx, hy, 1 * hk, WHITE);
      p.glow(hx, hy, 12, C[4], 0.4 * hk);

      // soft tip on the foe — no separate zap-hit burst
      const tip = fade * 0.9;
      p.circle(tx, ty, 2.2 * tip, C[5]);
      p.circle(tx, ty, 1.1 * tip, WHITE);
      p.glow(tx, ty, 12, C[4], 0.45 * tip);
    },
  };
}
