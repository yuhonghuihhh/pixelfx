// 像素对决 — 侧视主动战斗：训练场木人 + Boss 战（A/D 移动，J/K/U 攻击）

import {
  createFrame, createFx, actSpan, composite, posed, poseAt, READY, Target, PAL,
} from "../src/core/index.js";
import { renderSkillIcon, SkillPreview, cloneIcon } from "./skills-ui.js";
import * as swordSlash from "../src/fx/melee/sword-slash.js";
import * as arrowShot from "../src/fx/moves/arrow-shot.js";
import * as fireballThrow from "../src/fx/moves/fireball-throw.js";
import * as arrowProj from "../src/fx/projectiles/arrow.js";
import * as energyDisc from "../src/fx/projectiles/energy-disc.js";
import * as earthStomp from "../src/fx/moves/earth-stomp.js";
import * as holySmite from "../src/fx/moves/holy-smite.js";
import * as iceLanceThrow from "../src/fx/moves/ice-lance-throw.js";
import * as lightningCall from "../src/fx/moves/lightning-call.js";
import * as meteorCall from "../src/fx/moves/meteor-call.js";
import * as earthSpike from "../src/fx/nature/earth-spike.js";
import * as quake from "../src/fx/nature/quake.js";
import * as rootSnare from "../src/fx/nature/root-snare.js";
import * as spellCharge from "../src/fx/arcane/spell-charge.js";
import * as starFall from "../src/fx/arcane/star-fall.js";
import * as fireball from "../src/fx/fire/fireball.js";
import * as flamePillar from "../src/fx/fire/flame-pillar.js";
import * as fireBreath from "../src/fx/fire/fire-breath.js";
import * as fireRing from "../src/fx/fire/fire-ring.js";
import * as fireTornado from "../src/fx/fire/fire-tornado.js";
import * as meteor from "../src/fx/fire/meteor.js";
import * as smallBoom from "../src/fx/explosions/small-explosion.js";
import * as iceLance from "../src/fx/ice/ice-lance.js";
import * as frostNova from "../src/fx/ice/frost-nova.js";
import * as iceSpikes from "../src/fx/ice/ice-spikes.js";
import * as snowBurst from "../src/fx/ice/snowflake-burst.js";
import * as smite from "../src/fx/holy/smite.js";
import * as holyPillar from "../src/fx/holy/holy-pillar.js";
import * as lightningStrike from "../src/fx/lightning/lightning-strike.js";
import * as zapHit from "../src/fx/lightning/zap-hit.js";
import * as chainLightning from "../src/fx/lightning/chain-lightning.js";
import * as thunderclap from "../src/fx/lightning/thunderclap.js";
import * as ballLightning from "../src/fx/lightning/ball-lightning.js";
import * as stormCloud from "../src/fx/lightning/storm-cloud.js";
import * as hitSpark from "../src/fx/impacts/hit-spark.js";
import * as slimeCritter from "../src/fx/critters/slime.js";

const VW = 640, VH = 360;
const GROUND = 292;
const FLOOR_L = 48, FLOOR_R = VW - 48;
const MOVE_SPD = 96;
const JUMP_SPD = 268;
const GRAVITY = 820;
const DODGE_SPD = 420;
const DODGE_TIME = 0.22;
const DODGE_CD = 0.55;
const DODGE_IFRAMES = 0.28;
const DUMMY_X = 460;

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const canvas = $("#game");
const ctx = canvas.getContext("2d");
canvas.width = VW;
canvas.height = VH;
const frame = createFrame(VW, VH);
const img = ctx.createImageData(VW, VH);
/** Combat FX run at 60 Hz sim — gallery default 120 Hz over-spawns particles and hitchs. */
const COMBAT_FX = { simHz: 60 };
const FX_BAG_MAX = 5;
function combatFx(mod, o = {}) {
  return createFx(mod, { ...COMBAT_FX, ...o });
}

const keys = new Set();

const WALK_SWORD = [
  [0, { ...READY, weapon: "sword", sa: -0.4, ffx: 10, ffy: -3, fbx: -8, fby: -5, toeB: true, lean: 2 }],
  [0.12, { ...READY, weapon: "sword", sa: -0.35, ffx: 2, ffy: -6, fbx: 2, fby: -4, lean: 3, crouch: 2 }],
  [0.24, { ...READY, weapon: "sword", sa: -0.4, ffx: -8, ffy: -4, toeF: true, fbx: 10, fby: -3, lean: 2 }],
  [0.36, { ...READY, weapon: "sword", sa: -0.35, ffx: 1, ffy: -4, fbx: 1, fby: -6, lean: 2, crouch: 1 }],
  [0.48, { ...READY, weapon: "sword", sa: -0.4, ffx: 10, ffy: -3, fbx: -8, fby: -5, toeB: true, lean: 2 }],
];
const WALK_BOW = [
  [0, { ...READY, weapon: "bow", sa: -0.35, ffx: 10, ffy: -3, fbx: -8, fby: -5, toeB: true, lean: 2 }],
  [0.12, { ...READY, weapon: "bow", sa: -0.3, ffx: 2, ffy: -6, fbx: 2, fby: -4, lean: 3, crouch: 2 }],
  [0.24, { ...READY, weapon: "bow", sa: -0.35, ffx: -8, ffy: -4, toeF: true, fbx: 10, fby: -3, lean: 2 }],
  [0.36, { ...READY, weapon: "bow", sa: -0.3, ffx: 1, ffy: -4, fbx: 1, fby: -6, lean: 2, crouch: 1 }],
  [0.48, { ...READY, weapon: "bow", sa: -0.35, ffx: 10, ffy: -3, fbx: -8, fby: -5, toeB: true, lean: 2 }],
];
const IDLE_SWORD = { ...READY, weapon: "sword", sa: -0.55, fx: 10, fy: -20, bx: 7, by: -18, ffx: 6, fbx: -6 };
const IDLE_BOW = { ...READY, weapon: "bow", sa: -0.4, fx: 12, fy: -20, bx: 6, by: -17, ffx: 6, fbx: -6 };
const IDLE_MAGE = { ...READY, fx: 10, fy: -22, bx: 7, by: -20, ffx: 5, fbx: -5, armsFront: true };
const WALK_MAGE = [
  [0, { ...READY, ffx: 10, ffy: -3, fbx: -8, fby: -5, toeB: true, lean: 2, fx: 8, fy: -20, bx: 6, by: -18 }],
  [0.12, { ...READY, ffx: 2, ffy: -6, fbx: 2, fby: -4, lean: 3, crouch: 2, fx: 8, fy: -18, bx: 6, by: -16 }],
  [0.24, { ...READY, ffx: -8, ffy: -4, toeF: true, fbx: 10, fby: -3, lean: 2, fx: 8, fy: -20, bx: 6, by: -18 }],
  [0.36, { ...READY, ffx: 1, ffy: -4, fbx: 1, fby: -6, lean: 2, crouch: 1, fx: 8, fy: -19, bx: 6, by: -17 }],
  [0.48, { ...READY, ffx: 10, ffy: -3, fbx: -8, fby: -5, toeB: true, lean: 2, fx: 8, fy: -20, bx: 6, by: -18 }],
];

/** @type {'title'|'skills'|'play'|'pause'|'over'} */
let mode = "title";
/** @type {'train'|'boss'} */
let fight = "train";
/** @type {'sword'|'archer'|'mage'|'storm'} */
let heroClass = "mage";
/** @type {string[]} up to 5 move ids */
let loadout = [];
let pendingFight = "train";
let focusSkill = null;

function isMageKit(id = heroClass) {
  return id === "mage" || id === "storm";
}

function walkCycle() {
  if (heroClass === "archer") return WALK_BOW;
  if (isMageKit()) return WALK_MAGE;
  return WALK_SWORD;
}
function idlePose() {
  const base = heroClass === "archer" ? IDLE_BOW : isMageKit() ? IDLE_MAGE : IDLE_SWORD;
  return { ...base, crouch: (base.crouch ?? 0) + (((state.time * 2.2) | 0) & 1) };
}

