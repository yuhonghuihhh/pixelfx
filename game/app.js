// 像素爆破手 — 俯视地图自由移动割草：WASD、开局选元素、元素吐息普攻 + 元素技能进化。

import {
  createFrame, clearFrame, createFx, composite, painterFor,
  posed, poseAt, READY, FONTS, textWidth, fit, ease, rng,
} from "../src/core/index.js";
import { VOLT, stroke, bowed } from "../src/fx/lightning/_lib.js";

import * as fireTornado from "../src/fx/fire/fire-tornado.js";
import * as fireRing from "../src/fx/fire/fire-ring.js";
import * as groundFire from "../src/fx/fire/ground-fire.js";
import * as flamePillar from "../src/fx/fire/flame-pillar.js";
import * as meteor from "../src/fx/fire/meteor.js";
import * as fireBreath from "../src/fx/fire/fire-breath.js";
import * as waterJet from "../src/fx/water/water-jet.js";
import * as waterSplash from "../src/fx/water/splash.js";
import * as whirlpool from "../src/fx/water/whirlpool.js";
import * as waveCrash from "../src/fx/water/wave-crash.js";
import * as smallBoom from "../src/fx/explosions/small-explosion.js";
import * as lightningStrike from "../src/fx/lightning/lightning-strike.js";
import * as zapHit from "../src/fx/lightning/zap-hit.js";
import * as chainLightning from "../src/fx/lightning/chain-lightning.js";
import * as stormCloud from "../src/fx/lightning/storm-cloud.js";
import * as teslaCoil from "../src/fx/lightning/tesla-coil.js";
import * as ballLightning from "../src/fx/lightning/ball-lightning.js";
import * as thunderclap from "../src/fx/lightning/thunderclap.js";
import * as arcaneBeam from "../src/fx/arcane/arcane-beam.js";
import * as hitSpark from "../src/fx/impacts/hit-spark.js";
import * as collectBurst from "../src/fx/pickups/collect-burst.js";
import * as bulletTracer from "../src/fx/projectiles/bullet-tracer.js";

// —— Gallery actor poses: walk from haste; elemental breath (no gun) ——
const POSE_IDLE = { ...READY, crouch: 2, lean: 0, fx: -2, fy: -16, bx: 5, by: -16, ffx: -2, fbx: 3 };
const POSE_AIM = { ...READY, weapon: "pistol", crouch: 3, lean: 2, fx: 18, fy: -28, sa: 0, bx: 12, by: -25, ffx: 11, fbx: -9 };
const POSE_RECOIL = { ...POSE_AIM, lean: 0, fx: 16, fy: -33, sa: -0.45, by: -28 };
const POSE_CAST = { ...READY, crouch: 5, lean: 3, fx: 14, fy: -30, bx: -4, by: -28, ffx: 10, fbx: -8 };
const POSE_CALL_UP = { ...READY, crouch: 1, lean: -2, fx: 2, fy: -44, bx: 8, by: -19, ffx: 7, fbx: -5 };
const POSE_CALL_DOWN = { ...READY, crouch: 5, lean: 5, fx: 18, fy: -27, bx: -7, by: -24, ffx: 12, fbx: -10, toeB: true };
// 奥术光束施法姿势（双手前伸）
const POSE_BOOM = { ...READY, crouch: 4, lean: 4, fx: 18, fy: -24, bx: 13, by: -20, ffx: 11, fbx: -9, toeB: true };
// 元素吐息：空手、前倾、双手拢在胸前/嘴边喷吐（绝不拿枪）
const POSE_BREATH = {
  ...READY,
  crouch: 5,
  lean: 7,
  fx: 7, fy: -31,
  bx: 1, by: -29,
  ffx: 9, fbx: -5,
  toeB: true,
  turn: 0.15,
};

// walk cycle (adapted from haste run keys)
const WALK_A = { turn: 0.3, lean: 3, crouch: 3, ffx: 11, ffy: -5, fbx: -9, fby: -7, toeB: true, fx: -5, fy: -18, bx: 11, by: -25 };
const WALK_B = { turn: 0.3, lean: 3, crouch: 1, ffx: 3, ffy: -7, fbx: 0, fby: -5, fx: 2, fy: -17, bx: 5, by: -18 };
const WALK_C = { turn: 0.3, lean: 3, crouch: 3, ffx: -9, ffy: -7, toeF: true, fbx: 11, fby: -5, fx: 12, fy: -25, bx: -3, by: -18 };
const WALK_D = { turn: 0.3, lean: 3, crouch: 1, ffx: 0, ffy: -5, fbx: 3, fby: -7, fx: 4, fy: -18, bx: 3, by: -17 };
const TRACK_WALK = [
  [0, WALK_A], [0.1, WALK_B, "snap"], [0.2, WALK_C, "snap"], [0.3, WALK_D, "snap"], [0.4, WALK_A, "snap"],
];
const WALK_PERIOD = 0.4;

const TRACK_SHOT = [[0, POSE_AIM], [0.001, POSE_RECOIL, "snap"], [0.1, POSE_AIM], [0.18, POSE_AIM]];
const TRACK_FIRE = [[0, POSE_CALL_UP], [0.18, { ...POSE_CALL_UP, crouch: -1 }], [0.22, POSE_CALL_DOWN, "snap"], [0.5, POSE_CALL_DOWN], [0.7, POSE_IDLE]];
const TRACK_ICE = [[0, POSE_CAST], [0.28, POSE_CAST], [0.5, POSE_IDLE]];
const TRACK_VOLT = [[0, POSE_CALL_UP], [0.22, { ...POSE_CALL_UP, crouch: -1 }], [0.26, POSE_CALL_DOWN, "snap"], [0.55, POSE_CALL_DOWN], [0.75, POSE_IDLE]];
const TRACK_BOOM = [[0, POSE_BOOM, "snap"], [0.24, POSE_BOOM], [0.45, POSE_IDLE]];
const TRACKS = { shot: TRACK_SHOT, fire: TRACK_FIRE, ice: TRACK_ICE, volt: TRACK_VOLT, boom: TRACK_BOOM };

