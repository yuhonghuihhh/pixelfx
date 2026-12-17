// Skill picker: pixel icons + live createAct preview for the loadout screen.

import {
  createFrame, clearFrame, createAct, composite, backdrop,
} from "../src/core/index.js";

const ICON_W = 72, ICON_H = 44;
const PREV_W = 280, PREV_H = 168;

/** Place origin so actor casts stay left; pure VFX can sit centered / left for directional waves. */
function placeX(mod, W) {
  if (mod?.meta?.actor) return Math.floor(W * 0.28);
  const size = mod?.meta?.size?.[0] ?? W;
  const ox = mod?.meta?.origin?.[0] ?? size / 2;
  if (ox < size * 0.35) return Math.floor(W * 0.16);
  return Math.floor(W * 0.48);
}

/** @param {import('../src/core/index.js')} */
export function renderSkillIcon(mod, seekT = 0.45, seed = 3) {
  const canvas = document.createElement("canvas");
  canvas.width = ICON_W;
  canvas.height = ICON_H;
  const ctx = canvas.getContext("2d");
  const frame = createFrame(ICON_W, ICON_H);
  const img = ctx.createImageData(ICON_W, ICON_H);
  const feetY = ICON_H - 6;
  const x = placeX(mod, ICON_W);
  const act = createAct(mod, { x, y: feetY, seed, simHz: 30 });
  // scrub in small steps so hit-stops / chain FX still advance
  const dur = mod.meta?.duration ?? 1;
  const t = Math.max(0, Math.min(seekT, dur * (mod.meta?.loop ? 0.5 : 0.85)));
  const step = 1 / 30;
  for (let a = 0; a < t; a += step) act.update(Math.min(step, t - a));
  const f = clearFrame(frame);
  const bg = backdrop("ground", ICON_W, ICON_H, feetY);
  act.draw(f);
  composite(f, img.data, bg);
  ctx.putImageData(img, 0, 0);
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
    this.inst = createAct(mod, { x: this.x, y: this.y, seed, simHz: 30 });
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
    this.inst.draw(f);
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