const state = {
  px: 140,
  py: 0, // height above ground (px up)
  vy: 0,
  facing: 1,
  moving: false,
  walkT: 0,
  hp: 100,
  hpMax: 100,
  iFrames: 0,
  attack: null,
  dodgeT: 0,
  dodgeCd: 0,
  dodgeDir: 1,
  shake: 0,
  bannerT: 0,
  time: 0,
};

function onGround() {
  return state.py <= 0 && state.vy <= 0;
}

function tryJump() {
  if (mode !== "play" || !onGround()) return;
  if (state.attack || state.dodgeT > 0) return;
  state.vy = JUMP_SPD;
  state.py = Math.max(state.py, 0.01);
}

function tryDodge() {
  if (mode !== "play") return;
  if (state.dodgeT > 0 || state.dodgeCd > 0) return;
  const mx = readMove();
  const dir = mx !== 0 ? mx : state.facing;
  state.facing = dir;
  state.dodgeDir = dir;
  state.dodgeT = DODGE_TIME;
  state.dodgeCd = DODGE_CD;
  state.iFrames = Math.max(state.iFrames, DODGE_IFRAMES);
  if (state.attack) releaseAttack();
  // slight hop feel if grounded
  if (onGround()) {
    state.vy = 90;
    state.py = 0.01;
  }
}

function playerFeetY() {
  return GROUND - Math.round(state.py);
}

/** Residual VFX that keep playing after the player unlocks. */
const fxBag = [];
/** Homing projectiles (fireball etc). */
const shots = [];

/** Training dummy (pixelfx straw Target). */
let dummy = new Target(0, 7);
const train = {
  x: DUMMY_X,
  hits: 0,
};

/** Boss is the critter itself — one slime, no adds. */
const boss = {
  x: 480,
  facing: -1,
  hp: 200,
  hpMax: 200,
  phase: "idle",
  t: 0,
  hitFlash: 0,
  hitCd: 0,
  name: "史莱姆",
  fx: null,
};

function makeBossFx() {
  return combatFx(slimeCritter, {
    x: boss.x,
    y: GROUND,
    flip: true,
    seed: (Math.random() * 1e6) | 0,
    hop: 28,
  });
}

// Class basics (J) + shared elemental pool (1–5).
// projectile: facing flight, boom on contact · groundTarget: FX at foe/self
const MOVES = {
  // —— class basics ——
  slash: { mod: swordSlash, reach: 70, dmg: 14, speed: 1.2, lock: 0.28, push: 2.2, straw: 14 },
  arrow: {
    mod: arrowShot,
    projectile: true,
    throwAt: 0.42,
    galleryThrow: 0.56,
    lock: 0.58,
    dmg: 15,
    speed: 1.45,
    ballSpd: 640,
    shotFx: arrowProj,
    shotY: -28,
    muzzleX: 28,
    boomFx: hitSpark,
    boomY: -28,
    boomOpts: { height: 30 },
    boomLife: 0.5,
    hitR: 12,
    push: 2.0,
    straw: 12,
  },
  // mage fire basic — tiny spark bolt (not the big fireball skill)
  ember: {
    mod: fireballThrow,
    projectile: true,
    throwAt: 0.16,
    galleryThrow: 0.95,
    lock: 0.28,
    dmg: 9,
    speed: 1.9,
    ballSpd: 640,
    shotFx: fireball,
    shotOpts: { radius: 2.2 },
    shotY: -20,
    muzzleX: 18,
    boomFx: hitSpark,
    boomY: -18,
    boomOpts: { height: 22 },
    boomLife: 0.4,
    hitR: 10,
    push: 0.8,
    straw: 5,
  },
  // —— fire mage kit + shared FX ——
  fire: {
    mod: fireballThrow,
    projectile: true,
    throwAt: 0.62,
    galleryThrow: 0.95,
    lock: 0.85,
    dmg: 26,
    speed: 1.35,
    ballSpd: 380,
    shotFx: fireball,
    shotOpts: { radius: 9 },
    shotY: -26,
    muzzleX: 28,
    boomFx: smallBoom,
    boomOpts: { size: 0.9 },
    boomLife: 1.0,
    hitR: 22,
    chargePal: PAL.fire,
    push: 2.4,
    straw: 16,
  },
  ice: {
    mod: iceLanceThrow,
    projectile: true,
    throwAt: 0.5,
    galleryThrow: 0.8,
    lock: 0.68,
    dmg: 24,
    speed: 1.5,
    ballSpd: 520,
    shotFx: iceLance,
    shotY: -24,
    muzzleX: 30,
    boomFx: snowBurst,
    boomY: -26,
    boomLife: 1.4,
    chargePal: PAL.ice,
    push: 2.2,
    straw: 12,
  },
  disc: {
    mod: fireballThrow,
    projectile: true,
    throwAt: 0.45,
    galleryThrow: 0.95,
    lock: 0.62,
    dmg: 20,
    speed: 1.5,
    ballSpd: 480,
    shotFx: energyDisc,
    shotY: -22,
    muzzleX: 24,
    boomFx: hitSpark,
    boomY: -22,
    boomLife: 0.55,
    chargePal: PAL.arcane,
    push: 2.0,
    straw: 12,
  },
  stomp: {
    mod: earthStomp,
    groundTarget: true,
    strikeAt: 0.06,
    hitAt: 0.06,
    strikeFx: earthSpike,
    strikeOpts: { height: 62 },
    strikeLife: 1.8,
    dmg: 26,
    speed: 1.05,
    lock: 0.68,
    push: 2.8,
    straw: 22,
  },
  flamePillar: {
    mod: holySmite,
    groundTarget: true,
    strikeAt: 0.2,
    hitAt: 0.55,
    strikeFx: flamePillar,
    strikeOpts: { height: 120 },
    strikeLife: 2.0,
    castFx: spellCharge,
    chargePal: PAL.fire,
    dmg: 32,
    speed: 1.15,
    lock: 0.85,
    push: 2.8,
    straw: 26,
  },
  breath: {
    // dragon breath: no cast — cone sprays straight from the mouth
    mod: {
      meta: { duration: 0.95 },
      act: {
        poses: [
          [0, { ...READY, lean: 5, crouch: 2, fx: 11, fy: -20, bx: 8, by: -18, armsFront: true }],
          [0.45, { ...READY, lean: 6, crouch: 3, fx: 12, fy: -18, bx: 9, by: -16, armsFront: true }],
          [0.95, { ...READY, lean: 3, crouch: 1, fx: 10, fy: -22, bx: 7, by: -20, armsFront: true }],
        ],
      },
    },
    projectile: true,
    stream: true,
    throwAt: 0,
    galleryThrow: 0,
    lock: 0.9,
    dmg: 24,
    speed: 1,
    ballSpd: 0,
    shotFx: fireBreath,
    mouthX: 13,
    mouthY: -30,
    streamLife: 0.95,
    reach: 118,
    boomFx: smallBoom,
    boomOpts: { size: 0.45 },
    boomLife: 0.6,
    push: 2.4,
    straw: 18,
  },
  ring: {
    mod: fireRing,
    groundTarget: true,
    aoeAt: "self",
    aoeReach: 100,
    strikeAt: 0.35,
    hitAt: 0.45,
    strikeFx: fireRing,
    strikeLife: 2.2,
    chargePal: PAL.fire,
    dmg: 28,
    speed: 1.15,
    lock: 0.85,
    push: 2.6,
    straw: 20,
  },
  tornado: {
    mod: holySmite,
    groundTarget: true,
    followFoe: true,
    strikeAt: 0.2,
    hitAt: 0.2,
    hitEvery: 0.5,
    strikeFx: fireTornado,
    strikeOpts: { height: 80 },
    strikeLife: 3,
    castFx: spellCharge,
    chargePal: PAL.fire,
    dmg: 12,
    speed: 1.2,
    lock: 0.9,
    push: 1.6,
    straw: 10,
  },
  frostNova: {
    mod: frostNova,
    groundTarget: true,
    aoeAt: "self",
    aoeReach: 108,
    strikeAt: 0.4,
    hitAt: 0.5,
    strikeFx: frostNova,
    strikeLife: 1.8,
    dmg: 26,
    speed: 1.15,
    lock: 0.9,
    push: 2.4,
    straw: 18,
  },
  iceSpikes: {
    mod: earthStomp,
    groundTarget: true,
    strikeAt: 0.12,
    hitAt: 0.45,
    strikeFx: iceSpikes,
    strikeLife: 1.8,
    chargePal: PAL.ice,
    dmg: 28,
    speed: 1.2,
    lock: 0.75,
    push: 2.6,
    straw: 22,
  },
  holy: {
    mod: holySmite,
    groundTarget: true,
    strikeAt: 0,
    hitAt: 0.54,
    strikeFx: smite,
    strikeLife: 1.6,
    dmg: 28,
    speed: 1.2,
    lock: 0.8,
    push: 2.6,
    straw: 22,
  },
  holyPillar: {
    mod: holySmite,
    groundTarget: true,
    strikeAt: 0.15,
    hitAt: 0.66,
    strikeFx: holyPillar,
    strikeLife: 1.8,
    dmg: 30,
    speed: 1.15,
    lock: 0.95,
    push: 2.5,
    straw: 20,
  },
  lightning: {
    mod: lightningCall,
    groundTarget: true,
    strikeAt: 0,
    hitAt: 0.76,
    strikeFx: lightningStrike,
    strikeLife: 1.8,
    dmg: 30,
    speed: 1.15,
    lock: 1.05,
    push: 2.8,
    straw: 24,
  },
  zap: {
    mod: lightningCall,
    groundTarget: true,
    strikeAt: 0.25,
    hitAt: 0.35,
    strikeFx: zapHit,
    strikeLife: 0.9,
    dmg: 22,
    speed: 1.35,
    lock: 0.55,
    push: 2.0,
    straw: 14,
  },
  // storm mage basic — gallery chain lightning stretched to the foe
  chain: {
    mod: {
      meta: { duration: 0.55 },
      act: {
        poses: [
          [0, { ...READY, lean: 4, crouch: 2, fx: 14, fy: -18, bx: -4, by: -22, armsFront: true }],
          [0.12, { ...READY, lean: 6, crouch: 3, fx: 16, fy: -15, bx: -6, by: -20, armsFront: true }],
          [0.55, { ...READY, lean: 2, crouch: 1, fx: 10, fy: -20, bx: 4, by: -18, armsFront: true }],
        ],
      },
    },
    groundTarget: true,
    aoeAt: "self",
    lockFoe: true,
    arcToFoe: true,
    strikeAt: 0.04,
    hitAt: 0.2,
    strikeFx: chainLightning,
    strikeOpts: { ground: false },
    strikeLife: 1.0,
    strikeUncap: true,
    dmg: 11,
    speed: 1.6,
    lock: 0.4,
    push: 1.0,
    straw: 8,
  },
  thunder: {
    mod: lightningCall,
    groundTarget: true,
    aoeAt: "self",
    aoeReach: 112,
    strikeAt: 0.18,
    hitAt: 0.28,
    strikeFx: thunderclap,
    strikeLife: 1.6,
    chargePal: PAL.electric,
    dmg: 28,
    speed: 1.2,
    lock: 0.78,
    push: 2.6,
    straw: 20,
  },
  orb: {
    // summon ball lightning on the foe — wanders and zaps, not a thrown shot
    mod: lightningCall,
    groundTarget: true,
    followFoe: true,
    strikeAt: 0.18,
    hitAt: 0.2,
    hitEvery: 0.45,
    strikeFx: ballLightning,
    strikeLife: 2.6,
    strikeUncap: true,
    castFx: spellCharge,
    chargePal: PAL.electric,
    dmg: 10,
    speed: 1.25,
    lock: 0.7,
    push: 1.2,
    straw: 8,
  },
  cloud: {
    mod: lightningCall,
    groundTarget: true,
    followFoe: true,
    strikeAt: 0.22,
    hitAt: 0.22,
    hitEvery: 0.5,
    strikeFx: stormCloud,
    strikeLife: 3,
    castFx: spellCharge,
    chargePal: PAL.electric,
    dmg: 11,
    speed: 1.2,
    lock: 0.85,
    push: 1.4,
    straw: 10,
  },
  meteor: {
    mod: holySmite,
    groundTarget: true,
    strikeAt: 0.35,
    hitAt: 0.97,
    strikeFx: meteor,
    strikeLife: 2.4,
    dmg: 42,
    speed: 1.15,
    lock: 1.05,
    push: 3.8,
    straw: 40,
  },
  quake: {
    mod: earthStomp,
    groundTarget: true,
    aoeAt: "self",
    aoeReach: 128,
    strikeAt: 0.08,
    hitAt: 0.5,
    strikeFx: quake,
    strikeLife: 1.8,
    dmg: 30,
    speed: 1.1,
    lock: 0.95,
    push: 3.0,
    straw: 28,
  },
  root: {
    mod: earthStomp,
    groundTarget: true,
    strikeAt: 0.12,
    hitAt: 0.35,
    strikeFx: rootSnare,
    strikeLife: 1.5,
    dmg: 24,
    speed: 1.15,
    lock: 0.7,
    push: 1.2,
    straw: 16,
  },
  starFall: {
    mod: meteorCall,
    groundTarget: true,
    strikeAt: 0.5,
    hitAt: 1.0,
    strikeFx: starFall,
    strikeLife: 1.6,
    castFx: spellCharge,
    chargePal: PAL.arcane,
    dmg: 34,
    speed: 1.2,
    lock: 1.35,
    push: 2.6,
    straw: 24,
  },
};