/** Active attack clip on the hero (or lab dummy). */
function makeAnim() {
  return { track: null, kind: null, t: 0, end: 0 };
}
function playAnim(anim, kind) {
  const track = TRACKS[kind];
  if (!track) return;
  anim.track = track;
  anim.kind = kind;
  anim.t = 0;
  anim.end = track[track.length - 1][0];
}
function tickAnim(anim, dt) {
  if (!anim.track) return;
  anim.t += dt;
  if (anim.t >= anim.end) {
    anim.track = null;
    anim.kind = null;
  }
}
function walkPoseAt(walkT) {
  const t = ((walkT % WALK_PERIOD) + WALK_PERIOD) % WALK_PERIOD;
  return poseAt(TRACK_WALK, t);
}
function wrapPi(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
/** Local pistol angle `sa` so the barrel matches world aim after optional left-flip. */
function aimSa(worldAng, flip) {
  // posed barrel dir is (cos(sa), sin(sa)) in screen space; flip mirrors x → ( -cos(sa), sin(sa) )
  let sa = flip ? Math.PI - worldAng : worldAng;
  sa = wrapPi(sa);
  // allow nearly vertical aim (±~90°)
  return Math.max(-1.55, Math.min(1.55, sa));
}
/**
 * Keep legs/body from `pose`, point the pistol (and near hand) at `worldAng`.
 * Recoil kicks the muzzle toward screen-up in local sa (negative).
 */
function aimGun(pose, worldAng, recoil = false) {
  const flip = facingFlip(worldAng);
  let sa = aimSa(worldAng, flip);
  if (recoil) sa = Math.max(-1.6, Math.min(1.6, sa - 0.38));
  const reach = recoil ? 14 : 17;
  const fx = 2 + Math.cos(sa) * reach;
  // hand follows barrel; clamp so the fist stays above the feet
  const fy = Math.min(-6, -18 + Math.sin(sa) * reach);
  return {
    ...pose,
    weapon: "pistol",
    sa,
    fx,
    fy,
    bx: pose.bx ?? 10,
    by: pose.by ?? -20,
    lean: recoil ? 0 : (Math.abs(sa) > 0.9 ? 4 : (pose.lean ?? 2)),
    crouch: pose.crouch ?? 3,
  };
}
/**
 * Elemental breath stance: no weapon, lean into the stream, hands cup near the mouth.
 */
function aimBreath(pose, worldAng, roaring = false) {
  const flip = facingFlip(worldAng);
  const sa = aimSa(worldAng, flip);
  const push = roaring ? 1 : 0.72;
  const fx = 3 + Math.cos(sa) * (8 * push);
  const fy = Math.min(-14, -30 + Math.sin(sa) * 6);
  const bx = -1 + Math.cos(sa) * (5 * push);
  const by = Math.min(-12, -28 + Math.sin(sa) * 4);
  return {
    ...pose,
    weapon: null,
    offWeapon: null,
    sa: 0,
    fx,
    fy,
    bx,
    by,
    lean: roaring ? 8 : 6,
    crouch: (pose.crouch ?? 4) + (roaring ? 1 : 0),
    turn: pose.turn ?? 0.12,
  };
}
function poseOf(anim, { idleT = 0, moving = false, walkT = 0, aimAng = -Math.PI / 2 } = {}) {
  // skills fully override locomotion (龙卷/落雷等施法动作)
  if (anim.track && anim.kind && anim.kind !== "shot" && anim.kind !== "breath") {
    return poseAt(anim.track, anim.t);
  }
  // 选了元素后：全程空手吐息姿态，绝不拔枪
  if (state.element) {
    const roaring = !!basicBeam;
    const base = moving
      ? { ...walkPoseAt(walkT), weapon: null, offWeapon: null }
      : { ...POSE_BREATH, crouch: 4.5 + Math.sin(idleT * 3.2) * 0.55 };
    return aimBreath(base, aimAng, roaring);
  }
  const recoil = !!(anim.track && anim.kind === "shot" && anim.t < 0.07);
  if (moving) return aimGun(walkPoseAt(walkT), aimAng, recoil);
  const base = { ...POSE_AIM, crouch: 2 + Math.sin(idleT * 2.6) * 0.4 };
  return aimGun(base, aimAng, recoil);
}
/** Draw the gallery actor smaller than full 24×38 rig. */
const HERO_SCALE = 0.55;
const HERO_FOOT = 2;

/** Near-hand in world space; feet at (fx, fy), flip mirrors left. */
function handOf(pose, px, py, flip) {
  const hx = (pose.fx ?? 11) * HERO_SCALE;
  const hy = (pose.fy ?? -21) * HERO_SCALE;
  return [px + (flip ? -hx : hx), py + hy];
}
/** Muzzle just past the pistol tip, along the aimed barrel. */
function muzzleOf(pose, px, py, flip) {
  const [hx, hy] = handOf(pose, px, py, flip);
  const sa = pose.sa ?? 0;
  const len = 7 * HERO_SCALE;
  const mx = flip ? -Math.cos(sa) : Math.cos(sa);
  const my = Math.sin(sa);
  return [hx + mx * len, hy + my * len];
}
function facingFlip(ang) {
  return Math.cos(ang) < 0;
}
function paintPose(f, feetX, feetY, flip, pose) {
  const r = posed(pose);
  const W = f.w, H = f.h;
  const BX = feetX | 0, BY = feetY | 0;
  const s = HERO_SCALE;
  for (let i = 0; i < r.n; i++) {
    const lx = Math.round(r.xs[i] * s);
    const ly = Math.round(r.ys[i] * s);
    const px = flip ? BX - lx - 1 : BX + lx;
    const py = BY + ly;
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    f.color[py * W + px] = r.color[i];
  }
}

import * as slime from "../src/fx/critters/slime.js";
import * as bat from "../src/fx/critters/bat.js";
import * as bird from "../src/fx/critters/bird.js";
import * as butterfly from "../src/fx/critters/butterfly.js";
import * as eyeball from "../src/fx/critters/eyeball.js";
import * as frog from "../src/fx/critters/frog.js";
import * as ghost from "../src/fx/critters/ghost.js";
import * as jellyfish from "../src/fx/critters/jellyfish.js";
import * as snake from "../src/fx/critters/snake.js";
import * as wisp from "../src/fx/critters/wisp.js";
import * as flyingSkull from "../src/fx/critters/flying-skull.js";

const VW = 800, VH = 450; // larger FOV: more world visible (not CSS upscale)
const MAP = 1600;         // world size (room for the wider camera)
const MAX_FX = 18;
const SAVE_KEY = "pixelfx-blaster-meta-v3";

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const hypot = Math.hypot;
const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const canvas = $("#game");
const ctx = canvas.getContext("2d");
canvas.width = VW;
canvas.height = VH;
const frame = createFrame(VW, VH);
const img = ctx.createImageData(VW, VH);
// offscreen buffer to render a critter, then scale-blit into the view
const MOB_SCRATCH = createFrame(140, 140);
const MOB_SCALE = 0.32;
// offscreen buffer to shrink gallery FX down to hero scale
const FX_SCRATCH = createFrame(480, 480);
const FX_OX = 200, FX_OY = 280;
// directional beams (water gun / breath) need a centered origin so up/left don't clip
const BEAM_OX = 240, BEAM_OY = 240;
// shrink gallery FX, but keep them readable on the playfield (0.3x was effectively invisible)
const FX_SCALE_BULLET = 0.72;
const FX_SCALE_TORNADO = 0.78;
const FX_SCALE_FX = 0.82;
const FX_SCALE_BURN = 0.78; // ground-fire scorches for tornado trail 火海
const FX_SCALE_BREATH = 0.92;
const FX_SCALE_WHIRL = 0.95;
const FX_SCALE_CLOUD = 0.58;
const FX_SCALE_COIL = 0.62;
const FX_SCALE_BALL = 0.78;
const MAX_BURNS = 16;

/** Elemental basic attacks (replace pistol after picking an element). */
const BASIC_ATK = {
  fire: { mod: fireBreath, label: "火焰吐息", reach: 158, halfAng: 0.52, tick: 0.1, dmg: 7, scale: FX_SCALE_BREATH, spread: 0.36, speed: 420 },
  water: { mod: waterJet, label: "水枪", reach: 175, halfAng: 0.22, tick: 0.09, dmg: 7, scale: 1.15, length: 148 },
  volt: { mod: null, label: "连锁闪电", reach: 155, halfAng: 0.4, tick: 0.22, dmg: 9, scale: FX_SCALE_BREATH, chain: true },
};

/** Critter kits from the gallery — early waves stay cute/simple, later unlock spookier ones. */
const CRITTER_POOL = [
  { id: "slime", mod: slime, minWave: 1, elite: false, r: 7 },
  { id: "frog", mod: frog, minWave: 1, elite: false, r: 7 },
  { id: "bat", mod: bat, minWave: 1, elite: false, r: 6 },
  { id: "snake", mod: snake, minWave: 2, elite: false, r: 6 },
  { id: "bird", mod: bird, minWave: 2, elite: false, r: 6 },
  { id: "butterfly", mod: butterfly, minWave: 3, elite: false, r: 6 },
  { id: "jellyfish", mod: jellyfish, minWave: 3, elite: false, r: 7 },
  { id: "ghost", mod: ghost, minWave: 4, elite: false, r: 7 },
  { id: "wisp", mod: wisp, minWave: 4, elite: false, r: 6 },
  { id: "eyeball", mod: eyeball, minWave: 5, elite: true, r: 8 },
  { id: "skull", mod: flyingSkull, minWave: 5, elite: true, r: 8 },
];

function pickCritter(wave, forceElite) {
  if (forceElite) {
    const elites = CRITTER_POOL.filter((c) => c.elite && c.minWave <= wave);
    if (elites.length) return pick(elites);
  }
  const normals = CRITTER_POOL.filter((c) => !c.elite && c.minWave <= wave);
  return pick(normals.length ? normals : CRITTER_POOL.filter((c) => !c.elite));
}

// stone arena floor (gallery-style bricks, not checkerboard)
const FLOOR = {
  mortar: 0xff16131f,
  a: 0xff2a2538,
  b: 0xff242033,
  c: 0xff2e293c,
  d: 0xff211d2e,
  edge: 0xff3d3654,
  crack: 0xff1a1724,
  moss: 0xff1c2820,
  grit: 0xff1e1a28,
};

/** World-space stone brick color — staggered rows + mild per-brick variation. */
function groundColor(wx, wy) {
  if (wx < 3 || wy < 3 || wx >= MAP - 3 || wy >= MAP - 3) return FLOOR.edge;
  const tw = 14, th = 8;
  const row = Math.floor(wy / th);
  const off = (row & 1) ? (tw >> 1) : 0;
  const lx = ((wx + off) % tw + tw) % tw;
  const ly = ((wy % th) + th) % th;
  if (lx === 0 || ly === th - 1) return FLOOR.mortar;
  const bx = Math.floor((wx + off) / tw), by = row;
  const h = ((bx * 73856093) ^ (by * 19349663)) >>> 0;
  const pick = h & 3;
  let c = pick === 0 ? FLOOR.a : pick === 1 ? FLOOR.b : pick === 2 ? FLOOR.c : FLOOR.d;
  if ((h >>> 4) % 41 === 0 && lx > 2 && lx < tw - 2 && ly > 1 && ly < th - 2) c = FLOOR.crack;
  else if ((h >>> 8) % 53 === 0) c = FLOOR.moss;
  else if (((wx * 13 + wy * 7) & 31) === 0) c = FLOOR.grit;
  return c;
}

const defaultMeta = () => ({ coins: 0, best: 0, fire: 0, hp: 0, rate: 0, magnet: 0 });
function loadMeta() {
  try { return { ...defaultMeta(), ...JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") }; }
  catch { return defaultMeta(); }
}
function saveMeta() { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); }
let meta = loadMeta();

const SHOP = [
  { id: "fire", name: "火力", desc: "普攻与技能伤害", cost: (lv) => 12 + lv * 10, max: 5 },
  { id: "hp", name: "生命", desc: "最大生命值", cost: (lv) => 14 + lv * 12, max: 5 },
  { id: "rate", name: "射速", desc: "普攻冷却更短", cost: (lv) => 12 + lv * 10, max: 5 },
  { id: "magnet", name: "磁吸", desc: "经验球吸附范围", cost: (lv) => 10 + lv * 8, max: 5 },
];

const state = {
  mode: "title",
  paused: false,
  score: 0,
  level: 1,
  xp: 0,
  xpNeed: 25,
  wave: 1,
  time: 0,
  hp: 100,
  hpMax: 100,
  iFrames: 0,
  coinsEarned: 0,
  px: MAP / 2,
  py: MAP / 2,
  facing: -Math.PI / 2,
  moveX: 0,
  moveY: 0,
  moving: false,
  walkT: 0,
  camX: 0,
  camY: 0,
  shotCd: 0,
  fireCd: 0,
  iceCd: 0,
  voltCd: 0,
  boomCd: 0,
  fireCdMax: 1.8,
  iceCdMax: 6,
  voltCdMax: 4.2,
  boomCdMax: 7,
  spawnAcc: 0,
  waveAcc: 0,
  hitStop: 0,
  flashT: 0,
  bannerT: 0,
  shake: 0,
  element: null, // "fire" | "water" | "volt" — 开局三选一，局内只进化该系
  skills: {
    fire: false, ice: false, volt: false, boom: false,
    pillar: false, meteor: false, whirl: false, wave: false,
    cloud: false, coil: false, ball: false,
  },
  // skill evolutions (only the chosen element's branch appears in level-up)
  skillUp: {
    fireCount: 1, fireLife: 1, fireTrail: false,
    pillarCount: 1, meteorCount: 1,
    waterCount: 1, waterRange: 1, waterCd: 1, whirlCount: 1, whirlLife: 1, waveCount: 1,
    voltCount: 1, voltReach: 1, voltCd: 1,
    basicChain: 3, cloudCount: 1, coilCount: 1, ballCount: 1, ballLife: 1,
    laserCount: 1, laserBoom: false,
  },
  pillarCd: 0,
  meteorCd: 0,
  whirlCd: 0,
  waveCd: 0,
  cloudCd: 0,
  coilCd: 0,
  ballCd: 0,
  pillarCdMax: 2.6,
  meteorCdMax: 3.4,
  whirlCdMax: 3.2,
  waveCdMax: 3.6,
  cloudCdMax: 4.2,
  coilCdMax: 5.0,
  ballCdMax: 3.5,
  // dmg is a multiplier; real hit numbers are BASE_* * dmg (survivor-scale, not 1 HP toys)
  stats: { dmg: 1, shotRate: 1, shotCount: 1, range: 1, xpMul: 1, move: 1, magnet: 40, magSize: 5, reload: 1.2, auto: false, pierce: 0, killBoom: false },
  ammo: 5,
  reloadT: 0,
  heroAnim: makeAnim(),
};

const keys = new Set();
const stick = { active: false, dx: 0, dy: 0, id: null, ox: 0, oy: 0 };
const mobs = [];
const bullets = [];
const tornados = [];
const burnPatches = []; // 龙卷灼烧轨迹
const whirlpools = []; // 水系漩涡持续 AoE
const stormClouds = []; // 雷云持续落雷
const teslaCoils = []; // 特斯拉线圈驻场电击
const ballOrbs = []; // 球状闪电追击
const chainArcs = []; // 普攻连锁：真实目标点之间的电弧 { nodes:[[x,y],...], life, max, seed }
const gems = [];
const fxList = [];
const lasers = []; // 奥术激光：起点跟手，终点钉怪，击杀后换目标
const muzzleFlashes = [];
const dmgNums = [];
const skillHits = []; // delayed AoE: { delay, x, y, r, dmg, burn }
const MAX_DMG_NUMS = 48;
const BEAM_HX = 15, BEAM_HY = -24; // arcane-beam local hand offset
let basicBeam = null; // 元素普攻吐息/电弧 { element, inst, ang, mx, my, tick }

function xpToLevel(lv) {
  // early levels come fast; mid/late still ramp
  return Math.floor(7 + lv * 5.5 + Math.max(0, lv - 4) ** 2 * 1.15);
}

function resetRun() {
  state.mode = "play";
  state.paused = false;
  state.score = 0;
  state.level = 1;
  state.xp = 0;
  state.xpNeed = xpToLevel(1);
  state.wave = 1;
  state.time = 0;
  state.hpMax = 100 + meta.hp * 25;
  state.hp = state.hpMax;
  state.iFrames = 0;
  state.coinsEarned = 0;
  state.px = MAP / 2;
  state.py = MAP / 2;
  state.facing = -Math.PI / 2;
  state.moveX = 0;
  state.moveY = 0;
  state.moving = false;
  state.walkT = 0;
  state.heroAnim = makeAnim();
  state.camX = state.px - VW / 2;
  state.camY = state.py - VH / 2;
  state.shotCd = 0;
  // 开局先攒满一轮 CD，避免刚解锁就连放
  state.fireCd = SKILL_CD.fire;
  state.iceCd = SKILL_CD.ice;
  state.voltCd = SKILL_CD.volt;
  state.boomCd = SKILL_CD.boom;
  state.pillarCd = SKILL_CD.pillar;
  state.meteorCd = SKILL_CD.meteor;
  state.whirlCd = SKILL_CD.whirl;
  state.waveCd = SKILL_CD.wave;
  state.cloudCd = SKILL_CD.cloud;
  state.coilCd = SKILL_CD.coil;
  state.ballCd = SKILL_CD.ball;
  state.fireCdMax = SKILL_CD.fire;
  state.iceCdMax = SKILL_CD.ice;
  state.voltCdMax = SKILL_CD.volt;
  state.boomCdMax = SKILL_CD.boom;
  state.pillarCdMax = SKILL_CD.pillar;
  state.meteorCdMax = SKILL_CD.meteor;
  state.whirlCdMax = SKILL_CD.whirl;
  state.waveCdMax = SKILL_CD.wave;
  state.cloudCdMax = SKILL_CD.cloud;
  state.coilCdMax = SKILL_CD.coil;
  state.ballCdMax = SKILL_CD.ball;
  state.spawnAcc = 0;
  state.waveAcc = 0;
  state.hitStop = 0;
  state.flashT = 0;
  state.bannerT = 0;
  state.shake = 0;
  state.element = null;
  state.skills = {
    fire: false, ice: false, volt: false, boom: false,
    pillar: false, meteor: false, whirl: false, wave: false,
    cloud: false, coil: false, ball: false,
  };
  state.skillUp = {
    fireCount: 1, fireLife: 1, fireTrail: false,
    pillarCount: 1, meteorCount: 1,
    waterCount: 1, waterRange: 1, waterCd: 1, whirlCount: 1, whirlLife: 1, waveCount: 1,
    voltCount: 1, voltReach: 1, voltCd: 1,
    basicChain: 3, cloudCount: 1, coilCount: 1, ballCount: 1, ballLife: 1,
    laserCount: 1, laserBoom: false,
  };
  skillHits.length = 0;
  state.stats = {
    dmg: 1 + meta.fire * 0.18,
    shotRate: 1 + meta.rate * 0.12,
    shotCount: 1,
    range: 1,
    xpMul: 1,
    move: 1,
    magnet: 40 + meta.magnet * 10,
    magSize: 5,
    reload: 1.2,
    auto: false,
    pierce: 0,
    killBoom: false,
  };
  state.ammo = state.stats.magSize;
  state.reloadT = 0;
  basicBeam = null;
  mobs.length = 0;
  bullets.length = 0;
  tornados.length = 0;
  burnPatches.length = 0;
  whirlpools.length = 0;
  stormClouds.length = 0;
  teslaCoils.length = 0;
  ballOrbs.length = 0;
  chainArcs.length = 0;
  gems.length = 0;
  fxList.length = 0;
  lasers.length = 0;
  muzzleFlashes.length = 0;
  dmgNums.length = 0;
  // 开局怪潮：直接铺满一圈，进场就能割
  for (let i = 0; i < 80; i++) spawnMob();
}

function worldToScreen(x, y) {
  return [x - state.camX, y - state.camY];
}

function showBanner(text) {
  const el = $("#banner");
  el.textContent = text;
  el.hidden = false;
  state.bannerT = 0.7;
}

function flashScreen(t = 0.08) {
  state.flashT = Math.max(state.flashT, t);
  $("#flash").hidden = false;
}

function spawnFx(mod, x, y, o = {}, speed = 2.2) {
  if (fxList.length >= MAX_FX) fxList.shift();
  const [sx, sy] = worldToScreen(x, y);
  const { direct, follow, scale, ...opts } = o;
  const inst = createFx(mod, { x: sx, y: sy, seed: (Math.random() * 1e6) | 0, ...opts });
  fxList.push({
    inst, speed,
    life: (mod.meta?.duration ?? 1) / speed + 0.05,
    wx: x, wy: y,
    follow: !!follow,
    direct: !!direct,
    ang: opts.angle,
    scale: scale || 0,
  });
}

function queueSkillHits(dt) {
  for (const h of skillHits) h.delay -= dt;
  for (let i = skillHits.length - 1; i >= 0; i--) {
    const h = skillHits[i];
    if (h.delay > 0) continue;
    for (const m of mobs) {
      if (m.hp <= 0) continue;
      if (hypot(m.x - h.x, m.y - h.y) < h.r + (m.r || 6)) {
        hurtMob(m, h.dmg, { spark: true });
      }
    }
    if (h.burn) dropBurnPatch(h.x + rand(-4, 4), h.y + rand(-3, 3));
    state.shake = Math.max(state.shake, h.shake || 1.2);
    skillHits.splice(i, 1);
  }
}

function syncHud() {
  $("#score").textContent = String(state.score | 0);
  $("#level").textContent = String(state.level);
  $("#wave").textContent = String(state.wave);
  $("#time").textContent = `${state.time | 0}s`;
  $("#coins").textContent = String(meta.coins);
  $("#hp-text").textContent = `${Math.max(0, state.hp | 0)}/${state.hpMax}`;
  $("#hp").style.width = `${(100 * state.hp) / state.hpMax}%`;
  $("#xp").style.width = `${(100 * state.xp) / state.xpNeed}%`;
  const ammoEl = $("#ammo-text");
  if (ammoEl) {
    const basic = BASIC_ATK[state.element];
    if (basic) ammoEl.textContent = basic.label;
    else if (state.stats.auto) ammoEl.textContent = "∞";
    else if (state.reloadT > 0) ammoEl.textContent = `换弹 ${state.reloadT.toFixed(1)}s`;
    else ammoEl.textContent = `${state.ammo}/${state.stats.magSize}`;
  }
  syncSkillDock(true);
}

const SKILL_DOCK = [
  { key: "fire", cls: "fire", icon: "fire", label: "龙卷" },
  { key: "pillar", cls: "fire", icon: "pillar", label: "火柱" },
  { key: "meteor", cls: "fire", icon: "meteor", label: "陨石" },
  { key: "ice", cls: "ice", icon: "ice", label: "水流" },
  { key: "whirl", cls: "ice", icon: "whirl", label: "漩涡" },
  { key: "wave", cls: "ice", icon: "wave", label: "海浪" },
  { key: "volt", cls: "volt", icon: "volt", label: "落雷" },
  { key: "cloud", cls: "volt", icon: "cloud", label: "雷云" },
  { key: "coil", cls: "volt", icon: "coil", label: "线圈" },
  { key: "ball", cls: "volt", icon: "ball", label: "球闪" },
];

/** Tiny skill icon for the bottom dock (reuses card FX stills). */
function paintSkillIcon(canvas, icon) {
  const w = 48, h = 48;
  canvas.width = w;
  canvas.height = h;
  const tmp = document.createElement("canvas");
  paintCardIcon(tmp, icon);
  const ctx2 = canvas.getContext("2d");
  ctx2.imageSmoothingEnabled = false;
  // center-crop the wide card art into a square slot
  const sw = tmp.width, sh = tmp.height;
  const side = Math.min(sw, sh);
  const sx = ((sw - side) / 2) | 0, sy = ((sh - side) / 2) | 0;
  ctx2.drawImage(tmp, sx, sy, side, side, 0, 0, w, h);
}

function syncSkillDock(rebuild = false) {
  const dock = $("#skill-dock");
  if (!dock) return;
  const unlocked = SKILL_DOCK.filter((s) => state.skills[s.key]);
  if (!unlocked.length || state.mode !== "play") {
    dock.hidden = true;
    dock.innerHTML = "";
    return;
  }
  dock.hidden = false;
  if (rebuild || dock.childElementCount !== unlocked.length) {
    dock.innerHTML = "";
    for (const s of unlocked) {
      const slot = document.createElement("div");
      slot.className = `skill-slot ${s.cls}`;
      slot.dataset.key = s.key;
      slot.title = s.label;
      const art = document.createElement("canvas");
      art.setAttribute("aria-hidden", "true");
      paintSkillIcon(art, s.icon);
      const veil = document.createElement("div");
      veil.className = "cd-veil";
      const text = document.createElement("div");
      text.className = "cd-text";
      slot.append(art, veil, text);
      dock.append(slot);
    }
  }
  for (const slot of dock.children) {
    const key = slot.dataset.key;
    const left = Math.max(0, state[`${key}Cd`] || 0);
    const max = Math.max(0.01, state[`${key}CdMax`] || SKILL_CD[key] || 1);
    const ready = left <= 0.04;
    slot.classList.toggle("ready", ready);
    const veil = slot.querySelector(".cd-veil");
    const text = slot.querySelector(".cd-text");
    if (veil) veil.style.transform = `scaleY(${ready ? 0 : Math.min(1, left / max)})`;
    if (text) text.textContent = ready ? "" : (left >= 1 ? String(Math.ceil(left)) : left.toFixed(1));
  }
}

function syncMetaUi() {
  $("#meta-coins").textContent = String(meta.coins);
  $("#title-best").textContent = String(meta.best);
  const shop = $("#shop");
  shop.innerHTML = "";
  for (const item of SHOP) {
    const lv = meta[item.id] | 0;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "shop-item";
    const cost = item.cost(lv);
    const maxed = lv >= item.max;
    btn.disabled = maxed || meta.coins < cost;
    btn.innerHTML = `<b>${item.name} Lv.${lv}${maxed ? " MAX" : ""}</b>${item.desc}<br><span class="cost">${maxed ? "已满级" : `${cost} 金币`}</span>`;
    btn.addEventListener("click", () => {
      if (maxed || meta.coins < cost) return;
      meta.coins -= cost;
      meta[item.id] = lv + 1;
      saveMeta();
      syncMetaUi();
    });
    shop.append(btn);
  }
}

/** 开局固定三选一：火 / 水 / 闪电，只能带一个元素进场。 */
function starterCardPool() {
  return [
    {
      name: "火焰",
      desc: "普攻火焰吐息；开局龙卷，升级可解锁火柱 / 陨石。",
      cls: "fire",
      icon: "breath",
      apply: () => {
        state.element = "fire";
        state.skills.fire = true;
      },
    },
    {
      name: "水流",
      desc: "普攻水枪喷射；技能水流冲击。升级只强化水系。",
      cls: "ice",
      icon: "watergun",
      apply: () => {
        state.element = "water";
        state.skills.ice = true;
      },
    },
    {
      name: "闪电",
      desc: "普攻连锁闪电（开局跳 3 个）。升级解锁落雷 / 雷云 / 线圈 / 球闪。",
      cls: "volt",
      icon: "chain",
      apply: () => {
        state.element = "volt";
        // 开局只选元素：普攻连锁闪电；落雷等技能要升级解锁
      },
    },
  ];
}

/** 局内升级：只出当前元素的进化卡（可重复叠加强化）。 */
function cardPool() {
  const S = state.stats;
  const U = state.skillUp;
  const el = state.element;
  const cards = [];

  if (el === "fire") {
    cards.push({
      name: "龙卷强化", desc: "火焰龙卷伤害提升，冷却略缩短。", cls: "fire", icon: "fire", repeat: true,
      apply: () => { S.dmg += 0.16; state.fireCd = Math.max(0, state.fireCd - 0.4); },
    });
    if (U.fireCount < 4) {
      cards.push({
        name: "多重龙卷", desc: "同时召唤更多火焰龙卷。", cls: "fire", icon: "fire",
        apply: () => { U.fireCount = Math.min(4, U.fireCount + 1); },
      });
    }
    if (U.fireLife < 2.4) {
      cards.push({
        name: "龙卷持久", desc: "龙卷持续时间大幅延长。", cls: "fire", icon: "fire",
        apply: () => { U.fireLife = Math.min(2.4, U.fireLife + 0.45); },
      });
    }
    if (!U.fireTrail) {
      cards.push({
        name: "灼烧轨迹", desc: "龙卷经过处留下火海灼烧。", cls: "fire", icon: "fire",
        apply: () => { U.fireTrail = true; },
      });
    } else {
      cards.push({
        name: "火海蔓延", desc: "灼烧范围与伤害再提升。", cls: "fire", icon: "fire", repeat: true,
        apply: () => { S.dmg += 0.1; S.range += 0.12; },
      });
    }
    if (!state.skills.pillar) {
      cards.push({
        name: "解锁 · 火柱", desc: "脚下喷发冲天火柱，灼烧范围内敌人。", cls: "fire", icon: "pillar",
        apply: () => { state.skills.pillar = true; state.pillarCd = Math.min(state.pillarCd, 1.2); },
      });
    } else {
      cards.push({
        name: "火柱增伤", desc: "火柱伤害提升，冷却缩短。", cls: "fire", icon: "pillar", repeat: true,
        apply: () => { S.dmg += 0.14; state.pillarCd = Math.max(0, state.pillarCd - 0.45); },
      });
      if (U.pillarCount < 3) {
        cards.push({
          name: "多重火柱", desc: "同时在更多敌人脚下喷发火柱。", cls: "fire", icon: "pillar",
          apply: () => { U.pillarCount = Math.min(3, U.pillarCount + 1); },
        });
      }
    }
    if (!state.skills.meteor) {
      cards.push({
        name: "解锁 · 陨石", desc: "召唤陨石砸落，爆裂并留下灼烧。", cls: "fire", icon: "meteor",
        apply: () => { state.skills.meteor = true; state.meteorCd = Math.min(state.meteorCd, 1.5); },
      });
    } else {
      cards.push({
        name: "陨石增伤", desc: "陨石爆炸伤害提升。", cls: "fire", icon: "meteor", repeat: true,
        apply: () => { S.dmg += 0.16; state.meteorCd = Math.max(0, state.meteorCd - 0.4); },
      });
      if (U.meteorCount < 3) {
        cards.push({
          name: "流星雨", desc: "同时砸落更多陨石。", cls: "fire", icon: "meteor",
          apply: () => { U.meteorCount = Math.min(3, U.meteorCount + 1); },
        });
      }
    }
    cards.push({
      name: "炎息", desc: "火系技能冷却加快。", cls: "fire", icon: "fire", repeat: true,
      apply: () => {
        S.shotRate += 0.14;
        state.fireCd = Math.max(0, state.fireCd - 0.5);
        state.pillarCd = Math.max(0, state.pillarCd - 0.35);
        state.meteorCd = Math.max(0, state.meteorCd - 0.35);
      },
    });
  } else if (el === "water") {
    cards.push({
      name: "水花增伤", desc: "水流冲击伤害提升。", cls: "ice", icon: "ice", repeat: true,
      apply: () => { S.dmg += 0.18; },
    });
    if (U.waterCount < 4) {
      cards.push({
        name: "多重水花", desc: "同时对更多敌人掀起水花。", cls: "ice", icon: "ice",
        apply: () => { U.waterCount = Math.min(4, U.waterCount + 1); },
      });
    }
    if (U.waterRange < 1.8) {
      cards.push({
        name: "浪涌范围", desc: "水花溅射范围扩大。", cls: "ice", icon: "ice",
        apply: () => { U.waterRange = Math.min(1.8, U.waterRange + 0.25); S.range += 0.1; },
      });
    }
    if (U.waterCd > 0.55) {
      cards.push({
        name: "湍流", desc: "水流技能冷却大幅缩短。", cls: "ice", icon: "ice",
        apply: () => { U.waterCd = Math.max(0.55, U.waterCd * 0.82); },
      });
    }
    if (!state.skills.whirl) {
      cards.push({
        name: "解锁 · 漩涡", desc: "在敌人脚下张开漩涡，持续卷吸并割伤。", cls: "ice", icon: "whirl",
        apply: () => { state.skills.whirl = true; state.whirlCd = Math.min(state.whirlCd, 1.4); },
      });
    } else {
      cards.push({
        name: "漩涡增伤", desc: "漩涡伤害提升，冷却缩短。", cls: "ice", icon: "whirl", repeat: true,
        apply: () => { S.dmg += 0.14; state.whirlCd = Math.max(0, state.whirlCd - 0.4); },
      });
      if (U.whirlCount < 3) {
        cards.push({
          name: "多重漩涡", desc: "同时张开更多漩涡。", cls: "ice", icon: "whirl",
          apply: () => { U.whirlCount = Math.min(3, U.whirlCount + 1); },
        });
      }
      if (U.whirlLife < 2.2) {
        cards.push({
          name: "深渊持久", desc: "漩涡持续时间延长。", cls: "ice", icon: "whirl",
          apply: () => { U.whirlLife = Math.min(2.2, U.whirlLife + 0.4); },
        });
      }
    }
    if (!state.skills.wave) {
      cards.push({
        name: "解锁 · 海浪", desc: "浪头拍岸，白沫冲击一片敌人。", cls: "ice", icon: "wave",
        apply: () => { state.skills.wave = true; state.waveCd = Math.min(state.waveCd, 1.6); },
      });
    } else {
      cards.push({
        name: "海浪增伤", desc: "拍岸伤害提升，冷却缩短。", cls: "ice", icon: "wave", repeat: true,
        apply: () => { S.dmg += 0.15; state.waveCd = Math.max(0, state.waveCd - 0.4); },
      });
      if (U.waveCount < 3) {
        cards.push({
          name: "连天浪", desc: "同时掀起更多浪头。", cls: "ice", icon: "wave",
          apply: () => { U.waveCount = Math.min(3, U.waveCount + 1); },
        });
      }
    }
    cards.push({
      name: "潮汐之力", desc: "水系伤害与溅射再加强。", cls: "ice", icon: "ice", repeat: true,
      apply: () => {
        S.dmg += 0.12;
        U.waterRange = Math.min(2.1, U.waterRange + 0.08);
        state.whirlCd = Math.max(0, state.whirlCd - 0.25);
        state.waveCd = Math.max(0, state.waveCd - 0.25);
      },
    });
  } else if (el === "volt") {
    if (U.basicChain < 7) {
      cards.push({
        name: "连锁加深", desc: "普攻连锁闪电多跳几个敌人。", cls: "volt", icon: "chain",
        apply: () => { U.basicChain = Math.min(7, U.basicChain + 1); },
      });
    }
    cards.push({
      name: "连锁增伤", desc: "连锁闪电伤害提升。", cls: "volt", icon: "chain", repeat: true,
      apply: () => { S.dmg += 0.16; },
    });
    if (!state.skills.volt) {
      cards.push({
        name: "解锁 · 落雷", desc: "从天劈下落雷。初始只劈 1 道，多重需再升级。", cls: "volt", icon: "volt",
        apply: () => {
          state.skills.volt = true;
          U.voltCount = 1;
          state.voltCd = Math.min(state.voltCd, 1.2);
        },
      });
    } else {
      cards.push({
        name: "落雷增幅", desc: "落雷伤害提升。", cls: "volt", icon: "volt", repeat: true,
        apply: () => { S.dmg += 0.18; },
      });
      if (U.voltCount < 6) {
        cards.push({
          name: "多重落雷", desc: `再多劈一道（当前 ${U.voltCount} → ${U.voltCount + 1}）。`, cls: "volt", icon: "volt",
          apply: () => { U.voltCount = Math.min(6, U.voltCount + 1); },
        });
      }
      if (U.voltReach < 1.7) {
        cards.push({
          name: "雷域扩张", desc: "落雷锁定距离更远。", cls: "volt", icon: "volt",
          apply: () => { U.voltReach = Math.min(1.7, U.voltReach + 0.2); },
        });
      }
      if (U.voltCd > 0.55) {
        cards.push({
          name: "疾雷", desc: "落雷冷却缩短。", cls: "volt", icon: "volt",
          apply: () => { U.voltCd = Math.max(0.55, U.voltCd * 0.82); },
        });
      }
    }
    if (!state.skills.cloud) {
      cards.push({
        name: "解锁 · 雷云", desc: "头顶聚起雷云，持续劈下细雷。", cls: "volt", icon: "cloud",
        apply: () => { state.skills.cloud = true; state.cloudCd = Math.min(state.cloudCd, 1.5); },
      });
    } else {
      cards.push({
        name: "雷云增伤", desc: "雷云落雷更痛，冷却缩短。", cls: "volt", icon: "cloud", repeat: true,
        apply: () => { S.dmg += 0.12; state.cloudCd = Math.max(0, state.cloudCd - 0.4); },
      });
      if (U.cloudCount < 3) {
        cards.push({
          name: "乌云密布", desc: "同时召来更多雷云。", cls: "volt", icon: "cloud",
          apply: () => { U.cloudCount = Math.min(3, U.cloudCount + 1); },
        });
      }
    }
    if (!state.skills.coil) {
      cards.push({
        name: "解锁 · 线圈", desc: "部署特斯拉线圈，驻场电击附近敌人。", cls: "volt", icon: "coil",
        apply: () => { state.skills.coil = true; state.coilCd = Math.min(state.coilCd, 1.8); },
      });
    } else {
      cards.push({
        name: "线圈增伤", desc: "线圈电击更强。", cls: "volt", icon: "coil", repeat: true,
        apply: () => { S.dmg += 0.14; state.coilCd = Math.max(0, state.coilCd - 0.45); },
      });
      if (U.coilCount < 3) {
        cards.push({
          name: "线圈阵列", desc: "同时部署更多线圈。", cls: "volt", icon: "coil",
          apply: () => { U.coilCount = Math.min(3, U.coilCount + 1); },
        });
      }
    }
    if (!state.skills.ball) {
      cards.push({
        name: "解锁 · 球闪", desc: "放出球状闪电追着敌人乱窜电击。", cls: "volt", icon: "ball",
        apply: () => { state.skills.ball = true; state.ballCd = Math.min(state.ballCd, 1.4); },
      });
    } else {
      cards.push({
        name: "球闪增伤", desc: "球状闪电伤害提升。", cls: "volt", icon: "ball", repeat: true,
        apply: () => { S.dmg += 0.14; state.ballCd = Math.max(0, state.ballCd - 0.35); },
      });
      if (U.ballCount < 3) {
        cards.push({
          name: "多重球闪", desc: "同时放出更多电球。", cls: "volt", icon: "ball",
          apply: () => { U.ballCount = Math.min(3, U.ballCount + 1); },
        });
      }
      if (U.ballLife < 2.2) {
        cards.push({
          name: "久闪", desc: "球状闪电持续时间延长。", cls: "volt", icon: "ball",
          apply: () => { U.ballLife = Math.min(2.2, U.ballLife + 0.4); },
        });
      }
    }
    cards.push({
      name: "雷暴", desc: "雷系伤害再提升，冷却略减。", cls: "volt", icon: "clap", repeat: true,
      apply: () => {
        S.dmg += 0.12;
        state.voltCd = Math.max(0, state.voltCd - 0.3);
        state.cloudCd = Math.max(0, state.cloudCd - 0.25);
        state.coilCd = Math.max(0, state.coilCd - 0.25);
        state.ballCd = Math.max(0, state.ballCd - 0.25);
      },
    });
  }

  return cards;
}

function pickLevelCards(pool, n = 3) {
  if (!pool.length) return [];
  const unique = shuffle(pool.slice());
  const out = unique.slice(0, Math.min(n, unique.length));
  const fillers = pool.filter((c) => c.repeat);
  let guard = 0;
  while (out.length < n && fillers.length && guard++ < 12) {
    out.push(pick(fillers));
  }
  while (out.length < n) out.push(pool[out.length % pool.length]);
  return out;
}

/** Paint a tiny pixelfx still into a card canvas, content centered. */
function paintCardIcon(canvas, icon) {
  const w = 160, h = 88;
  canvas.width = w;
  canvas.height = h;
  const ctx2 = canvas.getContext("2d");
  const f = createFrame(w, h);
  const data = ctx2.createImageData(w, h);
  const bg = 0xff14101c;
  f.color.fill(bg);

  const specs = {
    fire: { mod: fireTornado, o: { x: 80, y: 80, height: 40 }, t: 0.55 },
    breath: { mod: fireBreath, o: { x: 24, y: 48, angle: 0, spread: 0.28 }, t: 0.55 },
    pillar: { mod: flamePillar, o: { x: 80, y: 86, height: 90 }, t: 0.85 },
    meteor: { mod: meteor, o: { x: 80, y: 78 }, t: 0.7 },
    ice: { mod: waterSplash, o: { x: 80, y: 72, stone: false }, t: 0.35 },
    whirl: { mod: whirlpool, o: { x: 80, y: 48 }, t: 0.9 },
    wave: { mod: waveCrash, o: { x: 80, y: 78 }, t: 1.35 },
    watergun: { mod: waterJet, o: { x: 20, y: 44, angle: 0, length: 130 }, t: 0.35 },
    frost: { mod: waterJet, o: { x: 20, y: 44, angle: 0, length: 130 }, t: 0.35 },
    volt: { mod: lightningStrike, o: { x: 80, y: 82 }, t: 0.85 },
    chain: { mod: chainLightning, o: { x: 36, y: 78 }, t: 0.55 },
    cloud: { mod: stormCloud, o: { x: 80, y: 86 }, t: 1.2 },
    coil: { mod: teslaCoil, o: { x: 80, y: 86 }, t: 0.9 },
    ball: { mod: ballLightning, o: { x: 80, y: 72 }, t: 1.4 },
    clap: { mod: thunderclap, o: { x: 80, y: 86 }, t: 0.35 },
    boom: { mod: arcaneBeam, o: { x: 20, y: 44, angle: 0, width: 2.4 }, t: 0.35 },
    // collect-burst draws around CY=-30 above origin — park origin low so the burst sits mid-card
    xp: { mod: collectBurst, o: { x: 80, y: 74 }, t: 0.28 },
  };

  const scratch = createFrame(w, h);
  scratch.color.fill(0);

  if (specs[icon]) {
    const { mod, o, t } = specs[icon];
    const fx = createFx(mod, { seed: 3, ...o });
    fx.update(t);
    fx.draw(scratch, "back");
    fx.draw(scratch, "front");
  } else {
    // pixel pictograms for stat cards — always drawn around center
    const put = (x, y, c) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      scratch.color[y * w + x] = c;
    };
    const cx = 80, cy = 44;
    if (icon === "dmg") {
      for (let i = 0; i < 18; i++) put(cx - 8 + i, cy, 0xff2080ff);
      for (let i = 0; i < 8; i++) {
        put(cx + 6 + i, cy - 3 + (i > 3 ? i - 3 : 0), 0xffffffff);
        put(cx + 6 + i, cy + 3 - (i > 3 ? i - 3 : 0), 0xffffffff);
      }
    } else if (icon === "rate") {
      // three chevrons / bolts fanning for fire-rate
      for (let k = -1; k <= 1; k++) {
        for (let i = 0; i < 11; i++) {
          put(cx + k * 7 + (i > 5 ? (i - 5) * (k === 0 ? 0 : k) : 0), cy + 5 - i, 0xffa8e8ff);
          put(cx + k * 7 + 1, cy + 5 - i, i < 8 ? 0xff406080 : 0);
        }
      }
    } else if (icon === "multi") {
      // three parallel shots
      for (let k = -1; k <= 1; k++) {
        for (let i = 0; i < 14; i++) put(cx + k * 8, cy + 6 - i, 0xffa8e8ff);
        put(cx + k * 8 + 1, cy - 7, 0xffffffff);
      }
    } else if (icon === "pierce") {
      // bolt through two blobs
      for (let i = 0; i < 22; i++) put(cx - 10 + i, cy, 0xffa8e8ff);
      put(cx + 12, cy, 0xffffffff); put(cx + 13, cy, 0xffffffff);
      for (const ox of [-6, 4]) {
        put(cx + ox, cy - 2, 0xff4060a0); put(cx + ox, cy - 1, 0xff6080c0);
        put(cx + ox, cy + 1, 0xff6080c0); put(cx + ox, cy + 2, 0xff4060a0);
        put(cx + ox - 1, cy, 0xff6080c0); put(cx + ox + 1, cy, 0xff6080c0);
      }
    } else if (icon === "killboom") {
      // kill burst: core + radial sparks
      put(cx, cy, 0xffffffff);
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        put(cx + dx, cy + dy, 0xffffa060);
      }
      for (let k = 2; k <= 8; k++) {
        put(cx + k, cy, k < 5 ? 0xffff8040 : 0xffc04020);
        put(cx - k, cy, k < 5 ? 0xffff8040 : 0xffc04020);
        put(cx, cy - k, k < 5 ? 0xffffc040 : 0xffa04010);
        put(cx, cy + k, k < 5 ? 0xffff8040 : 0xff802010);
      }
      put(cx + 5, cy - 5, 0xffffe080); put(cx - 5, cy - 5, 0xffffe080);
      put(cx + 5, cy + 5, 0xffff8040); put(cx - 5, cy + 5, 0xffff8040);
    } else if (icon === "heal") {
      for (let i = -7; i <= 7; i++) { put(cx + i, cy, 0xff4060ff); put(cx, cy + i, 0xff4060ff); }
      for (let i = -3; i <= 3; i++) { put(cx + i, cy - 1, 0xffa0c0ff); put(cx - 1, cy + i, 0xffa0c0ff); }
    } else if (icon === "speed") {
      for (let i = 0; i < 14; i++) put(cx - 10 + i, cy + (i % 3) - 1, 0xff6dff9a);
      put(cx + 6, cy, 0xffffffff); put(cx + 7, cy - 1, 0xffffffff); put(cx + 7, cy + 1, 0xffffffff);
    } else if (icon === "magnet") {
      for (let i = 0; i < 10; i++) {
        put(cx - 8, cy - 4 + i, 0xff4060ff); put(cx + 8, cy - 4 + i, 0xff4060ff);
      }
      for (let i = 0; i < 6; i++) { put(cx - 8 + i, cy - 4, 0xff4060ff); put(cx + 8 - i, cy - 4, 0xffa0c0ff); }
      put(cx, cy + 6, 0xff7ad7ff); put(cx, cy + 5, 0xffc8f0ff);
    }
  }

  // find inked bounds and blit centered into the card frame
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = scratch.color[y * w + x];
      if (!c) continue;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  f.color.fill(bg);
  if (x1 >= x0) {
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const dx = ((w - bw) / 2) | 0;
    const dy = ((h - bh) / 2) | 0;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const src = scratch.color[(y0 + y) * w + (x0 + x)];
        if (!src) continue;
        const tx = dx + x, ty = dy + y;
        f.color[ty * w + tx] = src;
        const lit = scratch.light[(y0 + y) * w + (x0 + x)];
        if (lit) f.light[ty * w + tx] = lit;
      }
    }
  }

  composite(f, data.data, null);
  ctx2.putImageData(data, 0, 0);
}

