// Skill picker: pixel icons + live createAct preview for the loadout screen.

import {
  createFrame, clearFrame, createAct, createFx, composite, backdrop,
} from "../src/core/index.js";

const ICON_W = 112, ICON_H = 68;
const PREV_W = 280, PREV_H = 168;

/** Place origin so actor casts stay left; pure VFX can sit centered / left for directional waves. */
function placeX(mod, W) {
  if (mod?.meta?.actor) return Math.floor(W * 0.28);
  const size = mod?.meta?.size?.[0] ?? W;
  const ox = mod?.meta?.origin?.[0] ?? size / 2;
  if (ox < size * 0.35) return Math.floor(W * 0.16);
  return Math.floor(W * 0.48);
}

/** Shrink oversized FX so a thumbnail still reads the silhouette. */
function iconFxOpts(mod, seed) {
  const def = mod?.meta?.options ?? {};
  const o = { seed, simHz: 30 };
  if (def.height != null) o.height = Math.min(Number(def.height) || 80, 72);
  if (def.reach != null) o.reach = Math.min(Number(def.reach) || 80, 52);
  if (def.radius != null) o.radius = Math.max(Number(def.radius) || 5, 7);
  if (def.spread != null) o.spread = Math.min(Number(def.spread) || 0.24, 0.28);
  return o;
}

/**
 * FX-only thumbnail: no stand-in actor, native render then crisp cover-crop into the icon.
 * @param {string} [accent] optional hex for a light rim
 */
export function renderSkillIcon(mod, seekT = 0.45, seed = 3, accent = null) {
  const canvas = document.createElement("canvas");
  canvas.width = ICON_W;
  canvas.height = ICON_H;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const [sw0, sh0] = mod?.meta?.size ?? [128, 96];
  const [ox0, oy0] = mod?.meta?.origin ?? [sw0 / 2, sh0 * 0.85];

  // work buffer: enough pixels to catch the FX, not the full gallery canvas
  const srcW = Math.min(Math.max(Math.ceil(sw0 * 0.72), 100), 168);
  const srcH = Math.min(Math.max(Math.ceil(sh0 * 0.62), 64), 108);

  let x;
  let y;
  if (ox0 < sw0 * 0.35) {
    // directional jets (breath, fireball) — anchor left so the cone reads
    x = Math.floor(srcW * 0.14);
    y = Math.floor(srcH * 0.62);
  } else if (sh0 > sw0 * 1.15) {
    // tall pillars / tornado / meteor — origin near bottom center
    x = Math.floor(srcW * 0.5);
    y = Math.floor(srcH * 0.9);
  } else {
    x = Math.floor(srcW * 0.5);
    y = Math.floor(srcH * Math.min(0.88, Math.max(0.55, oy0 / sh0)));
  }

  const frame = createFrame(srcW, srcH);
  const work = document.createElement("canvas");
  work.width = srcW;
  work.height = srcH;
  const wctx = work.getContext("2d");
  const img = wctx.createImageData(srcW, srcH);
  const bg = backdrop("ground", srcW, srcH, y);

  const fx = createFx(mod, { x, y, ...iconFxOpts(mod, seed) });
  const dur = mod.meta?.duration ?? 1;
  const t = Math.max(0, Math.min(seekT, dur * (mod.meta?.loop ? 0.55 : 0.88)));
  const step = 1 / 30;
  for (let a = 0; a < t; a += step) fx.update(Math.min(step, t - a));

  const f = clearFrame(frame);
  fx.draw(f, "back");
  fx.draw(f, "front");
  composite(f, img.data, bg, 1.2);
  wctx.putImageData(img, 0, 0);

  // cover-crop into the icon (slight zoom so FX fills the tile)
  const cover = Math.max(ICON_W / srcW, ICON_H / srcH) * 1.08;
  const dw = Math.round(srcW * cover);
  const dh = Math.round(srcH * cover);
  const dx = Math.floor((ICON_W - dw) / 2);
  const dy = Math.floor((ICON_H - dh) / 2 - ICON_H * 0.04);

  ctx.fillStyle = "#0a0910";
  ctx.fillRect(0, 0, ICON_W, ICON_H);
  ctx.drawImage(work, dx, dy, dw, dh);

  if (accent) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, ICON_W, 2);
    ctx.fillRect(0, ICON_H - 2, ICON_W, 2);
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = accent;
    ctx.strokeRect(0.5, 0.5, ICON_W - 1, ICON_H - 1);
    ctx.globalAlpha = 1;
  }

  return canvas;
}

export class SkillPreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.W = PREV_W;
    this.H = PREV_H;
    canvas.width = this.W;
    canvas.height = this.H;
    this.frame = createFrame(this.W, this.H);
    this.img = this.ctx.createImageData(this.W, this.H);
    this.inst = null;
    this.mod = null;
    this.acc = 0;
    this.wait = 0;
    this.y = this.H - 18;
    this.x = Math.floor(this.W * 0.28);
    this.bg = backdrop("ground", this.W, this.H, this.y);
  }

  show(mod, seed = 7) {
    this.mod = mod;
    this.seed = seed;
    this.x = placeX(mod, this.W);
    // move modules keep the actor; pure VFX preview the effect alone
    this.useAct = !!mod?.act;
    this.inst = this.useAct
      ? createAct(mod, { x: this.x, y: this.y, seed, simHz: 30 })
      : createFx(mod, { x: this.x, y: this.y, seed, simHz: 30 });
    this.acc = 0;
    this.wait = 0;
    this.render();
  }

  clear() {
    this.mod = null;
    this.inst = null;
    this.ctx.fillStyle = "#0a0910";
    this.ctx.fillRect(0, 0, this.W, this.H);
  }

  tick(dt) {
    if (!this.inst || !this.mod) return;
    // preview at 20 fps is enough; cuts putImageData + heavy gallery draws
    const step = 1 / 20;
    this.acc = Math.min(this.acc + dt, 0.15);
    let moved = false;
    while (this.acc >= step) {
      this.acc -= step;
      if (this.inst.done()) {
        this.wait += step;
        // longer gap before recreate — avoids GC spikes on short/loop FX
        if (this.wait > 0.85) this.show(this.mod, this.seed ?? 7);
      } else {
        this.inst.update(step);
      }
      moved = true;
    }
    if (moved) this.render();
  }

  render() {
    if (!this.inst) return;
    const f = clearFrame(this.frame);
    if (this.useAct) {
      this.inst.draw(f);
    } else {
      this.inst.draw(f, "back");
      this.inst.draw(f, "front");
    }
    composite(f, this.img.data, this.bg);
    const [sx, sy] = this.inst.shake ?? [0, 0];
    if (sx || sy) this.ctx.clearRect(0, 0, this.W, this.H);
    this.ctx.putImageData(this.img, sx, sy);
  }
}

export function cloneIcon(source) {
  const c = document.createElement("canvas");
  c.width = source.width;
  c.height = source.height;
  c.getContext("2d").drawImage(source, 0, 0);
  return c;
}