/**
 * Skill catalog. `show` = gallery module for icon/preview (real FX from the library).
 */
const SKILL_INFO = {
  breath: { name: "火焰吐息", desc: "无需咏唱，直接从嘴里喷出火焰锥。", accent: "#ff6a28", show: fireBreath, iconT: 0.42, tag: "火" },
  ring: { name: "火环", desc: "以自身为中心燃起火环。", accent: "#ff8a3a", show: fireRing, iconT: 0.48, tag: "火" },
  fire: { name: "火球", desc: "蓄力抛出大火球，按朝向飞出，碰敌爆开。", accent: "#ff8a2a", show: fireball, iconT: 0.28, tag: "火" },
  tornado: { name: "火焰龙卷", desc: "卷起火焰龙卷，跟随敌人 3 秒并持续灼烧。", accent: "#ff5a2a", show: fireTornado, iconT: 0.55, tag: "火" },
  meteor: { name: "陨石", desc: "陨石砸向敌人，超大伤害。", accent: "#ff6a3c", show: meteor, iconT: 0.5, tag: "火" },
  flamePillar: { name: "火柱", desc: "敌人脚下喷发火柱。", accent: "#ff5a2a", show: flamePillar, iconT: 0.78, tag: "火" },
  ice: { name: "冰矛", desc: "凝聚冰矛掷出，命中后炸开霜花。", accent: "#7ec8ff", show: iceLanceThrow, iconT: 0.95, tag: "冰" },
  frostNova: { name: "冰环", desc: "以自身为中心爆开冰霜新星。", accent: "#a6ecff", show: frostNova, iconT: 0.7, tag: "冰" },
  iceSpikes: { name: "冰刺", desc: "霜线掠过，尖刺从敌人脚下顶出。", accent: "#62c8f4", show: iceSpikes, iconT: 0.55, tag: "冰" },
  lightning: { name: "落雷", desc: "召雷劈向敌人脚下。", accent: "#9ad0ff", show: lightningStrike, iconT: 0.72, tag: "雷" },
  zap: { name: "电光", desc: "近身电弧点杀，前摇短。", accent: "#7cc8ff", show: zapHit, iconT: 0.22, tag: "雷" },
  chain: { name: "连锁闪电", desc: "连锁电弧锁向敌人。", accent: "#7cc8ff", show: chainLightning, iconT: 0.35, tag: "雷" },
  thunder: { name: "雷鸣", desc: "以自身为中心爆开雷霆冲击。", accent: "#a6dcff", show: thunderclap, iconT: 0.28, tag: "雷" },
  orb: { name: "球状闪电", desc: "在敌人身边召唤电球，游走并持续电击。", accent: "#58a6ff", show: ballLightning, iconT: 0.8, tag: "雷" },
  cloud: { name: "雷云", desc: "雷云罩住敌人 3 秒，持续落雷灼烧。", accent: "#8eb4ff", show: stormCloud, iconT: 0.9, tag: "雷" },
  holy: { name: "圣光", desc: "光柱砸向敌人脚下。", accent: "#fff4c8", show: holySmite, iconT: 0.55, tag: "圣" },
  holyPillar: { name: "圣柱", desc: "天光汇聚成柱，笼罩落点。", accent: "#ffe066", show: holyPillar, iconT: 0.85, tag: "圣" },
  stomp: { name: "地刺", desc: "尖刺从敌人脚下顶出。", accent: "#c4a882", show: earthStomp, iconT: 0.5, tag: "地" },
  quake: { name: "地震", desc: "自身周围地面撕裂震击。", accent: "#8e86a8", show: quake, iconT: 0.55, tag: "地" },
  root: { name: "缠绕", desc: "根须在敌人脚下爆发束缚。", accent: "#6cb83a", show: rootSnare, iconT: 0.45, tag: "自然" },
  disc: { name: "奥术盘", desc: "掷出旋转奥术锯盘，按朝向飞出。", accent: "#c684ff", show: energyDisc, iconT: 0.2, tag: "奥术" },
  starFall: { name: "星落", desc: "星屑雨砸向敌人落点。", accent: "#ecc8ff", show: starFall, iconT: 0.9, tag: "奥术" },
};