function openLevelUp(opts = {}) {
  const starter = !!opts.starter;
  state.mode = "levelup";
  state.paused = true;
  $("#pause").hidden = true;
  $("#pause-fab").hidden = true;
  $("#stick").hidden = true;
  syncSkillDock();
  if (starter) {
    showBanner("选择元素");
    $("#levelup-title").textContent = "选择元素";
    $("#levelup-sub").textContent = "火 / 水 / 闪电 · 只能带一个";
  } else {
    // level-up flourish: gallery「拾取爆发」on the player
    spawnFx(collectBurst, state.px, state.py, {}, 1.4);
    flashScreen(0.08);
    state.shake = Math.max(state.shake, 1.2);
    const elName = state.element === "fire" ? "火焰" : state.element === "water" ? "水流" : "闪电";
    showBanner(`${elName}进化 · Lv.${state.level}`);
    $("#levelup-title").textContent = `${elName}进化`;
    $("#levelup-sub").textContent = `Lv.${state.level}`;
  }
  const row = $("#card-row");
  row.innerHTML = "";
  const pool = starter ? starterCardPool() : cardPool();
  const choices = starter ? pool : pickLevelCards(pool, 3);
  for (const c of choices) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `card ${c.cls}`;
    const thumb = document.createElement("canvas");
    thumb.className = "card-art";
    thumb.setAttribute("aria-hidden", "true");
    paintCardIcon(thumb, c.icon);
    const text = document.createElement("div");
    text.className = "card-text";
    text.innerHTML = `<div class="name">${c.name}</div><div class="desc">${c.desc}</div>`;
    btn.append(thumb, text);
    btn.addEventListener("click", () => {
      c.apply();
      $("#levelup").hidden = true;
      state.paused = false;
      state.mode = "play";
      $("#pause-fab").hidden = false;
      syncHud();
      syncSkillDock(true);
      showBanner(starter ? `开局 · ${c.name}` : c.name);
      if (!starter && state.xp >= state.xpNeed) {
        state.xp -= state.xpNeed;
        state.level += 1;
        state.xpNeed = xpToLevel(state.level);
        openLevelUp();
      }
    });
    row.append(btn);
  }
  $("#levelup").hidden = false;
}

function addXp(n) {
  state.xp += n * state.stats.xpMul;
  while (state.xp >= state.xpNeed && state.mode === "play") {
    state.xp -= state.xpNeed;
    state.level += 1;
    state.xpNeed = xpToLevel(state.level);
    openLevelUp();
  }
  syncHud();
}

function nearestMob(fromX, fromY, maxDist = 1e9) {
  let best = null, bd = maxDist * maxDist;
  for (const m of mobs) {
    if (m.hp <= 0) continue;
    const d = (m.x - fromX) ** 2 + (m.y - fromY) ** 2;
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

/** Combat number scale — Vampire Survivors / Brotato style, never toy “1 HP”. */
const ATK = {
  shot: 12,
  breath: 7,
  tornado: 5,
  pillar: 22,
  meteor: 34,
  ice: 14,
  whirl: 6,
  wave: 28,
  volt: 26,
  voltChain: 16,
  cloud: 7,
  coil: 8,
  ball: 6,
  boom: 28,
  boomSplash: 16,
};

/** Base skill cooldowns (seconds) — snappy so fire skills keep raining. */
const SKILL_CD = {
  fire: 1.8,
  pillar: 2.6,
  meteor: 3.4,
  ice: 2.8,
  whirl: 3.2,
  wave: 3.6,
  volt: 2.0,
  cloud: 4.2,
  coil: 5.0,
  ball: 3.5,
  boom: 3.5,
};

function hitDmg(base) {
  return Math.max(1, Math.round(base * state.stats.dmg));
}

/** Floating combat damage popup above a hit. */
function spawnDmgNum(x, y, amount, opts = {}) {
  if (!(amount > 0)) return;
  if (dmgNums.length >= MAX_DMG_NUMS) dmgNums.shift();
  const text = String(Math.round(amount));
  dmgNums.push({
    x: x + rand(-5, 5),
    y: y - 10 + rand(-2, 2),
    vx: rand(-18, 18),
    vy: -36 - Math.random() * 22,
    life: 0.75,
    max: 0.75,
    text,
    big: !!opts.big || amount >= 40,
  });
}

function hurtMob(m, dmg, opts = {}) {
  if (!m || m.hp <= 0) return false;
  const dealt = Math.round(dmg);
  m.hp -= dealt;
  m.flash = 0.08;
  if (opts.slow) m.slow = Math.max(m.slow || 0, opts.slow);
  // show the hit's damage (not remaining HP), so overkill still reads the real number
  spawnDmgNum(m.x, m.y, dealt, { big: !!m.boss || dealt >= 40 });
  if (m.hp > 0) {
    if (opts.spark) spawnFx(hitSpark, m.x, m.y, {}, 3.5);
    return false;
  }
  killMob(m);
  return true;
}

function killMob(m) {
  m.hp = 0;
  state.score += m.score;
  state.coinsEarned += m.coin;
  // vanish and drop XP gem (XP granted on pickup, no VFX)
  gems.push({ x: m.x, y: m.y, v: m.xp, got: false });
  state.hitStop = Math.max(state.hitStop, 0.02);
}

function hurtPlayer(dmg) {
  if (state.iFrames > 0 || state.mode !== "play") return;
  state.hp -= Math.round(dmg);
  state.iFrames = 0.7;
  state.shake = Math.max(state.shake, 2.4);
  flashScreen(0.1);
  syncHud();
  if (state.hp <= 0) {
    state.hp = 0;
    gameOver();
  }
}

function nearestMobs(fromX, fromY, count, maxDist = 180) {
  const maxD2 = maxDist * maxDist;
  const list = [];
  for (const m of mobs) {
    if (m.hp <= 0) continue;
    const d2 = (m.x - fromX) ** 2 + (m.y - fromY) ** 2;
    if (d2 <= maxD2) list.push({ m, d2 });
  }
  list.sort((a, b) => a.d2 - b.d2);
  return list.slice(0, count).map((e) => e.m);
}

function spawnPointOutsideView(margin = 28) {
  const side = (Math.random() * 4) | 0;
  const left = state.camX - margin, right = state.camX + VW + margin;
  const top = state.camY - margin, bot = state.camY + VH + margin;
  let x, y;
  if (side === 0) { x = rand(left, right); y = top; }
  else if (side === 1) { x = rand(left, right); y = bot; }
  else if (side === 2) { x = left; y = rand(top, bot); }
  else { x = right; y = rand(top, bot); }
  return [clamp(x, 16, MAP - 16), clamp(y, 16, MAP - 16)];
}

function spawnMob() {
  const w = state.wave;
  // HP a bit chunkier so swarms don't melt instantly; elites thicker
  const elite = w >= 6 && Math.random() < 0.05 + w * 0.006;
  let hp;
  if (elite) hp = Math.round(68 + w * 18);
  else hp = Math.round(30 + w * 7.5 + Math.max(0, w - 5) * 5.5);
  hp += (Math.random() * 8 - 2) | 0;
  hp = Math.max(26, hp);
  const [x, y] = spawnPointOutsideView();

  const kind = pickCritter(w, elite);
  const [ow, oh] = kind.mod.meta.size;
  const [ox, oy] = kind.mod.meta.origin;
  const seed = 1 + ((Math.random() * 97) | 0);
  const fx = createFx(kind.mod, { x: ox, y: oy, seed });
  // advance a bit so a crowd isn't on the same frame
  fx.update(seed * 0.07);

  mobs.push({
    x, y,
    hp, maxHp: hp,
    spd: (elite ? 22 : 28) + Math.max(0, w - 2) * 0.9 + rand(-2, 3),
    r: kind.r,
    score: elite ? 25 : 8,
    xp: elite ? 4 : 2,
    coin: elite ? 2 : 1,
    elite: elite || kind.elite,
    boss: false,
    scale: MOB_SCALE,
    flash: 0,
    slow: 0,
    kind: kind.id,
    fx,
    fw: ow,
    fh: oh,
    fox: ox,
    foy: oy,
  });
}

/** Every 10 waves: a big super-boss with a always-visible HP bar. */
function spawnBoss() {
  const w = state.wave;
  const kind = pickCritter(w, true);
  const [ow, oh] = kind.mod.meta.size;
  const [ox, oy] = kind.mod.meta.origin;
  const seed = 3 + ((Math.random() * 40) | 0);
  const fx = createFx(kind.mod, { x: ox, y: oy, seed });
  fx.update(0.2);
  // park just off-screen toward the player so the HP bar is soon visible
  const [x, y] = spawnPointOutsideView(12);
  // Boss 略增厚，约 wave10 ≈ 1100、wave20 ≈ 1700
  const hp = Math.round(480 + w * 62);
  const scale = 0.82;
  mobs.push({
    x, y,
    hp, maxHp: hp,
    spd: 16 + w * 0.25,
    r: kind.r * 3.2,
    score: 220 + w * 25,
    xp: 28 + (w / 2) | 0,
    coin: 10 + (w / 5) | 0,
    elite: true,
    boss: true,
    scale,
    flash: 0,
    slow: 0,
    kind: kind.id,
    fx,
    fw: ow,
    fh: oh,
    fox: ox,
    foy: oy,
  });
}

function fireShot() {
  // 手枪：有限弹匣连射 → 打空换弹；「全自动」后才可持续射击；「双发」才一次多发
  if (state.reloadT > 0) return false;
  if (!state.stats.auto && state.ammo <= 0) {
    state.reloadT = state.stats.reload;
    syncHud();
    return false;
  }
  const n = state.stats.shotCount;
  // 齐射只锁一个最近目标，多发并排同向飞出（不分头各自锁怪）
  const primary = nearestMob(state.px, state.py, 320);
  let baseAng = state.facing;
  if (primary) baseAng = Math.atan2(primary.y - state.py, primary.x - state.px);
  playAnim(state.heroAnim, "shot");
  // first pass: muzzle from body→target aim, then refine bullet angle from that muzzle
  let pose = aimGun(POSE_AIM, baseAng, true);
  let flip = facingFlip(baseAng);
  let [mx, my] = muzzleOf(pose, state.px, state.py, flip);
  const ang = primary ? Math.atan2(primary.y - my, primary.x - mx) : baseAng;
  state.facing = ang;
  // redraw pose/muzzle so arms match the actual shot direction
  pose = aimGun(POSE_AIM, ang, true);
  flip = facingFlip(ang);
  [mx, my] = muzzleOf(pose, state.px, state.py, flip);
  const spd = 320 + state.stats.shotRate * 24;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const pxN = -sa, pyN = ca; // perpendicular for parallel volley

  // 小一号的枪口焰（画廊风格，缩到角色尺度）+ 短曳光弹；开局一发一发
  muzzleFlashes.push({ x: mx, y: my, ang, life: 0.07 });

  for (let i = 0; i < n; i++) {
    const side = n <= 1 ? 0 : i - (n - 1) / 2;
    const gap = 4.5;
    const bx = mx + pxN * side * gap;
    const by = my + pyN * side * gap;
    const [sx, sy] = worldToScreen(bx, by);
    const inst = createFx(bulletTracer, {
      x: sx, y: sy, angle: ang,
      length: 22, speed: 280, light: 0.55, seed: (Math.random() * 1e6) | 0,
    });
    bullets.push({
      x: bx, y: by,
      vx: ca * spd,
      vy: sa * spd,
      ang,
      dmg: hitDmg(ATK.shot),
      life: 1.7, // travel farther before fading out
      pierceLeft: state.stats.pierce | 0,
      hitSet: null,
      target: primary || null,
      home: 0,
      inst,
    });
  }

  if (!state.stats.auto) {
    state.ammo = Math.max(0, state.ammo - 1);
    if (state.ammo <= 0) state.reloadT = state.stats.reload;
  }
  syncHud();
  return true;
}

/** Basic-attack kill explosion (爆裂击杀). */
function shotKillBoom(x, y) {
  spawnFx(smallBoom, x, y, { size: 0.42, light: 0.95 }, 3.8);
  const R = 32 * state.stats.range;
  const dmg = hitDmg(ATK.boomSplash * 0.85);
  for (const m of mobs) {
    if (m.hp <= 0) continue;
    if (hypot(m.x - x, m.y - y) < R + (m.r || 6)) hurtMob(m, dmg, { spark: true });
  }
  state.shake = Math.max(state.shake, 0.8);
}

function inBreathCone(ox, oy, ang, tx, ty, reach, halfAng) {
  const dx = tx - ox, dy = ty - oy;
  const d = Math.hypot(dx, dy);
  if (d > reach || d < 1) return false;
  const dot = (dx * Math.cos(ang) + dy * Math.sin(ang)) / d;
  return dot >= Math.cos(halfAng);
}

function breathMouth(ang) {
  // top-down: stream starts just in front of the hero
  return [
    state.px + Math.cos(ang) * 8,
    state.py + Math.sin(ang) * 8 - 2,
  ];
}

function stopBasicBeam() {
  basicBeam = null;
}

/** Build a hop list for chain lightning: first in reach, then nearest unhit within hopR. */
function collectChainTargets(fromX, fromY, hops, firstReach, hopR) {
  const out = [];
  const seen = new Set();
  let cx = fromX, cy = fromY;
  for (let i = 0; i < hops; i++) {
    const lim = i === 0 ? firstReach : hopR;
    let best = null, bd = lim * lim;
    for (const m of mobs) {
      if (m.hp <= 0 || seen.has(m)) continue;
      const d = (m.x - cx) ** 2 + (m.y - cy) ** 2;
      if (d < bd) { bd = d; best = m; }
    }
    if (!best) break;
    seen.add(best);
    out.push(best);
    cx = best.x;
    cy = best.y;
  }
  return out;
}

// Gallery-style chain timing (snappier for basic attack): wind → leap per hop → hold → break
const CHAIN_WIND = 0.05;
const CHAIN_LEAP = 0.045;
const CHAIN_GAP = 0.07;
const CHAIN_HOLD = 0.38;
const CHAIN_BREAK = 0.12;
const chainOn = (i) => CHAIN_WIND + i * CHAIN_GAP + CHAIN_LEAP;
const chainOff = (i) => CHAIN_HOLD + i * 0.04;
const chainLeapStart = (i) => CHAIN_WIND + i * CHAIN_GAP;

/** Pulse one chain: only if real targets exist — bolt jumps hand → mob → mob. */
function fireBasicChain(mx, my, reach, dmg) {
  const hops = Math.max(1, state.skillUp.basicChain | 0);
  const chain = collectChainTargets(state.px, state.py, hops, reach, 92 * state.stats.range);
  if (!chain.length) return 0;

  // follow living mobs each frame so the bolt stays glued to targets (never empty air)
  while (chainArcs.length >= 4) chainArcs.shift();
  const n = chain.length;
  chainArcs.push({
    hand: [mx, my],
    targets: chain,
    t: 0,
    life: chainOff(n - 1) + CHAIN_BREAK + 0.2,
    seed: (Math.random() * 1e9) | 0,
    dmg,
    hit: chain.map(() => false),
  });
  return n;
}

function chainLinkLevel(i, t) {
  const a = t - chainOn(i);
  if (a < 0) return 0;
  const hum = a < 0.08 ? [1, 0.55, 1][Math.floor(a * 30)] ?? 1 : 0.78 + 0.22 * Math.sin(t * 61 + i) * Math.sin(t * 23 + i * 2);
  const b = t - chainOff(i);
  return b < 0 ? hum : b < CHAIN_BREAK ? hum * (1 - b / CHAIN_BREAK) * (Math.floor(b * 60) % 3 === 1 ? 0.5 : 1) : 0;
}

function updateChainArcs(dt) {
  for (const arc of chainArcs) {
    arc.t += dt;
    const [mx, my] = breathMouth(state.facing);
    arc.hand[0] = mx;
    arc.hand[1] = my;
    for (let i = 0; i < arc.targets.length; i++) {
      if (arc.hit[i] || arc.t < chainOn(i)) continue;
      arc.hit[i] = true;
      const m = arc.targets[i];
      if (!m || m.hp <= 0) continue;
      // 只造成伤害，不加命中特效
      hurtMob(m, arc.dmg * (i === 0 ? 1 : Math.max(0.45, 0.85 - i * 0.1)));
    }
  }
  for (let i = chainArcs.length - 1; i >= 0; i--) {
    if (chainArcs[i].t >= chainArcs[i].life) chainArcs.splice(i, 1);
  }
}

/** 只画连锁电弧本身：手 → 怪 → 怪，不要命中闪光/锁定点。 */
function drawChainArcs(f) {
  if (!chainArcs.length) return;
  const p = painterFor(f);
  const C = fit(VOLT, 8);
  for (const arc of chainArcs) {
    const t = arc.t;
    const pts = [worldToScreen(arc.hand[0], arc.hand[1])];
    for (const m of arc.targets) {
      if (!m || m.hp <= 0) pts.push(pts[pts.length - 1]);
      else pts.push(worldToScreen(m.x, m.y - 4));
    }
    const f2 = Math.floor(t * 30) >> 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const L = Math.hypot(x1 - x0, y1 - y0) || 1;
      const shape = (salt) => {
        const r = rng(arc.seed, 31 + salt, i, f2);
        return bowed(r, x0, y0, x1, y1, -L * r.range(0.04, 0.12), 0.22, 0.1);
      };
      const t0 = chainLeapStart(i);
      if (t >= t0 && t < chainOn(i)) {
        const u = ease.outQuad((t - t0) / CHAIN_LEAP);
        stroke(p, { paths: [shape(-1).paths[0]] }, 1, C, 0.8, { upTo: u, hero: true, light: 0.55 });
      }
      const k = chainLinkLevel(i, t);
      if (k > 0) stroke(p, shape(f2), k, C, 0.8, { light: 0.5 });
    }
  }
}

/** Elemental basic attack: looping breath cone (fire/water) or pulsed chain (volt). */
function updateBasicAttack(dt) {
  const el = state.element;
  const conf = BASIC_ATK[el];
  if (!conf) {
    stopBasicBeam();
    return;
  }

  const reach = conf.reach * (0.92 + state.stats.range * 0.08);
  const foe = nearestMob(state.px, state.py, reach + 24);
  if (!foe) {
    stopBasicBeam();
    return;
  }

  const [mx0, my0] = breathMouth(state.facing);
  let ang = Math.atan2(foe.y - my0, foe.x - mx0);
  state.facing = ang;
  const [mx, my] = breathMouth(ang);

  if (!basicBeam || basicBeam.element !== el) {
    let inst = null;
    if (conf.mod && !conf.chain) {
      const [sx, sy] = worldToScreen(mx, my);
      inst = createFx(conf.mod, {
        x: sx, y: sy, angle: ang, light: 1.1,
        seed: (Math.random() * 1e6) | 0,
        spread: conf.spread ?? conf.halfAng * 0.85,
        ...(conf.speed != null ? { speed: conf.speed } : null),
        ...(conf.power != null ? { power: conf.power } : null),
        ...(conf.length != null ? { length: conf.length } : null),
      });
    }
    basicBeam = { element: el, inst, ang, mx, my, tick: 0 };
  } else {
    basicBeam.ang = ang;
    basicBeam.mx = mx;
    basicBeam.my = my;
    if (basicBeam.inst) {
      const [sx, sy] = worldToScreen(mx, my);
      basicBeam.inst.options.x = sx;
      basicBeam.inst.options.y = sy;
      basicBeam.inst.options.angle = ang;
      basicBeam.inst.update(dt * (2.2 + state.stats.shotRate * 0.35));
    }
  }

  basicBeam.tick -= dt;
  if (basicBeam.tick > 0) return;

  const dmg = hitDmg(conf.dmg || ATK.breath);

  if (conf.chain) {
    // 连锁闪电持续抽：有怪就跳，间隔跟射速走
    const n = fireBasicChain(mx, my, reach, dmg);
    basicBeam.tick = n
      ? conf.tick / Math.max(0.55, 0.75 + state.stats.shotRate * 0.35)
      : 0.12;
    return;
  }

  basicBeam.tick = conf.tick / Math.max(0.55, 0.75 + state.stats.shotRate * 0.35);

  let hit = 0;
  for (const m of mobs) {
    if (m.hp <= 0) continue;
    if (!inBreathCone(mx, my, ang, m.x, m.y, reach, conf.halfAng)) continue;
    hurtMob(m, dmg, { spark: false });
    hit++;
  }
  if (hit) state.shake = Math.max(state.shake, 0.25);
}

function spawnTornadoAt(tx, ty, target) {
  const [sx, sy] = worldToScreen(tx, ty);
  const inst = createFx(fireTornado, {
    x: sx, y: sy, height: 58, seed: (Math.random() * 1e6) | 0,
  });
  tornados.push({
    x: tx, y: ty,
    life: 2.2 * state.skillUp.fireLife,
    tick: 0,
    trailAcc: 0,
    r: 20,
    dmg: hitDmg(ATK.tornado),
    target: target || null,
    inst,
  });
}

function castFire() {
  // 火焰龙卷：可多重；持久；经过处可留灼烧
  const n = state.skillUp.fireCount;
  const targets = nearestMobs(state.px, state.py, n, 240);
  playAnim(state.heroAnim, "fire");
  if (!targets.length) {
    const tx = state.px + Math.cos(state.facing) * 64;
    const ty = state.py + Math.sin(state.facing) * 64;
    spawnTornadoAt(tx, ty, null);
  } else {
    state.facing = Math.atan2(targets[0].y - state.py, targets[0].x - state.px);
    for (const t of targets) spawnTornadoAt(t.x, t.y, t);
  }
  state.shake = Math.max(state.shake, 1.0);
}

function castPillar() {
  // 火柱：在敌人脚下喷发冲天火柱
  const n = state.skillUp.pillarCount;
  const targets = nearestMobs(state.px, state.py, n, 210);
  if (!targets.length) return false;
  playAnim(state.heroAnim, "fire");
  state.facing = Math.atan2(targets[0].y - state.py, targets[0].x - state.px);
  const dmg = hitDmg(ATK.pillar);
  const speed = 2.4;
  for (const t of targets) {
    spawnFx(flamePillar, t.x, t.y, { height: 110, light: 1.05, scale: 0.72 }, speed);
    skillHits.push({
      delay: 0.55 / speed,
      x: t.x, y: t.y,
      r: 30 * state.stats.range,
      dmg,
      burn: !!state.skillUp.fireTrail,
      shake: 1.5,
    });
  }
  return true;
}

function castMeteor() {
  // 陨石：从天砸落，爆裂并留下灼烧
  const n = state.skillUp.meteorCount;
  const targets = nearestMobs(state.px, state.py, Math.max(4, n * 2), 240);
  if (!targets.length) return false;
  playAnim(state.heroAnim, "fire");
  const picks = shuffle(targets.slice()).slice(0, n);
  state.facing = Math.atan2(picks[0].y - state.py, picks[0].x - state.px);
  const dmg = hitDmg(ATK.meteor);
  const speed = 1.85; // a bit slower so the streak + impact reads clearly
  for (const t of picks) {
    const jx = t.x + rand(-8, 8);
    const jy = t.y + rand(-6, 6);
    spawnFx(meteor, jx, jy, { light: 1.25, scale: 1.22 }, speed);
    skillHits.push({
      delay: 0.62 / speed,
      x: jx, y: jy,
      r: 70 * state.stats.range,
      dmg,
      burn: true,
      shake: 2.2,
    });
  }
  return true;
}

function dropBurnPatch(x, y) {
  // merge into nearby fire so the trail reads as a continuous 火海
  for (const b of burnPatches) {
    if (hypot(b.x - x, b.y - y) < 22) {
      b.life = Math.max(b.life, 3.2);
      b.x = (b.x * 0.6 + x * 0.4);
      b.y = (b.y * 0.6 + y * 0.4);
      return;
    }
  }
  while (burnPatches.length >= MAX_BURNS) burnPatches.shift();

  // ignition flash, then lingering ground blaze (meteor residual style — no woodpile)
  spawnFx(fireRing, x, y, { reach: 26, light: 0.85 }, 5.2);
  const [sx, sy] = worldToScreen(x, y);
  const inst = createFx(groundFire, {
    x: sx, y: sy,
    height: 13,
    light: 1.05,
    seed: (Math.random() * 1e6) | 0,
  });
  burnPatches.push({
    x, y,
    life: 3.6,
    tick: 0,
    r: 22,
    dmg: hitDmg(ATK.tornado) * 0.45,
    inst,
  });
}

function castIce() {
  // 水流：在敌人脚下掀起水花冲击，可多重
  const reach = 220 * state.skillUp.waterRange;
  const pool = [];
  for (const m of mobs) {
    if (m.hp <= 0) continue;
    if (hypot(m.x - state.px, m.y - state.py) <= reach) pool.push(m);
  }
  if (!pool.length) return;
  const n = state.skillUp.waterCount;
  const targets = shuffle(pool).slice(0, n);
  state.facing = Math.atan2(targets[0].y - state.py, targets[0].x - state.px);
  playAnim(state.heroAnim, "ice");
  const R = 42 * state.stats.range * state.skillUp.waterRange;
  const dmg = hitDmg(ATK.ice);
  for (const t of targets) {
    const jx = t.x + rand(-6, 6);
    const jy = t.y + rand(-5, 5);
    spawnFx(waterSplash, jx, jy, { stone: false, light: 1.05 }, 2.8);
    hurtMob(t, dmg, { spark: true });
    for (const m of mobs) {
      if (m.hp <= 0 || m === t) continue;
      if (hypot(m.x - jx, m.y - jy) < R) hurtMob(m, dmg * 0.65, { spark: true });
    }
  }
  state.hitStop = Math.max(state.hitStop, 0.04);
  state.shake = Math.max(state.shake, 1.3);
}

function spawnWhirlAt(wx, wy) {
  const [sx, sy] = worldToScreen(wx, wy);
  const inst = createFx(whirlpool, {
    x: sx, y: sy,
    seed: (Math.random() * 1e6) | 0,
  });
  whirlpools.push({
    x: wx, y: wy,
    life: 3.4 * state.skillUp.whirlLife,
    tick: 0,
    r: 38 * state.stats.range,
    dmg: hitDmg(ATK.whirl),
    inst,
  });
}

function castWhirl() {
  // 漩涡：在敌人脚下张开持续卷吸的涡旋
  const n = state.skillUp.whirlCount;
  const targets = nearestMobs(state.px, state.py, Math.max(4, n * 2), 230);
  if (!targets.length) return false;
  playAnim(state.heroAnim, "ice");
  const picks = shuffle(targets.slice()).slice(0, n);
  state.facing = Math.atan2(picks[0].y - state.py, picks[0].x - state.px);
  for (const t of picks) {
    spawnWhirlAt(t.x + rand(-4, 4), t.y + rand(-3, 3));
  }
  state.shake = Math.max(state.shake, 1.1);
  return true;
}

function castWave() {
  // 海浪拍岸：浪头卷起再砸下，冲击一片
  const n = state.skillUp.waveCount;
  const targets = nearestMobs(state.px, state.py, Math.max(4, n * 2), 240);
  if (!targets.length) return false;
  playAnim(state.heroAnim, "ice");
  const picks = shuffle(targets.slice()).slice(0, n);
  state.facing = Math.atan2(picks[0].y - state.py, picks[0].x - state.px);
  const dmg = hitDmg(ATK.wave);
  const speed = 2.1; // crash ~1.2s in FX → ~0.57s game time
  for (const t of picks) {
    const jx = t.x + rand(-10, 10);
    const jy = t.y + rand(-6, 6);
    spawnFx(waveCrash, jx, jy, { light: 1.05, scale: 0.72 }, speed);
    skillHits.push({
      delay: 1.2 / speed,
      x: jx, y: jy,
      r: 58 * state.stats.range * state.skillUp.waterRange,
      dmg,
      shake: 2.0,
    });
  }
  return true;
}

function castVolt() {
  // 落雷：举手召唤，天雷砸在小怪脚下；可连锁更多目标
  const n = state.skillUp.voltCount;
  const reach = 170 * state.skillUp.voltReach;
  const targets = nearestMobs(state.px, state.py, n, reach);
  if (!targets.length) return;
  playAnim(state.heroAnim, "volt");
  const primary = targets[0];
  state.facing = Math.atan2(primary.y - state.py, primary.x - state.px);
  for (let i = 0; i < targets.length; i++) {
    const m = targets[i];
    // bolt lands ~0.76s in effect time; speed 2.6 → impact ~0.29s later
    spawnFx(lightningStrike, m.x, m.y, { veil: false }, 2.6);
    hurtMob(m, hitDmg(i === 0 ? ATK.volt : ATK.voltChain));
  }
  state.hitStop = Math.max(state.hitStop, 0.06);
  state.shake = Math.max(state.shake, 1.6);
}

function castCloud() {
  // 雷云：在敌人上空驻留，持续落细雷
  const n = state.skillUp.cloudCount;
  const targets = nearestMobs(state.px, state.py, Math.max(4, n * 2), 230);
  if (!targets.length) return false;
  playAnim(state.heroAnim, "volt");
  const picks = shuffle(targets.slice()).slice(0, n);
  state.facing = Math.atan2(picks[0].y - state.py, picks[0].x - state.px);
  for (const t of picks) {
    const x = t.x + rand(-8, 8), y = t.y + rand(-6, 6);
    const [sx, sy] = worldToScreen(x, y);
    const inst = createFx(stormCloud, { x: sx, y: sy, seed: (Math.random() * 1e6) | 0 });
    stormClouds.push({
      x, y,
      life: 4.2,
      tick: 0.2,
      r: 48 * state.stats.range,
      dmg: hitDmg(ATK.cloud),
      inst,
    });
  }
  state.shake = Math.max(state.shake, 1.0);
  return true;
}

function castCoil() {
  // 特斯拉线圈：驻场电击附近敌人
  const n = state.skillUp.coilCount;
  const targets = nearestMobs(state.px, state.py, Math.max(3, n * 2), 200);
  if (!targets.length) return false;
  playAnim(state.heroAnim, "volt");
  const picks = shuffle(targets.slice()).slice(0, n);
  state.facing = Math.atan2(picks[0].y - state.py, picks[0].x - state.px);
  for (const t of picks) {
    const x = t.x + rand(-6, 6), y = t.y + rand(-4, 4);
    const [sx, sy] = worldToScreen(x, y);
    const inst = createFx(teslaCoil, { x: sx, y: sy, seed: (Math.random() * 1e6) | 0 });
    teslaCoils.push({
      x, y,
      life: 5.2,
      tick: 0.15,
      r: 70 * state.stats.range,
      dmg: hitDmg(ATK.coil),
      inst,
    });
  }
  state.shake = Math.max(state.shake, 1.1);
  return true;
}

function castBall() {
  // 球状闪电：追着敌人乱窜电击
  const n = state.skillUp.ballCount;
  const targets = nearestMobs(state.px, state.py, Math.max(4, n * 2), 220);
  if (!targets.length) return false;
  playAnim(state.heroAnim, "volt");
  const picks = shuffle(targets.slice()).slice(0, n);
  state.facing = Math.atan2(picks[0].y - state.py, picks[0].x - state.px);
  for (const t of picks) {
    const x = state.px + rand(-10, 10), y = state.py + rand(-8, 8);
    const [sx, sy] = worldToScreen(x, y);
    const inst = createFx(ballLightning, { x: sx, y: sy, seed: (Math.random() * 1e6) | 0 });
    ballOrbs.push({
      x, y,
      life: 3.6 * state.skillUp.ballLife,
      tick: 0,
      r: 22,
      dmg: hitDmg(ATK.ball),
      target: t,
      inst,
    });
  }
  state.shake = Math.max(state.shake, 0.9);
  return true;
}

/** Place arcane-beam origin so local hand (BEAM_HX, BEAM_HY) sits on the muzzle. */
function beamOriginAt(mx, my, ang) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  return [
    mx - ca * BEAM_HX + sa * BEAM_HY,
    my - sa * BEAM_HX - ca * BEAM_HY,
  ];
}