/** Per-class fixed kits. */
const CLASS_KITS = {
  mage: {
    title: "火焰法师",
    blurb: "火系专精 · J 火花 · 1–6 本职火招",
    basic: "ember",
    skills: ["breath", "ring", "fire", "tornado", "meteor", "flamePillar"],
  },
  storm: {
    title: "雷系法师",
    blurb: "雷系专精 · J 连锁闪电锁敌 · 1–4 本职雷招",
    basic: "chain",
    skills: ["thunder", "orb", "cloud", "lightning"],
  },
  sword: {
    title: "剑士",
    blurb: "近战专精 · 稍后开放完整编队",
    basic: "slash",
    skills: ["stomp", "quake", "holy", "root", "zap"],
  },
  archer: {
    title: "弓箭手",
    blurb: "远程专精 · 稍后开放完整编队",
    basic: "arrow",
    skills: ["ice", "iceSpikes", "lightning", "disc", "starFall"],
  },
};

const LOADOUT_MAX = 6;

function classKit(id = heroClass) {
  return CLASS_KITS[id] ?? CLASS_KITS.mage;
}

function applyClassKit() {
  const kit = classKit();
  loadout = kit.skills.filter((id) => SKILL_INFO[id] && MOVES[id]).slice(0, LOADOUT_MAX);
}

function setHeroClass(next) {
  if (next !== "sword" && next !== "archer" && next !== "mage" && next !== "storm") return;
  heroClass = next;
  applyClassKit();
  document.querySelectorAll(".class-card").forEach((el) => {
    el.classList.toggle("is-on", el.dataset.class === heroClass);
  });
  syncHint();
}

function startBasicAttack() {
  if (state.dodgeT > 0) return;
  startAttack(classKit().basic);
}


const iconCache = new Map();
function skillShowMod(id) {
  return SKILL_INFO[id]?.show ?? MOVES[id]?.mod;
}
function skillIcon(id) {
  if (iconCache.has(id)) return iconCache.get(id);
  const info = SKILL_INFO[id];
  const mod = skillShowMod(id);
  const canvas = renderSkillIcon(mod, info?.iconT ?? 0.4, id.length * 17 + 3, info?.accent);
  iconCache.set(id, canvas);
  return canvas;
}

function showBanner(text, life = 1.2) {
  const el = $("#banner");
  el.hidden = false;
  el.textContent = text;
  state.bannerT = life;
}

function syncHud() {
  $("#hp").style.transform = `scaleX(${clamp(state.hp / state.hpMax, 0, 1)})`;
  if (fight === "train") {
    $("#boss-name").textContent = `木人 · 命中 ${train.hits}`;
    // training: keep bar full as a “practice” cue
    $("#boss-hp").style.transform = "scaleX(1)";
  } else {
    $("#boss-name").textContent = boss.name;
    $("#boss-hp").style.transform = `scaleX(${clamp(boss.hp / boss.hpMax, 0, 1)})`;
  }
}

function resetRun(kind) {
  fight = kind;
  state.px = 140;
  state.py = 0;
  state.vy = 0;
  state.facing = 1;
  state.moving = false;
  state.walkT = 0;
  state.hp = state.hpMax;
  state.iFrames = 0;
  state.attack = null;
  state.dodgeT = 0;
  state.dodgeCd = 0;
  state.dodgeDir = 1;
  state.shake = 0;
  state.time = 0;
  fxBag.length = 0;
  shots.length = 0;
  dummy = new Target(0, 7 + ((Math.random() * 90) | 0));
  train.x = DUMMY_X;
  train.hits = 0;
  boss.x = 480;
  boss.facing = -1;
  boss.hp = boss.hpMax;
  boss.phase = "idle";
  boss.t = 0;
  boss.hitFlash = 0;
  boss.hitCd = 0;
  boss.fx = makeBossFx();
  syncHud();
}

function hidePanels() {
  $("#title").hidden = true;
  $("#skills").hidden = true;
  $("#pause").hidden = true;
  $("#over").hidden = true;
}

function openSkillPicker(kind) {
  pendingFight = kind;
  applyClassKit();
  mode = "skills";
  hidePanels();
  $("#skills").hidden = false;
  $("#hud").hidden = true;
  $("#dock").hidden = true;
  const kit = classKit();
  $("#skills-title").textContent = kit.title;
  $("#skills-sub").innerHTML = `${kit.blurb} · 点选预览 · 本职固定 <b>${loadout.length}</b> 招`;
  buildSkillGrid();
  syncLoadoutUI();
  setFocusSkill(loadout[0] || kit.skills[0]);
}

function begin(kind) {
  applyClassKit();
  if (!loadout.length) {
    openSkillPicker(kind);
    return;
  }
  mode = "play";
  hidePanels();
  $("#hud").hidden = false;
  $("#dock").hidden = false;
  resetRun(kind);
  syncDock();
  syncHint();
  showBanner(kind === "train" ? "训练场" : "Boss 战", 0.95);
}

function syncHint() {
  const kit = classKit();
  const basic =
    kit.basic === "arrow" ? "J射箭"
      : kit.basic === "ember" ? "J火花"
        : kit.basic === "chain" ? "J连锁"
          : "J挥剑";
  const names = loadout.map((id, i) => `${i + 1}${SKILL_INFO[id]?.name ?? id}`).join(" ");
  $("#hint").textContent = `${kit.title} · A/D 移动 · W跳 · K闪避 · ${basic} · ${names} · Esc 暂停`;
}

function pauseGame() {
  if (mode !== "play") return;
  mode = "pause";
  $("#pause").hidden = false;
}

function resumeGame() {
  if (mode !== "pause") return;
  mode = "play";
  $("#pause").hidden = true;
}

function quitToTitle() {
  mode = "title";
  state.attack = null;
  fxBag.length = 0;
  shots.length = 0;
  boss.fx = null;
  preview?.clear();
  hidePanels();
  $("#hud").hidden = true;
  $("#dock").hidden = true;
  $("#title").hidden = false;
  $("#banner").hidden = true;
}

let preview = null;

function setFocusSkill(id) {
  focusSkill = id;
  const info = SKILL_INFO[id];
  const mod = skillShowMod(id);
  $("#preview-name").textContent = info?.name ?? id;
  $("#preview-desc").textContent = info?.desc ?? "";
  if (preview && mod) preview.show(mod, id.length * 13 + 5);
  for (const btn of document.querySelectorAll(".skill-card")) {
    btn.classList.toggle("is-focus", btn.dataset.id === id);
  }
}