function pickLaserTargets(count, reach) {
  const list = nearestMobs(state.px, state.py, Math.max(8, count * 3), reach);
  return list.slice(0, count);
}

/** Prefer a living mob not already claimed by another laser. */
function retargetLaser(self, reach) {
  const taken = new Set();
  for (const L of lasers) {
    if (L === self || !L.target || L.target.hp <= 0) continue;
    taken.add(L.target);
  }
  let best = null, bd = reach * reach;
  for (const m of mobs) {
    if (m.hp <= 0 || taken.has(m)) continue;
    const d = (m.x - state.px) ** 2 + (m.y - state.py) ** 2;
    if (d < bd) { bd = d; best = m; }
  }
  return best || nearestMob(state.px, state.py, reach);
}

function spawnLaserAt(t, life) {
  const ang = Math.atan2(t.y - state.py, t.x - state.px);
  const pose = aimGun(POSE_AIM, ang, false);
  const [mx, my] = muzzleOf(pose, state.px, state.py, facingFlip(ang));
  const dist = Math.max(12, hypot(t.x - mx, t.y - my));
  const [ox, oy] = beamOriginAt(mx, my, ang);
  const [sx, sy] = worldToScreen(ox, oy);
  const inst = createFx(arcaneBeam, {
    x: sx, y: sy, angle: ang,
    width: 2.2, length: dist, light: 0.85,
    seed: (Math.random() * 1e6) | 0,
  });
  lasers.push({
    inst,
    target: t,
    life,
    tick: 0,
    boomAcc: 0,
    tickEvery: 0.1,
    dmg: hitDmg(ATK.boom),
    wx: ox, wy: oy, ang,
  });
  hurtMob(t, hitDmg(ATK.boom) * 0.4, { spark: true });
}

function castBoom() {
  // 奥术激光：可多重；命中点可周期性爆炸；击杀后换目标
  const reach = 260 * state.stats.range;
  const n = state.skillUp.laserCount;
  const targets = pickLaserTargets(n, reach);
  if (!targets.length) return;
  state.facing = Math.atan2(targets[0].y - state.py, targets[0].x - state.px);
  playAnim(state.heroAnim, "boom");
  const life = 1.25 + Math.min(0.6, (state.stats.range - 1) * 0.4);
  lasers.length = 0;
  for (const t of targets) spawnLaserAt(t, life);
  state.hitStop = Math.max(state.hitStop, 0.04);
  state.shake = Math.max(state.shake, 1.2);
}

function laserTipBoom(tx, ty) {
  spawnFx(smallBoom, tx, ty, { size: 0.38, light: 0.9 }, 3.6);
  const R = 28 * state.stats.range;
  const dmg = hitDmg(ATK.boomSplash);
  for (const m of mobs) {
    if (m.hp <= 0) continue;
    if (hypot(m.x - tx, m.y - ty) < R + (m.r || 6)) hurtMob(m, dmg, { spark: true });
  }
}

function updateLasers(dt) {
  const reach = 280 * state.stats.range;
  let primaryFacing = null;
  for (const L of lasers) {
    L.life -= dt;
    if (L.life <= 0) continue;

    if (!L.target || L.target.hp <= 0 || hypot(L.target.x - state.px, L.target.y - state.py) > reach) {
      const next = retargetLaser(L, reach);
      if (!next) {
        L.life = 0;
        continue;
      }
      L.target = next;
      L.tick = 0;
      state.shake = Math.max(state.shake, 0.5);
    }

    const t = L.target;
    const ang = Math.atan2(t.y - state.py, t.x - state.px);
    if (primaryFacing == null) primaryFacing = ang;
    const pose = aimGun(POSE_AIM, ang, false);
    const [mx, my] = muzzleOf(pose, state.px, state.py, facingFlip(ang));
    const dist = Math.max(10, hypot(t.x - mx, t.y - my));
    const [ox, oy] = beamOriginAt(mx, my, ang);
    L.wx = ox; L.wy = oy; L.ang = ang;
    L.inst.options.angle = ang;
    L.inst.options.length = dist;
    L.inst.update(dt * 2.6);

    L.tick -= dt;
    if (L.tick <= 0) {
      L.tick = L.tickEvery;
      hurtMob(t, L.dmg * 0.32, { spark: true });
    }
    if (state.skillUp.laserBoom) {
      L.boomAcc = (L.boomAcc || 0) + dt;
      if (L.boomAcc >= 0.55) {
        L.boomAcc = 0;
        laserTipBoom(t.x, t.y);
      }
    }
  }
  if (primaryFacing != null) state.facing = primaryFacing;
  for (let i = lasers.length - 1; i >= 0; i--) {
    if (lasers[i].life <= 0) lasers.splice(i, 1);
  }
}

function begin() {
  $("#title").hidden = true;
  $("#over").hidden = true;
  $("#levelup").hidden = true;
  $("#pause").hidden = true;
  $("#fxlab").hidden = true;
  $("#hud").hidden = false;
  $("#pause-fab").hidden = true;
  resetRun();
  syncHud();
  openLevelUp({ starter: true });
}

function pauseGame() {
  if (state.mode !== "play" || state.paused) return;
  state.paused = true;
  state.mode = "pause";
  stickEnd();
  keys.clear();
  $("#pause").hidden = false;
  $("#stick").hidden = true;
  $("#pause-fab").hidden = true;
  syncSkillDock();
}

function resumeGame() {
  if (state.mode !== "pause") return;
  $("#pause").hidden = true;
  $("#pause-fab").hidden = false;
  state.paused = false;
  state.mode = "play";
  syncSkillDock(true);
}

function quitToTitle() {
  $("#pause").hidden = true;
  $("#over").hidden = true;
  $("#levelup").hidden = true;
  $("#fxlab").hidden = true;
  $("#hud").hidden = true;
  $("#stick").hidden = true;
  $("#pause-fab").hidden = true;
  $("#title").hidden = false;
  state.mode = "title";
  state.paused = false;
  stickEnd();
  keys.clear();
  syncMetaUi();
  syncSkillDock();
}

function gameOver() {
  state.mode = "over";
  state.paused = true;
  meta.coins += state.coinsEarned;
  const isBest = state.score > meta.best;
  if (isBest) meta.best = state.score | 0;
  saveMeta();
  $("#final-score").textContent = String(state.score | 0);
  $("#over-sub").textContent = `等级 ${state.level} · 波次 ${state.wave} · ${state.time | 0}s`;
  $("#earned").textContent = String(state.coinsEarned);
  $("#new-record").hidden = !isBest;
  $("#pause").hidden = true;
  $("#over").hidden = false;
  $("#stick").hidden = true;
  $("#pause-fab").hidden = true;
  syncMetaUi();
  syncSkillDock();
}

function readMoveInput() {
  let mx = 0, my = 0;
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) mx -= 1;
  if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) mx += 1;
  if (keys.has("ArrowUp") || keys.has("w") || keys.has("W")) my -= 1;
  if (keys.has("ArrowDown") || keys.has("s") || keys.has("S")) my += 1;
  const keyMove = mx !== 0 || my !== 0;
  // keyboard wins while held; otherwise use floating stick
  if (!keyMove && stick.active) {
    mx = stick.dx;
    my = stick.dy;
  }
  const len = hypot(mx, my);
  if (len > 1e-3) { mx /= len; my /= len; }
  else { mx = 0; my = 0; }
  state.moveX = mx;
  state.moveY = my;
}

function update(dt) {
  // keep level-up flourish / banners alive while cards are open
  if (state.mode === "levelup") {
    if (state.bannerT > 0) {
      state.bannerT -= dt;
      if (state.bannerT <= 0) $("#banner").hidden = true;
    }
    if (state.flashT > 0) {
      state.flashT -= dt;
      if (state.flashT <= 0) $("#flash").hidden = true;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 8);
    for (const f of fxList) {
      const [sx, sy] = worldToScreen(f.wx, f.wy);
      f.inst.options.x = sx;
      f.inst.options.y = sy;
      f.inst.update(dt * f.speed);
      f.life -= dt;
    }
    for (let i = fxList.length - 1; i >= 0; i--) {
      if (fxList[i].life <= 0 || fxList[i].inst.done?.()) fxList.splice(i, 1);
    }
    return;
  }

  if (state.mode !== "play" || state.paused) return;

  if (state.hitStop > 0) {
    state.hitStop -= dt;
    for (const f of fxList) {
      f.inst.update(dt * 0.15 * f.speed);
      f.life -= dt * 0.15;
    }
    for (let i = fxList.length - 1; i >= 0; i--) if (fxList[i].life <= 0 || fxList[i].inst.done?.()) fxList.splice(i, 1);
    // 激光仍贴手/贴怪，伤害放慢
    updateLasers(dt * 0.4);
    return;
  }

  state.time += dt;
  if (state.iFrames > 0) state.iFrames -= dt;
  if (state.bannerT > 0) {
    state.bannerT -= dt;
    if (state.bannerT <= 0) $("#banner").hidden = true;
  }
  if (state.flashT > 0) {
    state.flashT -= dt;
    if (state.flashT <= 0) $("#flash").hidden = true;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 8);

  readMoveInput();
  const spd = 78 * state.stats.move;
  state.px = clamp(state.px + state.moveX * spd * dt, 12, MAP - 12);
  state.py = clamp(state.py + state.moveY * spd * dt, 12, MAP - 12);
  state.moving = !!(state.moveX || state.moveY);
  if (state.moving) state.walkT += dt * (7.5 + state.stats.move * 1.5);
  // face the nearest threat while fighting; only face move when nothing to shoot
  {
    const foe = nearestMob(state.px, state.py, 200);
    if (foe) state.facing = Math.atan2(foe.y - state.py, foe.x - state.px);
    else if (state.moving) state.facing = Math.atan2(state.moveY, state.moveX);
  }
  tickAnim(state.heroAnim, dt);

  // camera follow
  const tx = state.px - VW / 2, ty = state.py - VH / 2;
  state.camX += (tx - state.camX) * Math.min(1, 8 * dt);
  state.camY += (ty - state.camY) * Math.min(1, 8 * dt);
  state.camX = clamp(state.camX, 0, MAP - VW);
  state.camY = clamp(state.camY, 0, MAP - VH);

  // waves / spawn
  state.waveAcc += dt;
  if (state.waveAcc > 16) {
    state.waveAcc = 0;
    state.wave += 1;
    if (state.wave % 10 === 0) {
      spawnBoss();
      showBanner(`超级Boss · 波次 ${state.wave}`);
    } else {
      showBanner(`波次 ${state.wave}`);
    }
    // wave burst — dump a big pack each wave
    const burst = 14 + Math.min(22, state.wave | 0);
    for (let i = 0; i < burst; i++) spawnMob();
    syncHud();
  }
  // keep the field swarming from wave 1
  const alive = mobs.filter((m) => m.hp > 0).length;
  const softCap = 85 + state.wave * 6.5;
  if (alive < softCap) {
    const spawnRate = 4.2 + state.wave * 0.45;
    state.spawnAcc += dt * spawnRate;
    while (state.spawnAcc >= 1 && mobs.filter((m) => m.hp > 0).length < softCap) {
      state.spawnAcc -= 1;
      spawnMob();
      if (Math.random() < 0.45 + state.wave * 0.02) spawnMob();
      if (state.wave >= 3 && Math.random() < 0.35) spawnMob();
    }
  } else {
    state.spawnAcc = 0;
  }

  // 元素普攻：火焰吐息 / 水枪 / 连锁闪电
  if (state.element) {
    updateBasicAttack(dt);
  } else {
    stopBasicBeam();
  }

  if (state.skills.fire) {
    state.fireCd -= dt;
    if (state.fireCd <= 0) {
      castFire();
      state.fireCdMax = SKILL_CD.fire / (0.9 + state.stats.shotRate * 0.08);
      state.fireCd = state.fireCdMax;
    }
  }
  if (state.skills.pillar) {
    state.pillarCd -= dt;
    if (state.pillarCd <= 0) {
      if (castPillar()) {
        state.pillarCdMax = SKILL_CD.pillar / (0.9 + state.stats.shotRate * 0.06);
        state.pillarCd = state.pillarCdMax;
      } else {
        state.pillarCd = 0.35;
      }
    }
  }
  if (state.skills.meteor) {
    state.meteorCd -= dt;
    if (state.meteorCd <= 0) {
      if (castMeteor()) {
        state.meteorCdMax = SKILL_CD.meteor / (0.9 + state.stats.shotRate * 0.05);
        state.meteorCd = state.meteorCdMax;
      } else {
        state.meteorCd = 0.4;
      }
    }
  }
  queueSkillHits(dt);
  if (state.skills.ice) {
    state.iceCd -= dt;
    if (state.iceCd <= 0) {
      const any = nearestMob(state.px, state.py, 220 * state.skillUp.waterRange);
      if (any) {
        castIce();
        state.iceCdMax = SKILL_CD.ice * state.skillUp.waterCd;
        state.iceCd = state.iceCdMax;
      }
    }
  }
  if (state.skills.whirl) {
    state.whirlCd -= dt;
    if (state.whirlCd <= 0) {
      if (castWhirl()) {
        state.whirlCdMax = SKILL_CD.whirl * state.skillUp.waterCd;
        state.whirlCd = state.whirlCdMax;
      } else {
        state.whirlCd = 0.4;
      }
    }
  }
  if (state.skills.wave) {
    state.waveCd -= dt;
    if (state.waveCd <= 0) {
      if (castWave()) {
        state.waveCdMax = SKILL_CD.wave * state.skillUp.waterCd;
        state.waveCd = state.waveCdMax;
      } else {
        state.waveCd = 0.45;
      }
    }
  }
  if (state.skills.volt) {
    state.voltCd -= dt;
    if (state.voltCd <= 0) {
      castVolt();
      state.voltCdMax = (SKILL_CD.volt * state.skillUp.voltCd) / (0.92 + state.stats.shotRate * 0.06);
      state.voltCd = state.voltCdMax;
    }
  }
  if (state.skills.cloud) {
    state.cloudCd -= dt;
    if (state.cloudCd <= 0) {
      if (castCloud()) {
        state.cloudCdMax = SKILL_CD.cloud * state.skillUp.voltCd;
        state.cloudCd = state.cloudCdMax;
      } else {
        state.cloudCd = 0.45;
      }
    }
  }
  if (state.skills.coil) {
    state.coilCd -= dt;
    if (state.coilCd <= 0) {
      if (castCoil()) {
        state.coilCdMax = SKILL_CD.coil * state.skillUp.voltCd;
        state.coilCd = state.coilCdMax;
      } else {
        state.coilCd = 0.5;
      }
    }
  }
  if (state.skills.ball) {
    state.ballCd -= dt;
    if (state.ballCd <= 0) {
      if (castBall()) {
        state.ballCdMax = SKILL_CD.ball * state.skillUp.voltCd;
        state.ballCd = state.ballCdMax;
      } else {
        state.ballCd = 0.4;
      }
    }
  }
  if ((state.time * 10 | 0) !== ((state.time - dt) * 10 | 0)) syncSkillDock();

  updateLasers(dt);

  // pistol tracers (gallery bullet-tracer), same angle as fired — no mid-air retarget fan
  for (const b of bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.inst) {
      const [sx, sy] = worldToScreen(b.x, b.y);
      b.inst.options.x = sx;
      b.inst.options.y = sy;
      b.inst.options.angle = b.ang;
      b.inst.update(dt * 3.5);
    }
  }
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > MAP || b.y > MAP) { bullets.splice(i, 1); continue; }
    let dead = false;
    for (const m of mobs) {
      if (m.hp <= 0) continue;
      if (b.hitSet && b.hitSet.has(m)) continue;
      if (hypot(m.x - b.x, m.y - b.y) < m.r + 4) {
        const killed = hurtMob(m, b.dmg);
        if (killed && state.stats.killBoom) shotKillBoom(m.x, m.y);
        if ((b.pierceLeft | 0) <= 0) {
          dead = true;
          break;
        }
        b.pierceLeft -= 1;
        if (!b.hitSet) b.hitSet = new Set();
        b.hitSet.add(m);
      }
    }
    if (dead) bullets.splice(i, 1);
  }

  // fire tornados — linger, soft-chase, optional burn trail
  for (const tw of tornados) {
    tw.life -= dt;
    tw.tick -= dt;
    const ox = tw.x, oy = tw.y;
    if (!tw.target || tw.target.hp <= 0) tw.target = nearestMob(tw.x, tw.y, 140);
    if (tw.target) {
      const dx = tw.target.x - tw.x, dy = tw.target.y - tw.y;
      const d = Math.hypot(dx, dy) || 1;
      tw.x += (dx / d) * 38 * dt;
      tw.y += (dy / d) * 38 * dt;
    }
    if (state.skillUp.fireTrail) {
      tw.trailAcc = (tw.trailAcc || 0) + hypot(tw.x - ox, tw.y - oy);
      if (tw.trailAcc >= 20) {
        tw.trailAcc = 0;
        dropBurnPatch(tw.x + rand(-3, 3), tw.y + rand(-2, 2));
      }
    }
    const [sx, sy] = worldToScreen(tw.x, tw.y);
    tw.inst.options.x = sx;
    tw.inst.options.y = sy;
    tw.inst.update(dt);
    if (tw.tick <= 0) {
      tw.tick = 0.22;
      for (const m of mobs) {
        if (m.hp <= 0) continue;
        if (hypot(m.x - tw.x, m.y - tw.y) < m.r + tw.r) {
          hurtMob(m, tw.dmg);
        }
      }
    }
  }
  for (let i = tornados.length - 1; i >= 0; i--) {
    if (tornados[i].life <= 0) tornados.splice(i, 1);
  }

  // burn patches left by tornado trails — ground fire scorch
  for (const b of burnPatches) {
    b.life -= dt;
    b.tick -= dt;
    if (b.inst) {
      const fade = Math.max(0.25, Math.min(1, b.life / 1.2));
      b.inst.options.light = 0.45 + 0.65 * fade;
      b.inst.update(dt * 2.4);
    }
    if (b.tick <= 0) {
      b.tick = 0.26;
      for (const m of mobs) {
        if (m.hp <= 0) continue;
        if (hypot(m.x - b.x, m.y - b.y) < b.r + (m.r || 6)) hurtMob(m, b.dmg);
      }
    }
  }
  for (let i = burnPatches.length - 1; i >= 0; i--) {
    if (burnPatches[i].life <= 0) burnPatches.splice(i, 1);
  }

  // water whirlpools — linger, pull + tick damage
  for (const w of whirlpools) {
    w.life -= dt;
    w.tick -= dt;
    const [sx, sy] = worldToScreen(w.x, w.y);
    w.inst.options.x = sx;
    w.inst.options.y = sy;
    w.inst.update(dt);
    for (const m of mobs) {
      if (m.hp <= 0) continue;
      const dx = w.x - m.x, dy = w.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < w.r + (m.r || 6) + 18) {
        const pull = Math.min(1, (w.r + 18) / d) * 52 * dt;
        m.x += (dx / d) * pull;
        m.y += (dy / d) * pull;
      }
    }
    if (w.tick <= 0) {
      w.tick = 0.2;
      for (const m of mobs) {
        if (m.hp <= 0) continue;
        if (hypot(m.x - w.x, m.y - w.y) < w.r + (m.r || 6)) {
          hurtMob(m, w.dmg);
        }
      }
    }
  }
  for (let i = whirlpools.length - 1; i >= 0; i--) {
    if (whirlpools[i].life <= 0) whirlpools.splice(i, 1);
  }

  // storm clouds — linger overhead, periodic zap
  for (const c of stormClouds) {
    c.life -= dt;
    c.tick -= dt;
    const [sx, sy] = worldToScreen(c.x, c.y);
    c.inst.options.x = sx;
    c.inst.options.y = sy;
    c.inst.update(dt);
    if (c.tick <= 0) {
      c.tick = 0.38;
      let struck = false;
      for (const m of mobs) {
        if (m.hp <= 0) continue;
        if (hypot(m.x - c.x, m.y - c.y) < c.r + (m.r || 6)) {
          hurtMob(m, c.dmg, { spark: true });
          if (!struck) {
            spawnFx(zapHit, m.x, m.y, { light: 0.75 }, 4.0);
            struck = true;
          }
        }
      }
    }
  }
  for (let i = stormClouds.length - 1; i >= 0; i--) {
    if (stormClouds[i].life <= 0) stormClouds.splice(i, 1);
  }

  // tesla coils — tower zap nearby
  for (const c of teslaCoils) {
    c.life -= dt;
    c.tick -= dt;
    const [sx, sy] = worldToScreen(c.x, c.y);
    c.inst.options.x = sx;
    c.inst.options.y = sy;
    c.inst.update(dt);
    if (c.tick <= 0) {
      c.tick = 0.28;
      const foes = nearestMobs(c.x, c.y, 3, c.r);
      for (const m of foes) {
        hurtMob(m, c.dmg, { spark: true });
        spawnFx(zapHit, m.x, m.y, { light: 0.7 }, 4.2);
      }
    }
  }
  for (let i = teslaCoils.length - 1; i >= 0; i--) {
    if (teslaCoils[i].life <= 0) teslaCoils.splice(i, 1);
  }

  // ball lightning — soft-chase + tick
  for (const b of ballOrbs) {
    b.life -= dt;
    b.tick -= dt;
    if (!b.target || b.target.hp <= 0) b.target = nearestMob(b.x, b.y, 160);
    if (b.target) {
      const dx = b.target.x - b.x, dy = b.target.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      b.x += (dx / d) * 70 * dt;
      b.y += (dy / d) * 70 * dt;
    }
    const [sx, sy] = worldToScreen(b.x, b.y);
    b.inst.options.x = sx;
    b.inst.options.y = sy;
    b.inst.update(dt);
    if (b.tick <= 0) {
      b.tick = 0.2;
      for (const m of mobs) {
        if (m.hp <= 0) continue;
        if (hypot(m.x - b.x, m.y - b.y) < b.r + (m.r || 6)) {
          hurtMob(m, b.dmg, { spark: true });
        }
      }
    }
  }
  for (let i = ballOrbs.length - 1; i >= 0; i--) {
    if (ballOrbs[i].life <= 0) ballOrbs.splice(i, 1);
  }

  updateChainArcs(dt);

  for (const m of muzzleFlashes) m.life -= dt;
  for (let i = muzzleFlashes.length - 1; i >= 0; i--) if (muzzleFlashes[i].life <= 0) muzzleFlashes.splice(i, 1);

  for (const d of dmgNums) {
    d.life -= dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 55 * dt; // soft settle
    d.vx *= Math.max(0, 1 - 3 * dt);
  }
  for (let i = dmgNums.length - 1; i >= 0; i--) if (dmgNums[i].life <= 0) dmgNums.splice(i, 1);

  // mobs chase player + animate critter loops
  for (const m of mobs) {
    if (m.hp <= 0) continue;
    if (m.flash > 0) m.flash -= dt;
    if (m.slow > 0) m.slow -= dt;
    const mul = m.slow > 0 ? 0.35 : 1;
    const dx = state.px - m.x, dy = state.py - m.y;
    const d = hypot(dx, dy) || 1;
    m.x += (dx / d) * m.spd * mul * dt;
    m.y += (dy / d) * m.spd * mul * dt;
    m.fx?.update(dt);
    if (d < m.r + 7) hurtPlayer(m.boss ? 28 : m.elite ? 14 : 8);
  }
  for (let i = mobs.length - 1; i >= 0; i--) if (mobs[i].hp <= 0) mobs.splice(i, 1);

  // gems — never expire; stay on the map until picked up
  for (const g of gems) {
    if (g.got) continue;
    const dx = state.px - g.x, dy = state.py - g.y;
    const d = hypot(dx, dy);
    if (d < state.stats.magnet) {
      const pull = 160 * dt;
      g.x += (dx / Math.max(1, d)) * pull;
      g.y += (dy / Math.max(1, d)) * pull;
    }
    if (d < 10) {
      g.got = true;
      addXp(g.v);
    }
  }
  for (let i = gems.length - 1; i >= 0; i--) if (gems[i].got) gems.splice(i, 1);

  // keep fx screen-anchored to world points
  for (const f of fxList) {
    const [sx, sy] = worldToScreen(f.wx, f.wy);
    f.inst.options.x = sx;
    f.inst.options.y = sy;
    f.inst.update(dt * f.speed);
    f.life -= dt;
  }
  for (let i = fxList.length - 1; i >= 0; i--) {
    if (fxList[i].life <= 0 || fxList[i].inst.done?.()) fxList.splice(i, 1);
  }

  if ((state.time * 4 | 0) !== ((state.time - dt) * 4 | 0)) syncHud();
}