function syncLoadoutUI() {
  const go = $("#skills-go");
  go.disabled = loadout.length === 0;
  const slots = $("#loadout-slots");
  slots.innerHTML = "";
  for (let i = 0; i < LOADOUT_MAX; i++) {
    const id = loadout[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot" + (id ? " is-filled" : "");
    btn.dataset.index = String(i);
    btn.disabled = true;
    if (id) {
      const info = SKILL_INFO[id];
      btn.style.setProperty("--card-accent", info.accent);
      btn.append(cloneIcon(skillIcon(id)));
      const key = document.createElement("span");
      key.className = "key";
      key.textContent = `键 ${i + 1}`;
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = info.name;
      btn.append(key, name);
    } else {
      btn.textContent = `空位 ${i + 1}`;
    }
    slots.append(btn);
  }
}

function buildSkillCard(id, slotIndex) {
  const info = SKILL_INFO[id];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "skill-card is-picked" + (focusSkill === id ? " is-focus" : "");
  btn.dataset.id = id;
  btn.style.setProperty("--card-accent", info.accent);
  btn.append(cloneIcon(skillIcon(id)));
  const em = document.createElement("em");
  em.textContent = info.name;
  btn.append(em);
  if (info.tag) {
    const tag = document.createElement("span");
    tag.className = "tag-chip";
    tag.textContent = info.tag;
    btn.append(tag);
  }
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = String(slotIndex + 1);
  btn.append(badge);
  btn.addEventListener("click", () => setFocusSkill(id));
  return btn;
}

function buildSkillGrid() {
  const grid = $("#skills-grid");
  grid.innerHTML = "";
  const head = document.createElement("div");
  head.className = "skill-group";
  head.textContent = classKit().title + " · 本职技能";
  grid.append(head);
  loadout.forEach((id, i) => {
    if (SKILL_INFO[id] && MOVES[id]) grid.append(buildSkillCard(id, i));
  });
}

function syncDock() {
  const dock = $("#dock");
  dock.innerHTML = "";
  loadout.forEach((id, i) => {
    const info = SKILL_INFO[id];
    const item = document.createElement("div");
    item.className = "dock-item";
    item.style.setProperty("--card-accent", info.accent);
    item.append(cloneIcon(skillIcon(id)));
    const span = document.createElement("span");
    span.textContent = `${i + 1} ${info.name}`;
    item.append(span);
    dock.append(item);
  });
}

function endFight(win) {
  if (fight === "train") return; // training never ends by KO
  mode = "over";
  state.attack = null;
  $("#over").hidden = false;
  $("#over-title").textContent = win ? "胜利" : "战败";
  $("#over-sub").textContent = win ? "Boss 倒下了" : "下次看准时机再出手";
}

function parkFx(fx, x, y, flip, life = 2.2, extra = null) {
  if (!fx) return;
  const dur = fx.meta?.duration;
  const uncap = !!extra?.uncap;
  const capped = uncap
    ? life
    : fx.meta?.loop
      ? Math.min(life, 1.2)
      : Math.min(life, (dur ?? life) + 0.2);
  fxBag.push({
    fx,
    x,
    y,
    flip,
    life: capped,
    followFoe: !!extra?.followFoe,
    arcToFoe: !!extra?.arcToFoe,
    stickCaster: !!extra?.stickCaster,
    hitEvery: extra?.hitEvery ?? 0,
    hitAcc: extra?.hitEvery ? extra.hitEvery : 0, // first tick on spawn
    conf: extra?.conf ?? null,
  });
  while (fxBag.length > FX_BAG_MAX) {
    const old = fxBag.shift();
    try { old.fx.stop?.(); } catch { /* ignore */ }
  }
}

function releaseAttack() {
  const atk = state.attack;
  if (!atk) return;
  if (atk.kind === "dash") state.px = clamp(attackFeetX(atk), FLOOR_L, FLOOR_R);
  else state.px = clamp(attackFeetX(atk), FLOOR_L, FLOOR_R);
  if (atk.fx) parkFx(atk.fx, atk.originX, GROUND, atk.flip, 1.4);
  if (atk.charge) {
    atk.charge.stop();
    parkFx(atk.charge, atk.originX, GROUND, atk.flip, 0.45);
  }
  state.attack = null;
}

function mouthAnchor(atk, conf) {
  const face = atk.flip ? -1 : 1;
  const feet = attackFeetX(atk);
  return {
    face,
    x: feet + face * (conf.mouthX ?? conf.muzzleX ?? 6),
    y: playerFeetY() + (conf.mouthY ?? conf.shotY ?? -40),
  };
}

function spawnProjectile(atk) {
  const c = atk.conf;
  const stream = !!c.stream;
  const { face, x, y } = stream
    ? mouthAnchor(atk, c)
    : {
      face: atk.flip ? -1 : 1,
      x: attackFeetX(atk) + (atk.flip ? -1 : 1) * (c.muzzleX ?? 26),
      y: playerFeetY() + (c.shotY ?? -22),
    };
  const seed = (Math.random() * 1e6) | 0;
  if (c.muzzleFx) {
    parkFx(
      combatFx(c.muzzleFx, { x, y: GROUND, flip: face < 0, seed, height: -(c.shotY ?? -22) }),
      x,
      GROUND,
      face < 0,
      0.35,
    );
  }
  shots.push({
    x,
    y,
    spd: stream ? 0 : (c.ballSpd || 420),
    face,
    conf: c,
    stream,
    streamLife: c.streamLife ?? 1,
    reach: c.reach ?? 100,
    didHit: false,
    atkRef: stream ? atk : null,
    fx: combatFx(c.shotFx, {
      x,
      y,
      flip: face < 0,
      seed: seed + 1,
      radius: 5,
      ...(c.shotOpts || {}),
    }),
    boomFx: c.boomFx || smallBoom,
    boomOpts: c.boomOpts || {},
    boomY: c.boomY ?? 0,
    boomLife: c.boomLife ?? 1.1,
    hitR: c.hitR ?? 18,
    age: 0,
  });
}

function foeArcLocal(fromX, fromY) {
  // FX origin = caster feet (incl. jump). Hand is HAND in the chain module.
  // Tip locks onto foe chest on the ground — toY compensates when airborne.
  const flip = foeX() < fromX;
  const face = flip ? -1 : 1;
  const handX = fromX + face * 10;
  const along = Math.abs(foeX() - handX) + 10; // +10 so local tip matches foe from feet origin
  const foeChestY = GROUND - 22;
  return {
    toX: Math.max(48, along),
    toY: foeChestY - fromY,
    flip,
  };
}

function spawnGroundStrike(atk) {
  const c = atk.conf;
  const atSelf = c.aoeAt === "self";
  const tx = atSelf ? attackFeetX(atk) : foeX();
  const seed = (Math.random() * 1e6) | 0;
  atk.strikeX = tx;
  const follow = !!c.followFoe && !atSelf;
  const arc = !!c.arcToFoe;
  const originY = arc ? playerFeetY() : GROUND;
  const arcPt = arc ? foeArcLocal(tx, originY) : null;
  parkFx(
    combatFx(c.strikeFx, {
      x: tx,
      y: originY,
      seed,
      ...(c.chargePal ? { palette: c.chargePal } : {}),
      ...(c.strikeOpts || {}),
      ...(arcPt || {}),
    }),
    tx,
    originY,
    arcPt?.flip ?? atk.flip,
    c.strikeLife ?? 3,
    follow || c.hitEvery || c.strikeUncap || arc
      ? {
          uncap: follow || !!c.strikeUncap || !!c.hitEvery || arc,
          followFoe: follow,
          arcToFoe: arc,
          stickCaster: arc,
          hitEvery: c.hitEvery ?? 0,
          conf: c.hitEvery ? c : null,
        }
      : null,
  );
}

function applyGroundHit(atk) {
  const c = atk.conf;
  const tx = atk.strikeX ?? (c.aoeAt === "self" ? attackFeetX(atk) : foeX());
  // lockFoe: snap damage onto the enemy (chain basic), skip self-radius miss
  if (c.lockFoe) {
    const dir = Math.sign(foeX() - atk.originX) || (atk.flip ? -1 : 1);
    tryHitFoe(c, { ignoreReach: true, dir, fromX: foeX(), shake: 1.8 });
    state.shake = Math.max(state.shake, 1.8);
    return;
  }
  if (c.aoeAt === "self" && Math.abs(foeX() - tx) > (c.aoeReach ?? 100)) {
    state.shake = Math.max(state.shake, 1.2);
    return;
  }
  const dir = Math.sign(foeX() - atk.originX) || (atk.flip ? -1 : 1);
  tryHitFoe(c, { ignoreReach: true, dir, fromX: tx, shake: 2.6 });
  state.shake = Math.max(state.shake, 2.6);
}

function startAttack(kind) {
  if (mode !== "play" || state.dodgeT > 0) return;
  if (state.attack) {
    if (state.attack.t < (state.attack.lock ?? state.attack.span.to)) return;
    releaseAttack();
  }
  const conf = MOVES[kind];
  if (!conf) return;

  // aim = current facing only — lockFoe basics snap toward the target
  const flip = conf.lockFoe ? foeX() < state.px : state.facing < 0;
  if (conf.lockFoe) state.facing = flip ? -1 : 1;
  const mod = conf.mod;
  const span = actSpan(mod);
  const lock = conf.lock ?? Math.min(span.to, 0.55);
  const seed = (Math.random() * 1e6) | 0;

  if (conf.projectile) {
    const throwAt = conf.multiShot ? (conf.shotTimes?.[0] ?? 0.14) : (conf.throwAt ?? 0.58);
    const galleryThrow = conf.galleryThrow ?? throwAt;
    state.attack = {
      kind,
      conf,
      mod,
      flip,
      originX: state.px,
      t: conf.multiShot ? span.from : 0,
      span,
      lock,
      projectile: true,
      throwAt,
      galleryThrow,
      poseScale: conf.stream ? 1 : galleryThrow / Math.max(0.01, throwAt),
      shot: false,
      shotsFired: 0,
      fx: null,
      charge: conf.chargePal
        ? combatFx(spellCharge, {
          x: state.px,
          y: GROUND,
          flip,
          seed,
          palette: conf.chargePal,
        })
        : null,
      hits: [],
      nh: 0,
    };
    return;
  }

  if (conf.groundTarget) {
    state.attack = {
      kind,
      conf,
      mod,
      flip,
      originX: state.px,
      t: span.from,
      span,
      lock,
      groundTarget: true,
      strikeAt: conf.strikeAt ?? 0.06,
      hitAt: conf.hitAt ?? conf.strikeAt ?? 0.06,
      spiked: false,
      groundHit: false,
      strikeX: null,
      fx: null,
      charge: conf.castFx
        ? combatFx(conf.castFx, {
          x: state.px,
          y: GROUND,
          flip,
          seed,
          ...(conf.chargePal ? { palette: conf.chargePal } : {}),
        })
        : conf.chargePal
          ? combatFx(spellCharge, { x: state.px, y: GROUND, flip, seed, palette: conf.chargePal })
          : null,
      hits: [],
      nh: 0,
    };
    return;
  }

  state.attack = {
    kind,
    conf,
    mod,
    flip,
    originX: state.px,
    t: span.from,
    span,
    lock,
    projectile: false,
    fx: combatFx(mod, { x: state.px, y: GROUND, flip, seed }),
    charge: null,
    hits: (mod.act?.hits ?? []).map((h) => ({ ...h })).sort((a, b) => a.t - b.t),
    nh: 0,
  };
}

function attackPoseT(atk) {
  if (atk.projectile && atk.poseScale && !atk.conf.multiShot) {
    // compress cast into throwAt; never enter gallery flinch/linger poses
    return Math.min(atk.t * atk.poseScale, atk.galleryThrow ?? atk.throwAt);
  }
  return atk.t;
}

function attackFeetX(atk) {
  const pose = atk.mod.act?.poses ? poseAt(atk.mod.act.poses, attackPoseT(atk)) : null;
  const ox = Math.round(pose?.x ?? 0);
  return atk.originX + (atk.flip ? -ox : ox);
}

function foeX() {
  return fight === "train" ? train.x : boss.x;
}

function tryHitFoe(conf, opts = {}) {
  const dir = opts.dir ?? state.facing;
  const fromX = opts.fromX ?? (state.attack ? attackFeetX(state.attack) : state.px);
  const dx = foeX() - fromX;
  if (!opts.ignoreReach) {
    if (dx * dir < -8) return false;
    if (Math.abs(dx) > (conf.reach ?? 80)) return false;
  }

  if (fight === "train") {
    train.hits += 1;
    dummy.hit({
      push: conf.push ?? 2,
      straw: conf.straw ?? 12,
      flash: 0.08,
      y: -26,
    });
    state.shake = Math.max(state.shake, opts.shake ?? 1.4);
    syncHud();
    return true;
  }

  if (boss.hp <= 0 || boss.phase === "dead") return false;
  boss.hp = Math.max(0, boss.hp - conf.dmg);
  boss.hitFlash = 0.18;
  boss.x = clamp(boss.x + dir * 12, FLOOR_L + 40, FLOOR_R);
  state.shake = Math.max(state.shake, opts.shake ?? 2.2);
  syncHud();
  if (boss.hp <= 0) {
    boss.phase = "dead";
    boss.t = 0;
    showBanner("击破", 1.4);
    setTimeout(() => { if (mode === "play") endFight(true); }, 900);
  }
  return true;
}

function updateFxBag(dt) {
  for (let i = fxBag.length - 1; i >= 0; i--) {
    const bag = fxBag[i];
    bag.life -= dt;
    if (bag.followFoe) bag.x = foeX();
    if (bag.stickCaster) {
      // stick to caster feet so HAND follows jump / move
      bag.x = state.attack ? attackFeetX(state.attack) : state.px;
      bag.y = playerFeetY();
    }
    if (bag.arcToFoe) {
      // always aim at the foe — never follow walk-facing (that shoots the wrong way)
      const pt = foeArcLocal(bag.x, bag.y);
      bag.flip = pt.flip;
      bag.fx.options.toX = pt.toX;
      bag.fx.options.toY = pt.toY;
    } else if (bag.stickCaster) {
      bag.flip = state.facing < 0;
    }
    bag.fx.options.x = bag.x;
    bag.fx.options.y = bag.y;
    bag.fx.options.flip = bag.flip;
    bag.fx.update(dt);
    if (bag.hitEvery > 0 && bag.conf) {
      bag.hitAcc += dt;
      while (bag.hitAcc >= bag.hitEvery) {
        bag.hitAcc -= bag.hitEvery;
        tryHitFoe(bag.conf, {
          ignoreReach: true,
          fromX: bag.x,
          shake: 1.6,
        });
      }
    }
    if (bag.life <= 0 || bag.fx.done()) fxBag.splice(i, 1);
  }
}

function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.age += dt;

    if (s.stream) {
      // stick the cone to the mouth while the cast lasts
      if (s.atkRef && state.attack === s.atkRef) {
        const m = mouthAnchor(s.atkRef, s.conf);
        s.x = m.x;
        s.y = m.y;
        s.face = m.face;
      }
      s.fx.options.x = s.x;
      s.fx.options.y = s.y;
      s.fx.options.flip = s.face < 0;
      s.fx.update(dt);

      const tx = foeX();
      const along = (tx - s.x) * s.face;
      if (!s.didHit && along > 6 && along < (s.reach ?? 100)) {
        s.didHit = true;
        tryHitFoe(s.conf, { ignoreReach: true, dir: s.face, fromX: s.x, shake: 2.2 });
        parkFx(
          combatFx(s.boomFx, {
            x: tx,
            y: GROUND + (s.boomY ?? -10),
            seed: (Math.random() * 1e6) | 0,
            ...(s.boomOpts || {}),
          }),
          tx,
          GROUND + (s.boomY ?? -10),
          false,
          s.boomLife ?? 0.7,
        );
      }
      if (s.age >= (s.streamLife ?? 1) || (s.atkRef && state.attack !== s.atkRef && s.age > 0.2)) {
        try { s.fx.stop?.(); } catch { /* ignore */ }
        shots.splice(i, 1);
      }
      continue;
    }

    const prev = s.x;
    s.x += s.face * s.spd * dt;
    s.fx.options.x = s.x;
    s.fx.options.y = s.y;
    s.fx.options.flip = s.face < 0;
    s.fx.update(dt);

    // explode only on contact (crossed or overlapping the foe)
    const tx = foeX();
    const hitR = s.hitR ?? 18;
    const hit =
      Math.abs(tx - s.x) < hitR ||
      (Math.sign(tx - prev) !== 0 && Math.sign(tx - prev) !== Math.sign(tx - s.x));
    if (hit) {
      tryHitFoe(s.conf, { ignoreReach: true, dir: s.face, fromX: s.x, shake: 2.0 });
      const by = GROUND + (s.boomY ?? 0);
      parkFx(
        combatFx(s.boomFx, {
          x: tx,
          y: by,
          seed: (Math.random() * 1e6) | 0,
          ...(s.boomOpts || {}),
        }),
        tx,
        by,
        false,
        s.boomLife ?? 1.1,
      );
      shots.splice(i, 1);
      continue;
    }
    // missed / off-screen: fade out, no boom
    if (s.x < -80 || s.x > VW + 80 || s.age > 4) shots.splice(i, 1);
  }
}

function hurtPlayer(dmg) {
  if (fight === "train") return; // dummy never hurts you
  if (state.iFrames > 0 || mode !== "play") return;
  state.hp = Math.max(0, state.hp - dmg);
  state.iFrames = 0.7;
  state.shake = Math.max(state.shake, 2.8);
  const dir = Math.sign(state.px - boss.x) || -state.facing;
  state.px = clamp(state.px + dir * 18, FLOOR_L, FLOOR_R);
  syncHud();
  if (state.hp <= 0) {
    showBanner("倒下", 1.2);
    setTimeout(() => { if (mode === "play") endFight(false); }, 800);
  }
}

function updateBoss(dt) {
  if (fight !== "boss") return;
  if (boss.hitFlash > 0) boss.hitFlash -= dt;
  if (boss.hitCd > 0) boss.hitCd -= dt;
  boss.t += dt;

  if (boss.fx) {
    boss.fx.options.x = boss.x;
    boss.fx.options.y = GROUND;
    boss.fx.options.flip = boss.facing < 0;
    boss.fx.update(dt);
  }

  if (boss.phase === "dead") return;

  const dx = state.px - boss.x;
  boss.facing = dx >= 0 ? 1 : -1;
  const dist = Math.abs(dx);

  if (boss.phase === "idle") {
    if (dist > 54) boss.x = clamp(boss.x + boss.facing * 46 * dt, FLOOR_L + 30, FLOOR_R - 30);
    else if (boss.t > 0.7) {
      boss.phase = "wind";
      boss.t = 0;
    }
  } else if (boss.phase === "wind") {
    // squash telegraph — slime holds then lunges
    if (boss.t >= 0.4) {
      boss.phase = "lunge";
      boss.t = 0;
    }
  } else if (boss.phase === "lunge") {
    boss.x = clamp(boss.x + boss.facing * 160 * dt, FLOOR_L + 30, FLOOR_R - 30);
    if (boss.hitCd <= 0 && dist < 36) {
      hurtPlayer(14);
      boss.hitCd = 0.7;
    }
    if (boss.t >= 0.38) {
      boss.phase = "recover";
      boss.t = 0;
    }
  } else if (boss.phase === "recover") {
    if (boss.t >= 0.65) {
      boss.phase = "idle";
      boss.t = 0;
    }
  }

  // body bump while idle
  if (boss.phase === "idle" && boss.hitCd <= 0 && dist < 28) {
    hurtPlayer(10);
    boss.hitCd = 0.9;
  }
}