function px(f, x, y, c, lit) {
  const ix = x | 0, iy = y | 0;
  if (ix < 0 || iy < 0 || ix >= f.w || iy >= f.h) return;
  f.color[iy * f.w + ix] = c;
  if (lit) f.light[iy * f.w + ix] = lit;
}

/** Draw a gallery FX into the view at hero scale (nearest-neighbour shrink). */
function drawFxScaled(f, inst, sx, sy, scale = FX_SCALE_FX, oy = FX_OY, ox = FX_OX) {
  clearFrame(FX_SCRATCH);
  const savedX = inst.options.x, savedY = inst.options.y;
  inst.options.x = ox;
  inst.options.y = oy;
  inst.draw(FX_SCRATCH, "back");
  inst.draw(FX_SCRATCH, "front");
  inst.options.x = savedX;
  inst.options.y = savedY;

  const inv = 1 / scale;
  const dw = (FX_SCRATCH.w * scale) | 0;
  const dh = (FX_SCRATCH.h * scale) | 0;
  const dx0 = (sx - ox * scale) | 0;
  const dy0 = (sy - oy * scale) | 0;
  const FW = f.w, FH = f.h;
  for (let y = 0; y < dh; y++) {
    const sy0 = Math.min(FX_SCRATCH.h - 1, (y * inv) | 0);
    for (let x = 0; x < dw; x++) {
      const sx0 = Math.min(FX_SCRATCH.w - 1, (x * inv) | 0);
      const i = sy0 * FX_SCRATCH.w + sx0;
      const c = FX_SCRATCH.color[i];
      const lit = FX_SCRATCH.light[i];
      if (!c && !lit) continue;
      const dx = dx0 + x, dy = dy0 + y;
      if (dx < 0 || dy < 0 || dx >= FW || dy >= FH) continue;
      const di = dy * FW + dx;
      if (c) {
        const ca = c >>> 24;
        if (ca >= 250) f.color[di] = c;
        else if (ca > 0) {
          // soft veil / smoke: blend over the playfield instead of stamping opaque black
          const d = f.color[di], a = ca / 255, ia = 1 - a;
          const r = ((c & 255) * a + (d & 255) * ia) | 0;
          const g = (((c >>> 8) & 255) * a + ((d >>> 8) & 255) * ia) | 0;
          const b = (((c >>> 16) & 255) * a + ((d >>> 16) & 255) * ia) | 0;
          f.color[di] = (255 << 24) | (b << 16) | (g << 8) | r;
        }
      }
      if (lit) {
        const cur = f.light[di];
        if (!cur) f.light[di] = lit;
        else {
          const r = Math.min(255, (cur & 255) + (lit & 255));
          const g = Math.min(255, ((cur >>> 8) & 255) + ((lit >>> 8) & 255));
          const b = Math.min(255, ((cur >>> 16) & 255) + ((lit >>> 16) & 255));
          f.light[di] = (255 << 24) | (b << 16) | (g << 8) | r;
        }
      }
    }
  }
}

function paintDmgText(f, str, x, y, fill, outline, scale = 1) {
  const F = FONTS.mini;
  const w = textWidth(str, "mini") * scale;
  const ox = (x - w / 2) | 0;
  const oy = y | 0;
  const plot = (ink) => {
    let cx = 0;
    for (const ch of str) {
      const g = F.glyphs[ch] ?? F.glyphs[ch.toUpperCase()];
      if (!g) { cx += F.space + F.gap; continue; }
      for (let r = 0; r < F.h; r++) {
        const row = g.rows[r];
        for (let c = 0; c < g.w; c++) {
          if (!row[c]) continue;
          for (let dy = 0; dy < scale; dy++) {
            for (let dx = 0; dx < scale; dx++) {
              const px0 = ox + (cx + c) * scale + dx;
              const py0 = oy + r * scale + dy;
              if (ink) px(f, px0, py0, fill);
              else {
                px(f, px0 - 1, py0, outline);
                px(f, px0 + 1, py0, outline);
                px(f, px0, py0 - 1, outline);
                px(f, px0, py0 + 1, outline);
              }
            }
          }
        }
      }
      cx += g.w + F.gap;
    }
  };
  plot(false);
  plot(true);
}

function drawDmgNums(f) {
  for (const d of dmgNums) {
    const [sx, sy] = worldToScreen(d.x, d.y);
    const fade = d.life / d.max;
    if (fade < 0.15 && ((fade * 40) | 0) % 2 === 0) continue; // blink out
    const fill = d.big ? 0xff40c8ff : 0xffe8f4ff;
    const outline = 0xff18101c;
    paintDmgText(f, d.text, sx, sy, fill, outline, d.big ? 2 : 1);
  }
}

function drawTopHero(f, sx, sy, ang, blink) {
  if (blink && ((state.iFrames * 20) | 0) % 2 === 0) return;
  const flip = facingFlip(ang);
  const pose = poseOf(state.heroAnim, {
    idleT: state.time,
    moving: state.moving,
    walkT: state.walkT,
    aimAng: ang,
  });
  paintPose(f, sx, sy + HERO_FOOT, flip, pose);
}

function drawMob(f, m) {
  const [sx, sy] = worldToScreen(m.x, m.y);
  const sc = m.scale || MOB_SCALE;
  const dw = (m.fw * sc) | 0;
  const dh = (m.fh * sc) | 0;
  if (sx < -dw || sy < -dh || sx > VW + dw || sy > VH + dh) return;

  // paint critter into scratch at its native size, then nearest-neighbour scale into the view
  clearFrame(MOB_SCRATCH);
  m.fx.options.x = m.fox;
  m.fx.options.y = m.foy;
  m.fx.draw(MOB_SCRATCH, "back");
  m.fx.draw(MOB_SCRATCH, "front");

  const ox = (sx - m.fox * sc) | 0;
  const oy = (sy - m.foy * sc) | 0;
  const flash = m.flash > 0;
  const inv = 1 / sc;
  for (let y = 0; y < dh; y++) {
    const sy0 = Math.min(MOB_SCRATCH.h - 1, (y * inv) | 0);
    for (let x = 0; x < dw; x++) {
      const sx0 = Math.min(MOB_SCRATCH.w - 1, (x * inv) | 0);
      const c = MOB_SCRATCH.color[sy0 * MOB_SCRATCH.w + sx0];
      if (!c) continue;
      const dx = ox + x, dy = oy + y;
      if (dx < 0 || dy < 0 || dx >= VW || dy >= VH) continue;
      f.color[dy * VW + dx] = flash ? 0xffffffff : c;
      const lit = MOB_SCRATCH.light[sy0 * MOB_SCRATCH.w + sx0];
      if (lit) f.light[dy * VW + dx] = lit;
    }
  }

  // HP bar: always on for bosses (big), otherwise only when damaged
  if (m.boss || m.hp < m.maxHp) {
    const barW = m.boss ? 40 : Math.max(8, (m.r * 2) | 0);
    const barH = m.boss ? 2 : 1;
    const filled = Math.max(1, (barW * m.hp / m.maxHp) | 0);
    const bx = (sx - barW / 2) | 0;
    const by = (oy - (m.boss ? 8 : 3)) | 0;
    const fill = m.boss ? 0xff3060ff : 0xff4060ff;
    const empty = 0xff201018;
    const rim = 0xffe8d080;
    if (m.boss) {
      for (let i = -1; i <= barW; i++) {
        px(f, bx + i, by - 1, rim);
        px(f, bx + i, by + barH, rim);
      }
      for (let h = 0; h < barH; h++) {
        px(f, bx - 1, by + h, rim);
        px(f, bx + barW, by + h, rim);
      }
    }
    for (let h = 0; h < barH; h++) {
      for (let i = 0; i < barW; i++) px(f, bx + i, by + h, i < filled ? fill : empty);
    }
  }
}

function render() {
  const f = clearFrame(frame);
  const camX = state.camX | 0, camY = state.camY | 0;

  // stone brick arena
  for (let y = 0; y < VH; y++) {
    for (let x = 0; x < VW; x++) {
      f.color[y * VW + x] = groundColor(x + camX, y + camY);
    }
  }

  // 火海：地面灼烧火焰（角色下面）
  for (const b of burnPatches) {
    if (!b.inst) continue;
    const [sx, sy] = worldToScreen(b.x, b.y);
    drawFxScaled(f, b.inst, sx, sy, FX_SCALE_BURN);
  }

  // 漩涡：地面涡旋（角色下面）
  for (const w of whirlpools) {
    if (!w.inst) continue;
    const [sx, sy] = worldToScreen(w.x, w.y);
    drawFxScaled(f, w.inst, sx, sy, FX_SCALE_WHIRL);
  }

  // 雷云 / 线圈 / 球闪（地面层）
  for (const c of stormClouds) {
    if (!c.inst) continue;
    const [sx, sy] = worldToScreen(c.x, c.y);
    drawFxScaled(f, c.inst, sx, sy, FX_SCALE_CLOUD);
  }
  for (const c of teslaCoils) {
    if (!c.inst) continue;
    const [sx, sy] = worldToScreen(c.x, c.y);
    drawFxScaled(f, c.inst, sx, sy, FX_SCALE_COIL);
  }
  for (const b of ballOrbs) {
    if (!b.inst) continue;
    const [sx, sy] = worldToScreen(b.x, b.y);
    drawFxScaled(f, b.inst, sx, sy, FX_SCALE_BALL);
  }

  // gems
  for (const g of gems) {
    const [sx, sy] = worldToScreen(g.x, g.y);
    px(f, sx, sy, 0xff7ad7ff, 0xff4060a0);
    px(f, sx, sy - 1, 0xffc8f0ff);
  }

  // mobs
  for (const m of mobs) if (m.hp > 0) drawMob(f, m);

  // player (under breath / tracers)
  {
    const [sx, sy] = worldToScreen(state.px, state.py);
    drawTopHero(f, sx, sy, state.facing, state.iFrames > 0);
  }

  // elemental basic breath / water gun — centered scratch so aiming up/left doesn't clip
  if (basicBeam?.inst) {
    const conf = BASIC_ATK[basicBeam.element];
    const [sx, sy] = worldToScreen(basicBeam.mx, basicBeam.my);
    basicBeam.inst.options.angle = basicBeam.ang;
    drawFxScaled(f, basicBeam.inst, sx, sy, conf?.scale || FX_SCALE_BREATH, BEAM_OY, BEAM_OX);
  }

  // 连锁闪电：电弧钉在真实目标上（手 → 怪1 → 怪2…）
  drawChainArcs(f);

  // tiny muzzle flash (2–3 px)
  for (const m of muzzleFlashes) {
    const [sx, sy] = worldToScreen(m.x, m.y);
    const ca = Math.cos(m.ang || 0), sa = Math.sin(m.ang || 0);
    px(f, sx, sy, 0xffffffff, 0xff60a0ff);
    px(f, sx + ca, sy + sa, 0xffc8e8ff, 0xff4060c0);
  }

  // short gallery tracers (shrunk)
  for (const b of bullets) {
    if (!b.inst) continue;
    const [sx, sy] = worldToScreen(b.x, b.y);
    b.inst.options.angle = b.ang;
    drawFxScaled(f, b.inst, sx, sy, FX_SCALE_BULLET, 130);
  }

  // fire tornados (shrunk)
  for (const tw of tornados) {
    const [sx, sy] = worldToScreen(tw.x, tw.y);
    drawFxScaled(f, tw.inst, sx, sy, FX_SCALE_TORNADO);
  }

  for (const fx of fxList) {
    const [sx, sy] = worldToScreen(fx.wx, fx.wy);
    if (fx.direct) {
      fx.inst.options.x = sx;
      fx.inst.options.y = sy;
      if (fx.ang != null) fx.inst.options.angle = fx.ang;
      fx.inst.draw(f, "back");
      fx.inst.draw(f, "front");
    } else {
      drawFxScaled(f, fx.inst, sx, sy, fx.scale || FX_SCALE_FX);
    }
  }

  // 奥术激光（跟手 + 钉怪）
  for (const L of lasers) {
    const [sx, sy] = worldToScreen(L.wx, L.wy);
    L.inst.options.x = sx;
    L.inst.options.y = sy;
    L.inst.options.angle = L.ang;
    L.inst.draw(f, "back");
    L.inst.draw(f, "front");
  }

  // damage numbers on top of everything
  drawDmgNums(f);

  composite(f, img.data, null);
  const sh = state.shake;
  const ox = sh ? ((Math.random() - 0.5) * sh) | 0 : 0;
  const oy = sh ? ((Math.random() - 0.5) * sh) | 0 : 0;
  if (ox || oy) ctx.clearRect(0, 0, VW, VH);
  ctx.putImageData(img, ox, oy);
}