function readMove() {
  let mx = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
  return mx;
}

function updateJump(dt) {
  if (onGround() && state.vy <= 0) {
    state.py = 0;
    state.vy = 0;
    return;
  }
  state.vy -= GRAVITY * dt;
  state.py += state.vy * dt;
  if (state.py <= 0) {
    state.py = 0;
    state.vy = 0;
  }
}

function airPose() {
  const base = heroClass === "archer" ? IDLE_BOW : isMageKit() ? IDLE_MAGE : IDLE_SWORD;
  const rising = state.vy > 40;
  return {
    ...base,
    crouch: rising ? -1 : 2,
    lean: state.facing * 2,
    ffx: 4,
    ffy: rising ? -8 : -2,
    fbx: -4,
    fby: rising ? -6 : -2,
    toeB: !rising,
  };
}

function dodgePose() {
  const base = heroClass === "archer" ? IDLE_BOW : isMageKit() ? IDLE_MAGE : IDLE_SWORD;
  return {
    ...base,
    crouch: 6,
    lean: state.dodgeDir * 5,
    fx: state.dodgeDir * 8,
    fy: -12,
    bx: -state.dodgeDir * 6,
    by: -14,
    ffx: 10,
    fbx: -9,
    toeB: true,
    ghost: 1,
  };
}

function update(dt) {
  if (state.bannerT > 0) {
    state.bannerT -= dt;
    if (state.bannerT <= 0) $("#banner").hidden = true;
  }
  if (mode === "pause" || mode === "title" || mode === "skills") return;
  if (mode === "over") return;

  state.time += dt;
  if (state.iFrames > 0) state.iFrames -= dt;
  if (state.dodgeCd > 0) state.dodgeCd -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 10);

  if (fight === "train") dummy.step(dt);

  if (state.dodgeT > 0) {
    state.dodgeT -= dt;
    state.px = clamp(state.px + state.dodgeDir * DODGE_SPD * dt, FLOOR_L, FLOOR_R);
    updateJump(dt);
    updateShots(dt);
    updateFxBag(dt);
    updateBoss(dt);
    return;
  }

  if (state.attack) {
    const atk = state.attack;
    const spd = atk.conf.speed || 1;
    const t0 = atk.t;
    atk.t += dt * spd;
    const step = t0 < 0 ? atk.t : dt * spd;
    if (atk.fx && atk.t >= 0) atk.fx.update(step);
    if (atk.charge && atk.t >= 0) atk.charge.update(step);

    if (atk.projectile) {
      if (atk.conf.multiShot) {
        const times = atk.conf.shotTimes || [];
        while (atk.shotsFired < times.length && atk.t >= times[atk.shotsFired]) {
          spawnProjectile(atk);
          atk.shotsFired++;
        }
      } else if (!atk.shot && atk.t >= atk.throwAt) {
        spawnProjectile(atk);
        atk.shot = true;
        if (atk.charge) {
          atk.charge.stop();
          parkFx(atk.charge, atk.originX, GROUND, atk.flip, 0.35);
          atk.charge = null;
        }
      }
    }

    if (atk.groundTarget) {
      if (!atk.spiked && atk.t >= atk.strikeAt) {
        spawnGroundStrike(atk);
        atk.spiked = true;
      }
      if (!atk.groundHit && atk.t >= atk.hitAt) {
        // follow DoT ticks from fxBag — skip the one-shot ground hit
        if (!atk.conf.hitEvery) applyGroundHit(atk);
        atk.groundHit = true;
        if (atk.charge) {
          atk.charge.stop();
          parkFx(atk.charge, atk.originX, GROUND, atk.flip, 0.5);
          atk.charge = null;
        }
      }
    }

    const tt = atk.t;
    for (; atk.nh < atk.hits.length && atk.hits[atk.nh].t <= tt; atk.nh++) {
      const h = atk.hits[atk.nh];
      if (h.target === false) {
        if (h.amp) state.shake = Math.max(state.shake, h.amp * 0.45);
        continue;
      }
      tryHitFoe({
        ...atk.conf,
        push: h.push ?? atk.conf.push,
        straw: h.straw ?? atk.conf.straw,
        dmg: atk.conf.multiHit ? atk.conf.dmg : atk.conf.dmg,
      });
    }

    // unlock as soon as lock time is hit — gallery linger stays in fxBag
    if (atk.t >= (atk.lock ?? atk.span.to)) {
      releaseAttack();
    }
    // allow air control while attacking
    const mx = readMove();
    if (mx && !onGround()) {
      state.facing = mx > 0 ? 1 : -1;
      state.px = clamp(state.px + mx * MOVE_SPD * 0.85 * dt, FLOOR_L, FLOOR_R);
    }
  } else {
    const mx = readMove();
    state.moving = mx !== 0 && onGround();
    if (mx) {
      state.facing = mx > 0 ? 1 : -1;
      state.px = clamp(state.px + mx * MOVE_SPD * dt, FLOOR_L, FLOOR_R);
      if (onGround()) state.walkT += dt;
    }
  }

  updateJump(dt);
  updateShots(dt);
  updateFxBag(dt);
  updateBoss(dt);
}

function paintPose(f, x, y, flip, pose, flash = false) {
  const r = posed(pose);
  const BX = Math.round(x), BY = Math.round(y);
  for (let i = 0; i < r.n; i++) {
    const px = flip ? BX - r.xs[i] - 1 : BX + r.xs[i];
    const py = BY + r.ys[i];
    if (px < 0 || py < 0 || px >= f.w || py >= f.h) continue;
    f.color[py * f.w + px] = flash ? 0xffffffff : r.color[i];
  }
}

const groundBake = new Uint32Array(VW * VH);
const floorGlow = [];
(function bakeGround() {
  for (let y = 0; y < VH; y++) {
    for (let x = 0; x < VW; x++) {
      const gy = y + ((x >> 4) & 1);
      const brick = ((x >> 4) ^ (gy >> 3)) & 1;
      let c = brick ? 0xff2a2434 : 0xff221c2a;
      if (y > GROUND) c = ((x + y) & 7) === 0 ? 0xff1a1420 : 0xff141018;
      else if (y > GROUND - 3) c = 0xff3a3248;
      groundBake[y * VW + x] = c;
    }
  }
  for (let x = FLOOR_L - 20; x < FLOOR_R + 20; x++) {
    if (x < 0 || x >= VW) continue;
    floorGlow.push((GROUND + 1) * VW + x);
  }
})();

function drawGround(f) {
  f.color.set(groundBake);
  f.light.fill(0);
  for (let i = 0; i < floorGlow.length; i++) f.light[floorGlow[i]] = 0xff182038;
}

function drawShadow(f, x, y, w = 12) {
  const sy = y | 0;
  if (sy < 0 || sy >= VH) return;
  for (let dx = -w; dx <= w; dx++) {
    const px = (x + dx) | 0;
    if (px < 0 || px >= VW) continue;
    const a = Math.max(40, 120 - Math.abs(dx) * 6);
    const i = sy * VW + px;
    const d = f.color[i];
    f.color[i] = ((Math.max(d >>> 24, a)) << 24) | (d & 0xffffff);
  }
}

function drawDummy(f) {
  drawShadow(f, train.x, GROUND + 1, 12);
  dummy.draw(f.color, VW, VH, train.x, GROUND, false);
  dummy.drawStraw(f.color, VW, VH, train.x, GROUND, false);
}

function drawBossBody(f) {
  if (!boss.fx) return;
  if (boss.phase === "dead" && boss.t > 1.2 && ((boss.t * 10) | 0) % 2 === 0) return;
  if (boss.hitFlash > 0 && ((boss.hitFlash * 28) | 0) % 2 === 0) return;
  drawShadow(f, boss.x, GROUND + 1, 16);
  boss.fx.options.x = boss.x;
  boss.fx.options.y = GROUND;
  boss.fx.options.flip = boss.facing < 0;
  boss.fx.draw(f, "back");
  boss.fx.draw(f, "front");
}

function drawPlayer(f, playerX) {
  const blink = state.iFrames > 0 && ((state.iFrames * 18) | 0) % 2 === 0;
  if (blink) return;
  const feetY = playerFeetY();
  const shadowW = onGround() ? 11 : Math.max(6, 11 - (state.py / 18) | 0);
  drawShadow(f, playerX, GROUND + 1, shadowW);
  if (state.attack) {
    const atk = state.attack;
    const pose = atk.mod.act?.poses ? poseAt(atk.mod.act.poses, attackPoseT(atk)) : idlePose();
    const bodyY = feetY + Math.round(pose.y ?? 0);
    if (atk.fx && atk.t >= 0) {
      atk.fx.options.x = atk.originX;
      atk.fx.options.y = feetY;
      atk.fx.options.flip = atk.flip;
      atk.fx.draw(f, "back");
    }
    if (atk.charge && atk.t >= 0) {
      atk.charge.options.x = atk.originX;
      atk.charge.options.y = feetY;
      atk.charge.options.flip = atk.flip;
      atk.charge.draw(f, "back");
    }
    paintPose(f, playerX, bodyY, atk.flip, { ...pose, x: 0, y: 0 });
    if (atk.fx && atk.t >= 0) atk.fx.draw(f, "front");
    if (atk.charge && atk.t >= 0) atk.charge.draw(f, "front");
  } else {
    const flip = state.facing < 0;
    const pose = state.dodgeT > 0
      ? dodgePose()
      : !onGround()
        ? airPose()
        : state.moving
          ? poseAt(walkCycle(), state.walkT % 0.48)
          : idlePose();
    paintPose(f, playerX, feetY, flip, pose);
  }
}

function drawBag(f) {
  for (const bag of fxBag) {
    bag.fx.options.x = bag.x;
    bag.fx.options.y = bag.y;
    bag.fx.options.flip = bag.flip;
    bag.fx.draw(f, "back");
  }
  for (const s of shots) {
    s.fx.options.x = s.x;
    s.fx.options.y = s.y;
    s.fx.options.flip = s.face < 0;
    s.fx.draw(f, "back");
  }
  for (const bag of fxBag) bag.fx.draw(f, "front");
  for (const s of shots) s.fx.draw(f, "front");
}

function render() {
  // bake copies color; drawGround clears light — skip full clearFrame fill
  const f = frame;
  drawGround(f);

  const sh = state.shake;
  const ox = sh ? ((Math.random() - 0.5) * sh) | 0 : 0;
  const oy = sh ? ((Math.random() - 0.5) * sh) | 0 : 0;

  const playerX = state.attack ? attackFeetX(state.attack) : state.px;
  const otherX = foeX();

  const drawFoe = () => {
    if (fight === "train") drawDummy(f);
    else drawBossBody(f);
  };

  if (otherX < playerX) {
    drawFoe();
    drawPlayer(f, playerX);
  } else {
    drawPlayer(f, playerX);
    drawFoe();
  }
  drawBag(f);

  composite(f, img.data, null);
  if (ox || oy) ctx.clearRect(0, 0, VW, VH);
  ctx.putImageData(img, ox, oy);
}

const SLOT_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6"];

window.addEventListener("keydown", (e) => {
  if (!e.repeat) keys.add(e.code);
  if (e.code === "Escape") {
    e.preventDefault();
    if (mode === "play") pauseGame();
    else if (mode === "pause") resumeGame();
    else if (mode === "skills") quitToTitle();
    return;
  }
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
  if (mode === "title" && (e.code === "Enter" || e.code === "Space")) openSkillPicker("train");
  if (mode === "skills" && e.code === "Enter" && loadout.length) {
    begin(pendingFight);
    return;
  }
  if (mode !== "play") return;
  if (e.repeat) return;
  if (e.code === "KeyW" || e.code === "ArrowUp") {
    e.preventDefault();
    tryJump();
    return;
  }
  if (e.code === "KeyJ") {
    e.preventDefault();
    startBasicAttack();
    return;
  }
  if (e.code === "KeyK") {
    e.preventDefault();
    tryDodge();
    return;
  }
  const slot = SLOT_KEYS.indexOf(e.code);
  if (slot >= 0 && loadout[slot]) {
    e.preventDefault();
    startAttack(loadout[slot]);
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  keys.clear();
  if (mode === "play") pauseGame();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) keys.clear();
});

$("#class-mage")?.addEventListener("click", () => setHeroClass("mage"));
$("#class-storm")?.addEventListener("click", () => setHeroClass("storm"));
$("#start-train").addEventListener("click", () => openSkillPicker("train"));
$("#start-boss").addEventListener("click", () => openSkillPicker("boss"));
$("#again").addEventListener("click", () => openSkillPicker(fight));
$("#resume").addEventListener("click", resumeGame);
$("#quit").addEventListener("click", quitToTitle);
$("#over-quit").addEventListener("click", quitToTitle);
$("#skills-back").addEventListener("click", quitToTitle);
$("#skills-go").addEventListener("click", () => {
  if (loadout.length) begin(pendingFight);
});

applyClassKit();
syncHint();
preview = new SkillPreview($("#preview"));

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    if (mode === "skills") {
      preview?.tick(dt);
      // skills panel covers the stage — skip full combat raster
    } else if (mode === "title" || mode === "over") {
      // idle menus: no sim / no putImageData
    } else {
      update(dt);
      render();
    }
  } catch (err) {
    console.error(err);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