// —— input: keyboard + floating virtual stick ——
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" || e.key === "p" || e.key === "P") {
    e.preventDefault();
    if (state.mode === "play" && !state.paused) pauseGame();
    else if (state.mode === "pause") resumeGame();
    return;
  }
  if (state.mode === "pause") return;
  keys.add(e.key);
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
  if (state.mode === "title" && (e.key === "Enter" || e.key === " ")) begin();
});
window.addEventListener("keyup", (e) => keys.delete(e.key));
window.addEventListener("blur", () => {
  keys.clear();
  stickEnd();
  if (state.mode === "play" && !state.paused) pauseGame();
});

const knob = $("#knob");
const stickEl = $("#stick");
const STICK_MAX = 48;

function placeStickVisual(clientX, clientY) {
  const stageRect = stage.getBoundingClientRect();
  const x = clientX - stageRect.left;
  const y = clientY - stageRect.top;
  stickEl.style.left = `${x - 44}px`;
  stickEl.style.top = `${y - 44}px`;
  stickEl.style.bottom = "auto";
  stickEl.style.right = "auto";
}

function setKnob(dx, dy) {
  const l = hypot(dx, dy) || 1;
  const k = Math.min(1, 28 / l);
  knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
}

function stickMoveTo(clientX, clientY) {
  let dx = clientX - stick.ox, dy = clientY - stick.oy;
  const l = hypot(dx, dy);
  if (l > STICK_MAX) { dx = (dx / l) * STICK_MAX; dy = (dy / l) * STICK_MAX; }
  stick.dx = dx / STICK_MAX;
  stick.dy = dy / STICK_MAX;
  stick.active = true;
  setKnob(dx, dy);
}

function stickEnd() {
  stick.active = false;
  stick.dx = 0;
  stick.dy = 0;
  stick.id = null;
  setKnob(0, 0);
}

const stage = $("#stage");
stage.addEventListener("pointerdown", (e) => {
  if (state.mode !== "play" || state.paused) return;
  if (e.target.closest(".panel, .card, button, a, .pause-fab")) return;
  e.preventDefault();
  stage.setPointerCapture?.(e.pointerId);
  stick.id = e.pointerId;
  stick.ox = e.clientX;
  stick.oy = e.clientY;
  placeStickVisual(e.clientX, e.clientY);
  stickMoveTo(e.clientX, e.clientY);
});
stage.addEventListener("pointermove", (e) => {
  if (state.mode !== "play" || stick.id !== e.pointerId) return;
  stickMoveTo(e.clientX, e.clientY);
});
stage.addEventListener("pointerup", (e) => {
  if (stick.id === e.pointerId) stickEnd();
});
stage.addEventListener("pointercancel", () => stickEnd());

$("#start").addEventListener("click", begin);
$("#again").addEventListener("click", begin);
$("#pause-btn").addEventListener("click", (e) => { e.stopPropagation(); pauseGame(); });
$("#pause-fab").addEventListener("click", (e) => { e.stopPropagation(); pauseGame(); });
$("#resume").addEventListener("click", resumeGame);
$("#pause-quit").addEventListener("click", quitToTitle);
$("#to-shop").addEventListener("click", quitToTitle);

// —— 特效预览实验室：左边角色，右边小怪，逐个核对技能 ——
const LW = 320, LH = 180;
const labCanvas = $("#fxlab-canvas");
const labCtx = labCanvas.getContext("2d");
const labFrame = createFrame(LW, LH);
const labImg = labCtx.createImageData(LW, LH);
const labScratch = createFrame(140, 140);
const lab = {
  hx: 70, hy: 130,
  mx: 230, my: 130,
  facing: 0,
  fx: [],
  tornados: [],
  bullets: [],
  flashes: [],
  dmgNums: [],
  dummy: null,
  idx: 0,
  shake: 0,
  anim: makeAnim(),
  time: 0,
};

function labHitDmg(amount, big = false) {
  const text = String(Math.round(amount));
  lab.dmgNums.push({
    x: lab.mx + rand(-5, 5),
    y: lab.my - 14 + rand(-2, 2),
    vx: rand(-18, 18),
    vy: -36 - Math.random() * 22,
    life: 0.75,
    max: 0.75,
    text,
    big: big || amount >= 40,
  });
}

const LAB_FX = [
  {
    id: "breath", name: "火焰吐息", cls: "fire",
    play() {
      const ang = Math.atan2(lab.my - lab.hy, lab.mx - lab.hx);
      lab.facing = ang;
      playAnim(lab.anim, "fire");
      labSpawn(fireBreath, lab.hx + Math.cos(ang) * 10, lab.hy + Math.sin(ang) * 10, {
        angle: ang, light: 1.05, spread: 0.28,
      }, 2.4);
      lab.dummy.flash = 0.25;
      lab.shake = 0.8;
      labHitDmg(ATK.breath, true);
    },
  },
  {
    id: "fire", name: "火焰龙卷", cls: "fire",
    play() {
      const ang = Math.atan2(lab.my - lab.hy, lab.mx - lab.hx);
      lab.facing = ang;
      playAnim(lab.anim, "fire");
      const inst = createFx(fireTornado, {
        x: lab.mx, y: lab.my, height: 58, seed: (Math.random() * 1e6) | 0,
      });
      lab.tornados.push({ x: lab.mx, y: lab.my, life: 2.4, inst });
      lab.dummy.flash = 0.3;
      lab.shake = 1.2;
    },
  },
  {
    id: "ice", name: "水流冲击", cls: "ice",
    play() {
      const ang = Math.atan2(lab.my - lab.hy, lab.mx - lab.hx);
      lab.facing = ang;
      playAnim(lab.anim, "ice");
      labSpawn(waterSplash, lab.mx, lab.my, { stone: false, light: 1.05 }, 2.8);
      lab.dummy.flash = 0.3;
      lab.shake = 1.3;
      labHitDmg(ATK.ice, true);
    },
  },
  {
    id: "volt", name: "闪电落雷", cls: "volt",
    play() {
      const ang = Math.atan2(lab.my - lab.hy, lab.mx - lab.hx);
      lab.facing = ang;
      playAnim(lab.anim, "volt");
      // strike origin is the ground impact — drop it on the slime
      labSpawn(lightningStrike, lab.mx, lab.my, { veil: false }, 2.6);
      lab.dummy.flash = 0.35;
      lab.shake = 1.8;
      labHitDmg(ATK.volt, true);
    },
  },
  {
    id: "boom", name: "奥术激光", cls: "boom",
    play() {
      const ang = Math.atan2(lab.my - lab.hy, lab.mx - lab.hx);
      lab.facing = ang;
      playAnim(lab.anim, "boom");
      const pose = aimGun(POSE_AIM, ang, false);
      const [mx, my] = muzzleOf(pose, lab.hx, lab.hy, facingFlip(ang));
      const dist = Math.max(12, hypot(lab.mx - mx, lab.my - my));
      const [ox, oy] = beamOriginAt(mx, my, ang);
      labSpawn(arcaneBeam, ox, oy, {
        angle: ang, direct: true, light: 0.85, width: 2.4, length: dist,
      }, 2.4);
      lab.dummy.flash = 0.3;
      lab.shake = 1.4;
      labHitDmg(ATK.boom, true);
    },
  },
  {
    id: "level", name: "升级爆发", cls: "holy",
    play() {
      playAnim(lab.anim, "ice");
      labSpawn(collectBurst, lab.hx, lab.hy, {}, 1.3);
      lab.shake = 1.2;
    },
  },
];

function labSpawn(mod, x, y, o = {}, speed = 2.2) {
  const { direct, ...opts } = o;
  const inst = createFx(mod, { x, y, seed: (Math.random() * 1e6) | 0, ...opts });
  lab.fx.push({
    inst, speed,
    life: (mod.meta?.duration ?? 1) / speed + 0.05,
    x, y,
    direct: !!direct,
    ang: opts.angle,
  });
}

function labResetDummy() {
  const kind = CRITTER_POOL.find((c) => c.id === "slime") || CRITTER_POOL[0];
  const [ow, oh] = kind.mod.meta.size;
  const [ox, oy] = kind.mod.meta.origin;
  const fx = createFx(kind.mod, { x: ox, y: oy, seed: 5 });
  lab.dummy = { fx, fw: ow, fh: oh, fox: ox, foy: oy, flash: 0 };
}

function labClearShots() {
  lab.fx.length = 0;
  lab.tornados.length = 0;
  lab.bullets.length = 0;
  lab.flashes.length = 0;
  lab.dmgNums.length = 0;
}

function labPlay(i) {
  lab.idx = i;
  labClearShots();
  LAB_FX[i].play();
  $("#fxlab-name").textContent = LAB_FX[i].name;
  for (const btn of $$(".fxlab-item")) btn.classList.toggle("on", +btn.dataset.i === i);
}

function openFxLab() {
  $("#title").hidden = true;
  $("#over").hidden = true;
  $("#pause").hidden = true;
  $("#levelup").hidden = true;
  $("#hud").hidden = true;
  $("#stick").hidden = true;
  $("#pause-fab").hidden = true;
  $("#fxlab").hidden = false;
  state.mode = "fxlab";
  state.paused = true;
  labResetDummy();
  labClearShots();
  const list = $("#fxlab-list");
  list.innerHTML = "";
  LAB_FX.forEach((fx, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `fxlab-item ${fx.cls}`;
    btn.dataset.i = String(i);
    btn.textContent = fx.name;
    btn.addEventListener("click", () => labPlay(i));
    list.append(btn);
  });
  labPlay(0);
}

function closeFxLab() {
  $("#fxlab").hidden = true;
  $("#title").hidden = false;
  state.mode = "title";
  state.paused = false;
  labClearShots();
  syncMetaUi();
}

function labUpdate(dt) {
  lab.time += dt;
  tickAnim(lab.anim, dt);
  if (lab.dummy) {
    lab.dummy.fx.update(dt);
    if (lab.dummy.flash > 0) lab.dummy.flash -= dt;
  }
  if (lab.shake > 0) lab.shake = Math.max(0, lab.shake - dt * 8);

  for (const b of lab.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.inst) {
      b.inst.options.x = b.x;
      b.inst.options.y = b.y;
      b.inst.options.angle = b.ang;
      b.inst.update(dt * 3.5);
    }
    if (hypot(b.x - lab.mx, b.y - lab.my) < 12) {
      b.life = 0;
      lab.dummy.flash = 0.15;
      labHitDmg(ATK.shot);
    }
  }
  for (let i = lab.bullets.length - 1; i >= 0; i--) if (lab.bullets[i].life <= 0) lab.bullets.splice(i, 1);

  for (const tw of lab.tornados) {
    tw.life -= dt;
    tw.inst.options.x = tw.x;
    tw.inst.options.y = tw.y;
    tw.inst.update(dt);
    if (tw.life > 0.3) {
      lab.dummy.flash = Math.max(lab.dummy.flash, 0.08);
      if (!tw._tick) tw._tick = 0;
      tw._tick -= dt;
      if (tw._tick <= 0) { tw._tick = 0.22; labHitDmg(ATK.tornado); }
    }
  }
  for (let i = lab.tornados.length - 1; i >= 0; i--) if (lab.tornados[i].life <= 0) lab.tornados.splice(i, 1);

  for (const m of lab.flashes) m.life -= dt;
  for (let i = lab.flashes.length - 1; i >= 0; i--) if (lab.flashes[i].life <= 0) lab.flashes.splice(i, 1);

  for (const f of lab.fx) {
    f.inst.options.x = f.x;
    f.inst.options.y = f.y;
    f.inst.update(dt * f.speed);
    f.life -= dt;
  }
  for (let i = lab.fx.length - 1; i >= 0; i--) {
    if (lab.fx[i].life <= 0 || lab.fx[i].inst.done?.()) lab.fx.splice(i, 1);
  }

  for (const d of lab.dmgNums) {
    d.life -= dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 55 * dt;
    d.vx *= Math.max(0, 1 - 3 * dt);
  }
  for (let i = lab.dmgNums.length - 1; i >= 0; i--) if (lab.dmgNums[i].life <= 0) lab.dmgNums.splice(i, 1);
}

function labPx(f, x, y, c, lit) {
  const ix = x | 0, iy = y | 0;
  if (ix < 0 || iy < 0 || ix >= LW || iy >= LH) return;
  f.color[iy * LW + ix] = c;
  if (lit) f.light[iy * LW + ix] = lit;
}

function labRender() {
  const f = clearFrame(labFrame);
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) f.color[y * LW + x] = groundColor(x + 40, y + 40);
  }

  // dummy critter
  if (lab.dummy) {
    const m = lab.dummy;
    clearFrame(labScratch);
    m.fx.options.x = m.fox;
    m.fx.options.y = m.foy;
    m.fx.draw(labScratch, "back");
    m.fx.draw(labScratch, "front");
    const scale = 0.42;
    const dw = (m.fw * scale) | 0, dh = (m.fh * scale) | 0;
    const ox = (lab.mx - m.fox * scale) | 0, oy = (lab.my - m.foy * scale) | 0;
    const inv = 1 / scale, flash = m.flash > 0;
    for (let y = 0; y < dh; y++) {
      const sy0 = Math.min(labScratch.h - 1, (y * inv) | 0);
      for (let x = 0; x < dw; x++) {
        const sx0 = Math.min(labScratch.w - 1, (x * inv) | 0);
        const c = labScratch.color[sy0 * labScratch.w + sx0];
        if (!c) continue;
        const dx = ox + x, dy = oy + y;
        if (dx < 0 || dy < 0 || dx >= LW || dy >= LH) continue;
        f.color[dy * LW + dx] = flash ? 0xffffffff : c;
        const lit = labScratch.light[sy0 * labScratch.w + sx0];
        if (lit) f.light[dy * LW + dx] = lit;
      }
    }
  }

  // gallery posed actor — attack clips + hand muzzle
  {
    const flip = facingFlip(lab.facing);
    const pose = poseOf(lab.anim, { idleT: lab.time, moving: false, walkT: 0, aimAng: lab.facing });
    paintPose(f, lab.hx, lab.hy + HERO_FOOT, flip, pose);
  }

  for (const m of lab.flashes) {
    const ca = Math.cos(m.ang || 0), sa = Math.sin(m.ang || 0);
    labPx(f, m.x, m.y, 0xffffffff, 0xff60a0ff);
    labPx(f, m.x + ca, m.y + sa, 0xffc8e8ff, 0xff4060c0);
  }
  for (const b of lab.bullets) {
    if (!b.inst) continue;
    b.inst.options.angle = b.ang;
    drawFxScaled(f, b.inst, b.x, b.y, FX_SCALE_BULLET, 130);
  }

  for (const tw of lab.tornados) {
    drawFxScaled(f, tw.inst, tw.x, tw.y, FX_SCALE_TORNADO);
  }
  for (const fx of lab.fx) {
    if (fx.direct) {
      fx.inst.options.x = fx.x;
      fx.inst.options.y = fx.y;
      if (fx.ang != null) fx.inst.options.angle = fx.ang;
      fx.inst.draw(f, "back");
      fx.inst.draw(f, "front");
    } else {
      drawFxScaled(f, fx.inst, fx.x, fx.y, FX_SCALE_FX);
    }
  }

  for (const d of lab.dmgNums) {
    const fade = d.life / d.max;
    if (fade < 0.15 && ((fade * 40) | 0) % 2 === 0) continue;
    paintDmgText(f, d.text, d.x, d.y, d.big ? 0xff40c8ff : 0xffe8f4ff, 0xff18101c, d.big ? 2 : 1);
  }

  composite(f, labImg.data, null);
  const sh = lab.shake;
  const ox = sh ? ((Math.random() - 0.5) * sh) | 0 : 0;
  const oy = sh ? ((Math.random() - 0.5) * sh) | 0 : 0;
  if (ox || oy) labCtx.clearRect(0, 0, LW, LH);
  labCtx.putImageData(labImg, ox, oy);
}

const $$ = (s, r = document) => [...r.querySelectorAll(s)];

$("#open-fxlab").addEventListener("click", openFxLab);
$("#fxlab-replay").addEventListener("click", () => labPlay(lab.idx));
$("#fxlab-back").addEventListener("click", closeFxLab);

syncMetaUi();
render();

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.mode === "fxlab") {
    labUpdate(dt);
    labRender();
  } else {
    update(dt);
    render();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__game = {
  begin,
  castFire,
  openLevelUp,
  pauseGame,
  resumeGame,
  openFxLab,
  get state() { return state; },
  get meta() { return meta; },
  get tornados() { return tornados.length; },
  get mobs() { return mobs.map((m) => ({ kind: m.kind, x: m.x | 0, y: m.y | 0, hp: m.hp })); },
};
