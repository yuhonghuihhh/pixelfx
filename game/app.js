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
import * as arcaneBeam from "../src/fx/arcane/arcane-beam.js";
import * as arcaneMissiles from "../src/fx/arcane/arcane-missiles.js";
import * as arcaneOrb from "../src/fx/arcane/arcane-orb.js";
import * as manaBurst from "../src/fx/arcane/mana-burst.js";
import * as runeCircle from "../src/fx/arcane/rune-circle.js";
import * as magicCircleCast from "../src/fx/arcane/magic-circle-cast.js";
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
import * as blizzardVortex from "../src/fx/ice/blizzard-vortex.js";
import * as freezeFx from "../src/fx/ice/freeze.js";
import * as snowBurst from "../src/fx/ice/snowflake-burst.js";
import * as smite from "../src/fx/holy/smite.js";
import * as holyPillar from "../src/fx/holy/holy-pillar.js";
import * as lightningStrike from "../src/fx/lightning/lightning-strike.js";
import * as zapHit from "../src/fx/lightning/zap-hit.js";
import * as chainLightning from "../src/fx/lightning/chain-lightning.js";
import * as thunderclap from "../src/fx/lightning/thunderclap.js";
import * as ballLightning from "../src/fx/lightning/ball-lightning.js";
import * as stormCloud from "../src/fx/lightning/storm-cloud.js";
import * as forceField from "../src/fx/scifi/force-field.js";
import * as hitSpark from "../src/fx/impacts/hit-spark.js";
import * as eyeballCritter from "../src/fx/critters/eyeball.js";
import * as slimeCritter from "../src/fx/critters/slime.js";
import * as jellyfishCritter from "../src/fx/critters/jellyfish.js";
import * as boulder from "../src/fx/nature/boulder.js";
import * as acidSplash from "../src/fx/nature/acid-splash.js";
import * as implosion from "../src/fx/explosions/implosion.js";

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
/** Ice lance / low hazards: jump above this py to clear (peak jump ~44). */
const LANCE_Y = GROUND - 16;
const LANCE_JUMP_CLEAR = 20;
const SPIKE_JUMP_CLEAR = 18;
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
const COMBAT_FX = { simHz: 30 };
const FX_BAG_MAX = 8;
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
  return id === "mage" || id === "storm" || id === "arcane";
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
  hp: 120,
  hpMax: 120,
  iFrames: 0,
  attack: null,
  dodgeT: 0,
  dodgeCd: 0,
  dodgeDir: 1,
  shake: 0,
  bannerT: 0,
  time: 0,
  iceStacks: 0,
  freezeT: 0,
  combo: 0,
  comboT: 0,
  buffT: 0, // perfect-dodge damage window
  hitStop: 0,
};

function onGround() {
  return state.py <= 0 && state.vy <= 0;
}

function tryJump() {
  if (mode !== "play" || !onGround()) return;
  if (state.freezeT > 0 || state.dodgeT > 0) return;
  if (state.attack && !state.attack.conf?.moveFree) return;
  state.vy = JUMP_SPD;
  state.py = Math.max(state.py, 0.01);
}

function inBossDangerLane() {
  if (fight !== "boss") return false;
  if (boss.warnX0 != null && boss.warnX1 != null && (boss.skill === "lance" || boss.skill === "spikes")) {
    const a = Math.min(boss.warnX0, boss.warnX1) - 24;
    const b = Math.max(boss.warnX0, boss.warnX1) + 24;
    return state.px >= a && state.px <= b;
  }
  if (boss.aimX != null) return Math.abs(state.px - boss.aimX) < 52;
  return Math.abs(state.px - boss.x) < 70;
}

/** Perfect dodge: slip the telegraph / first frames of a cast. */
function canPerfectDodge() {
  if (fight !== "boss" || boss.phase === "dead") return false;
  if (boss.phase === "wind") {
    // only the commit window — early dodge is free but not "perfect"
    return boss.t >= boss.windDur - 0.45 && inBossDangerLane();
  }
  if (boss.phase === "cast") return boss.t < 0.28 && inBossDangerLane();
  return false;
}

function onPerfectDodge() {
  state.iFrames = Math.max(state.iFrames, 0.65);
  state.buffT = 3.0;
  state.combo = Math.max(1, state.combo) + 3;
  state.comboT = 3.2;
  state.shake = Math.max(state.shake, 3.6);
  state.dodgeCd = Math.min(state.dodgeCd, 0.18);
  // cancel uncommitted cast → long punish window
  if (boss.phase === "wind") {
    clearBossAtkFx();
    boss.phase = "recover";
    boss.t = 0;
    boss.recoverDur = 1.15;
    boss.warn = 0;
    boss.skill = null;
    boss.aimX = null;
    boss.warnX0 = null;
    boss.warnX1 = null;
  }
  parkFx(
    combatFx(hitSpark, {
      x: state.px,
      y: playerFeetY() - 18,
      seed: (Math.random() * 1e6) | 0,
      height: 36,
    }),
    state.px,
    playerFeetY() - 18,
    false,
    0.45,
  );
  showBanner("完美闪避", 0.65);
  syncHud();
}

function tryDodge() {
  if (mode !== "play") return;
  if (state.freezeT > 0) return;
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
  if (canPerfectDodge()) onPerfectDodge();
}

function notePlayerHit(baseDmg) {
  state.combo += 1;
  state.comboT = 2.4;
  state.hitStop = Math.max(state.hitStop, state.combo >= 8 ? 0.055 : 0.03);
  const buff = state.buffT > 0 ? 1.45 : 1;
  const scale = buff * (1 + Math.min(0.55, (state.combo - 1) * 0.045));
  syncHud();
  return Math.max(1, Math.round(baseDmg * scale));
}

function playerFeetY() {
  return GROUND - Math.round(state.py);
}

/** Residual VFX that keep playing after the player unlocks. */
const fxBag = [];
/** Homing projectiles (fireball etc). */
const shots = [];
/** Lingering burn DoT on the current foe (train dummy / boss). */
const foeBurn = { t: 0, every: 0.35, acc: 0, dmg: 4 };

function applyFoeBurn(conf) {
  if (!conf?.burnLife) return;
  foeBurn.t = Math.max(foeBurn.t, conf.burnLife);
  foeBurn.every = conf.burnEvery ?? 0.35;
  foeBurn.dmg = conf.burnDmg ?? Math.max(3, ((conf.dmg ?? 6) / 2) | 0);
  foeBurn.acc = Math.min(foeBurn.acc, foeBurn.every * 0.5);
}

function updateFoeBurn(dt) {
  if (foeBurn.t <= 0) return;
  foeBurn.t -= dt;
  foeBurn.acc += dt;
  let ticks = 0;
  while (foeBurn.acc >= foeBurn.every && ticks < 3) {
    foeBurn.acc -= foeBurn.every;
    ticks++;
    tryHitFoe(
      { dmg: foeBurn.dmg, push: 0.35, straw: 3 },
      { ignoreReach: true, shake: 0.9 },
    );
  }
}

/** Training dummy (pixelfx straw Target). */
let dummy = new Target(0, 7);
const train = {
  x: DUMMY_X,
  hits: 0,
};

/** Boss is the floating eyeball — multi-skill kit with ground telegraphs. */
const boss = {
  x: 480,
  facing: -1,
  hp: 220,
  hpMax: 220,
  phase: "idle",
  t: 0,
  hitFlash: 0,
  hitCd: 0,
  name: "眼球",
  fx: null,
  aimX: null,
  warn: 0,
  skill: null,
  lastSkill: null,
  windDur: 1,
  recoverDur: 1.2,
  /** false once the death FX swallows the body */
  visible: true,
  /** death → next-stage handshake id */
  deathGen: 0,
  /** dungeon | stars */
  bg: "dungeon",
  /** blocks life-steal casts while > 0 */
  stealCd: 0,
};

/** Current Boss stage (1-based). Death advances to the next gate. */
let bossStage = 1;

/** Active form from BOSS_FORMS (creature + skill kit + bg). */
let bossForm = null;

const BOSS_COUNT = 3;

function bossDisplayName() {
  return `第${bossStage}/${BOSS_COUNT}关 · ${boss.name}`;
}

function bossDmg(base) {
  const mul = bossForm?.dmgMul ?? 1;
  return Math.max(1, Math.round(base * mul));
}

// Exactly 3 bosses: easy → mid → brutal final. VFX stay off mage kits.
const BOSS_FORMS = [
  {
    // 1: readable tutorial — short gaps so you can practice perfect dodge
    name: "史莱姆",
    bg: "stars",
    hp: 110,
    idleGap: 1.15,
    dmgMul: 0.7,
    contact: 3,
    healNext: 45,
    critter: slimeCritter,
    critterOpts: { hop: 18 },
    deathPal: ["#061412", "#0b2f2b", "#12594a", "#1f8f4f", "#47c752", "#a6f06a", "#f0ffd2", "#ffffff"],
    skills: {
      acid: { wind: 1.35, recover: 1.05, close: 0.55, mid: 0.4, far: 0.25, label: "酸液" },
    },
  },
  {
    // 2: two skills, tighter cadence
    name: "眼球",
    bg: "stars",
    hp: 220,
    idleGap: 0.85,
    dmgMul: 1.05,
    contact: 5,
    healNext: 30,
    critter: eyeballCritter,
    critterOpts: { hover: 42 },
    deathPal: ["#06140c", "#0c2a14", "#1a4820", "#2a6a28", "#3fae3a", "#9be05a", "#e8ffb0", "#ffffff"],
    skills: {
      boulder: { wind: 1.25, recover: 0.95, close: 0.2, mid: 0.45, far: 0.5, label: "巨石" },
      spike: { wind: 1.1, recover: 0.85, close: 0.55, mid: 0.35, far: 0.2, label: "地刺" },
    },
  },
  {
    // 3: final 水母 — aggressive but jumpable / perfect-dodgeable
    name: "水母",
    bg: "stars",
    hp: 480,
    idleGap: 0.55,
    dmgMul: 1.45,
    contact: 8,
    healNext: 0,
    /** jellyfish origin sits high in the sprite — lift so tentacles hang to the floor */
    yOff: -52,
    critter: jellyfishCritter,
    critterOpts: {},
    deathPal: ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"],
    skills: {
      lance: { wind: 0.95, recover: 0.7, close: 0.2, mid: 0.4, far: 0.55, label: "冰枪" },
      spikes: { wind: 1.55, recover: 0.95, close: 0.5, mid: 0.35, far: 0.25, label: "冰刺" },
      vortex: { wind: 1.2, recover: 1.0, close: 0.4, mid: 0.4, far: 0.3, label: "暴风雪漩涡" },
    },
  },
];

function currentBossForm() {
  return BOSS_FORMS[clamp(bossStage - 1, 0, BOSS_FORMS.length - 1)];
}

function applyBossForm() {
  bossForm = currentBossForm();
  boss.name = bossForm.name;
  boss.bg = bossForm.bg;
  boss.hpMax = bossForm.hp;
  boss.hp = bossForm.hp;
}

function bossFeetY() {
  return GROUND + (bossForm?.yOff ?? 0);
}

function makeBossFx() {
  const form = bossForm || currentBossForm();
  return combatFx(form.critter, {
    x: boss.x,
    y: bossFeetY(),
    flip: true,
    seed: (Math.random() * 1e6) | 0,
    ...(form.critterOpts || {}),
  });
}

function bossBand(dist) {
  if (dist < 90) return "close";
  if (dist < 200) return "mid";
  return "far";
}

function pickBossSkill(dist) {
  const kit = (bossForm || currentBossForm()).skills;
  const band = bossBand(dist);
  const ids = Object.keys(kit);
  let total = 0;
  const weights = ids.map((id) => {
    let w = kit[id][band];
    if (id === boss.lastSkill) w *= 0.15;
    // life-steal stays almost off the table while on cooldown
    if (id === "steal" && (boss.stealCd ?? 0) > 0) w = 0;
    total += w;
    return w;
  });
  if (total <= 0) return ids.find((id) => id !== "steal") || ids[0];
  let r = Math.random() * total;
  for (let i = 0; i < ids.length; i++) {
    r -= weights[i];
    if (r <= 0) return ids[i];
  }
  return ids[ids.length - 1];
}

function lockBossAim() {
  boss.facing = state.px >= boss.x ? 1 : -1;
  boss.aimX = clamp(state.px, FLOOR_L + 24, FLOOR_R - 24);
  boss.warn = 0;
  // low thigh-height lane — jump clears it
  boss.warnY = LANCE_Y;
  if (boss.skill === "lance") {
    // full-screen straight shot — no range cap
    boss.warnX0 = boss.x;
    boss.warnX1 = boss.facing >= 0 ? FLOOR_R + 20 : FLOOR_L - 20;
  } else if (boss.skill === "spikes") {
    // long floor strip toward the locked aim (still readable as a lane)
    const reach = clamp(Math.abs(boss.aimX - boss.x) + 48, 140, 280);
    boss.warnX0 = boss.x;
    boss.warnX1 = boss.x + boss.facing * reach;
  } else {
    boss.warnX0 = boss.x;
    boss.warnX1 = boss.aimX;
  }
}

/** Stack ice hits → freeze (no snowburst VFX). */
function noteIceHit() {
  if (state.freezeT > 0) return;
  state.iceStacks = (state.iceStacks || 0) + 1;
  if (state.iceStacks < 3) return;
  state.iceStacks = 0;
  applyPlayerFreeze(2.2);
}

function applyPlayerFreeze(dur = 2.2) {
  state.freezeT = dur;
  if (state.attack) releaseAttack();
  state.vy = 0;
  // gallery freeze block stuck on the player
  parkFx(
    combatFx(freezeFx, {
      x: state.px,
      y: playerFeetY(),
      seed: (Math.random() * 1e6) | 0,
      simHz: 24,
    }),
    state.px,
    playerFeetY(),
    state.facing < 0,
    dur + 0.4,
    { uncap: true, stickCaster: true },
  );
  showBanner("冻结", 0.9);
  state.shake = Math.max(state.shake, 2.4);
}

function hurtAtAim(dmg, radius = 40) {
  if (boss.aimX == null) return;
  if (Math.abs(state.px - boss.aimX) < radius) hurtPlayer(bossDmg(dmg));
  state.shake = Math.max(state.shake, 1.8);
}

function healBoss(amount) {
  if (amount <= 0 || boss.phase === "dead") return 0;
  const before = boss.hp;
  boss.hp = Math.min(boss.hpMax, boss.hp + amount);
  const gained = boss.hp - before;
  if (gained > 0) syncHud();
  return gained;
}

/** Damage the player and return the HP actually taken (0 if blocked / i-frames). */
function drainPlayer(dmg) {
  if (fight === "train") return 0;
  if (state.iFrames > 0 || mode !== "play") return 0;
  if (activeShield()) {
    state.shake = Math.max(state.shake, 1.4);
    keepBossOutsideShield();
    return 0;
  }
  const taken = Math.min(state.hp, Math.max(0, dmg | 0));
  if (taken <= 0) return 0;
  state.hp -= taken;
  state.iFrames = 0.95;
  state.shake = Math.max(state.shake, 2.8);
  syncHud();
  if (state.hp <= 0) {
    showBanner("倒下", 1.2);
    setTimeout(() => { if (mode === "play") endFight(false); }, 800);
  }
  return taken;
}

/**
 * Custom life-drain: orbs rip out of the player and fly into the jellyfish.
 * Heal is capped low; cast rate is gated by stealCd + tiny pick weights.
 */
function spawnBossLifeSteal() {
  boss.facing = state.px >= boss.x ? 1 : -1;
  boss.stealCd = 8.5;
  clearBossAtkFx();
  // light drain — only a fraction returns as heal, hard-capped
  const taken = drainPlayer(bossDmg(10));
  if (taken <= 0) return;
  const healTotal = Math.min(8, Math.max(1, Math.ceil(taken * 0.28)));
  const n = 5;
  const orbs = Array.from({ length: n }, (_, i) => ({
    delay: 0.02 + i * 0.06,
    u: 0,
    arrived: false,
    jx: (Math.random() - 0.5) * 14,
    jy: (Math.random() - 0.5) * 16 - 6,
    heal: i < n - 1 ? Math.floor(healTotal / n) : healTotal - Math.floor(healTotal / n) * (n - 1),
  }));
  while (fxBag.length >= FX_BAG_MAX) {
    const old = fxBag.shift();
    try { old.fx?.stop?.(); } catch { /* ignore */ }
  }
  fxBag.push({
    kind: "lifeDrain",
    bossAtk: true,
    life: 1.35,
    age: 0,
    orbs,
    fx: null,
  });
  state.shake = Math.max(state.shake, 2.0);
}

function updateLifeDrain(bag, dt) {
  bag.age += dt;
  const fromX = state.px;
  const fromY = playerFeetY() - 26;
  const toX = boss.x;
  const toY = bossFeetY() - 18;
  for (const o of bag.orbs) {
    if (bag.age < o.delay || o.arrived) continue;
    o.u = Math.min(1, o.u + dt / 0.52);
    if (o.u >= 1) {
      o.arrived = true;
      healBoss(o.heal);
      boss.hitFlash = Math.max(boss.hitFlash, 0.1);
    }
  }
  bag.fromX = fromX;
  bag.fromY = fromY;
  bag.toX = toX;
  bag.toY = toY;
}

function drawLifeDrain(f, bag) {
  const fromX = bag.fromX ?? state.px;
  const fromY = bag.fromY ?? playerFeetY() - 26;
  const toX = bag.toX ?? boss.x;
  const toY = bag.toY ?? bossFeetY() - 18;
  // wound bloom on the player
  const wound = Math.max(0, 1 - bag.age / 0.55);
  if (wound > 0.05) {
    const wr = (5 + bag.age * 10) | 0;
    for (let dy = -wr; dy <= wr; dy++) {
      for (let dx = -wr; dx <= wr; dx++) {
        if (dx * dx + dy * dy > wr * wr) continue;
        const px = (fromX + dx) | 0, py = (fromY + dy) | 0;
        if (px < 0 || py < 0 || px >= VW || py >= VH) continue;
        const a = (90 * wound * (1 - Math.hypot(dx, dy) / (wr + 0.01))) | 0;
        const i = py * VW + px;
        if (a > (f.color[i] >>> 24)) f.color[i] = (a << 24) | 0x001828c8;
        f.light[i] = (f.light[i] & 0xffffff00) | Math.min(255, (f.light[i] & 255) + ((50 * wound) | 0));
      }
    }
  }
  for (const o of bag.orbs) {
    if (bag.age < o.delay || o.arrived) continue;
    const e = o.u * o.u * (3 - 2 * o.u); // smoothstep
    const arc = Math.sin(o.u * Math.PI) * 22;
    const x = fromX + (toX - fromX) * e + o.jx * (1 - e);
    const y = fromY + (toY - fromY) * e + o.jy * (1 - e) - arc;
    const trail = 5;
    for (let t = 0; t < trail; t++) {
      const k = t / trail;
      const tx = x - (toX - fromX) * 0.04 * k;
      const ty = y - (toY - fromY) * 0.04 * k + 1 * k;
      const px = tx | 0, py = ty | 0;
      if (px < 0 || py < 0 || px >= VW || py >= VH) continue;
      const a = (220 - t * 28) | 0;
      const i = py * VW + px;
      // violet → pink blood orbs (0xAABBGGRR)
      const rgb = t < 2 ? 0x00e8c0ff : 0x00b068e0;
      f.color[i] = (a << 24) | rgb;
      f.light[i] = (Math.min(255, 80 + (1 - k) * 120) << 16) | (40 << 8) | 140;
    }
  }
}

function clearBossAtkFx() {
  for (let i = fxBag.length - 1; i >= 0; i--) {
    if (!fxBag[i].bossAtk) continue;
    try { fxBag[i].fx.stop?.(); } catch { /* ignore */ }
    fxBag.splice(i, 1);
  }
}

/** Shared ground-zone park with optional delayed DoT onto the player. */
function parkBossZone(mod, opts = {}) {
  const x = boss.aimX ?? state.px;
  clearBossAtkFx();
  parkFx(
    combatFx(mod, {
      x,
      y: GROUND,
      seed: (Math.random() * 1e6) | 0,
      simHz: 30,
      ...(opts.fxOpts || {}),
    }),
    x,
    GROUND,
    false,
    opts.life ?? 2.2,
    {
      uncap: true,
      bossAtk: true,
      iceHit: !!opts.iceHit,
      hurtEvery: opts.hurtEvery ?? 0,
      hurtEveryAfter: opts.hurtEveryAfter,
      hurtDmg: bossDmg(opts.dmg ?? 8),
      hurtReach: opts.reach ?? 44,
      hurtAimX: x,
    },
  );
}

function spawnBossBoulder() {
  const face = boss.facing || (state.px >= boss.x ? 1 : -1);
  const flip = face < 0;
  const ox = boss.x;
  const land = boss.aimX ?? state.px;
  const along = Math.max(48, Math.abs(land - ox));
  let once = false;
  clearBossAtkFx();
  parkFx(
    combatFx(boulder, {
      x: ox,
      y: GROUND,
      flip,
      seed: (Math.random() * 1e6) | 0,
      toX: along,
      onImpact: (lx) => {
        if (once) return;
        once = true;
        const ix = ox + face * (lx ?? along);
        if (Math.abs(state.px - ix) < 40) hurtPlayer(bossDmg(12));
        state.shake = Math.max(state.shake, 2.0);
      },
    }),
    ox,
    GROUND,
    flip,
    2.2,
    { uncap: true, bossAtk: true },
  );
}

/** One ice spear — low lane; jump above LANCE_JUMP_CLEAR to dodge. */
function spawnBossIceLance() {
  const face = boss.facing || (state.px >= boss.x ? 1 : -1);
  const x = boss.x + face * 18;
  const y = boss.warnY ?? LANCE_Y;
  const seed = (Math.random() * 1e6) | 0;
  shots.push({
    x,
    y,
    spd: 520,
    face,
    conf: {},
    stream: false,
    bossShot: true,
    iceHit: true,
    jumpClear: LANCE_JUMP_CLEAR,
    hurt: bossDmg(15),
    fx: combatFx(iceLance, {
      x,
      y,
      flip: face < 0,
      seed,
      length: 34,
      simHz: 30,
    }),
    boomFx: null,
    hitR: 32,
    age: 0,
  });
  state.shake = Math.max(state.shake, 1.2);
}

function spawnBossIceSpikes() {
  const face = boss.facing || (state.px >= boss.x ? 1 : -1);
  const flip = face < 0;
  const ox = boss.warnX0 ?? boss.x;
  const end = boss.warnX1 ?? (boss.aimX ?? state.px);
  const reach = clamp(Math.abs(end - ox), 90, 220);
  clearBossAtkFx();
  parkFx(
    combatFx(iceSpikes, {
      x: ox,
      y: GROUND,
      flip,
      seed: (Math.random() * 1e6) | 0,
      reach,
      // short enough that a normal jump clears the tips
      height: 28,
      simHz: 24,
    }),
    ox,
    GROUND,
    flip,
    2.5,
    {
      uncap: true,
      bossAtk: true,
      iceHit: true,
      jumpClear: SPIKE_JUMP_CLEAR,
      hurtEvery: 0.35,
      hurtEveryAfter: 0.45,
      hurtDmg: bossDmg(12),
      hurtReach: 28,
      hurtAimX: end,
      hurtBeam: true,
    },
  );
  setTimeout(() => {
    if (fight !== "boss" || mode !== "play") return;
    if (state.py >= SPIKE_JUMP_CLEAR) return; // jumped over
    const a = Math.min(ox, end) - 20;
    const b = Math.max(ox, end) + 20;
    if (state.px >= a && state.px <= b) hurtPlayer(bossDmg(12), { ice: true });
    state.shake = Math.max(state.shake, 1.8);
  }, 520);
}

function fireBossSkill() {
  const id = boss.skill;
  if (id === "boulder") spawnBossBoulder();
  else if (id === "roots") {
    parkBossZone(rootSnare, {
      life: 1.5, dmg: 9, reach: 40, hurtEvery: 0.55, hurtEveryAfter: 0.2,
    });
  } else if (id === "spike") {
    parkBossZone(earthSpike, { life: 1.4, dmg: 14, reach: 38, fxOpts: { height: 56 } });
    setTimeout(() => {
      if (fight === "boss" && mode === "play") hurtAtAim(14, 38);
    }, 340);
  } else if (id === "acid") {
    parkBossZone(acidSplash, { life: 1.6, dmg: 12, reach: 40 });
    setTimeout(() => {
      if (fight === "boss" && mode === "play") hurtAtAim(12, 40);
    }, 220);
  } else if (id === "lance") {
    spawnBossIceLance();
  } else if (id === "spikes") {
    spawnBossIceSpikes();
  } else if (id === "vortex") {
    parkBossZone(blizzardVortex, {
      life: 2.6,
      dmg: 8,
      reach: 44,
      hurtEvery: 0.38,
      hurtEveryAfter: 0.12,
      iceHit: true,
      fxOpts: { height: 72, simHz: 20 },
    });
  }
}

/** Death: library Implosion (iris suck-in + pop), then advance to the next stage. */
function playBossDeath() {
  boss.phase = "dead";
  boss.t = 0;
  boss.warn = 0;
  boss.aimX = null;
  boss.skill = null;
  boss.visible = true;
  boss.deathGen += 1;
  const gen = boss.deathGen;
  clearBossAtkFx();
  state.shake = Math.max(state.shake, 3.6);
  showBanner("击破", 1.2);

  const ox = boss.x;
  const oy = GROUND - 40;
  const deathPal = (bossForm || currentBossForm()).deathPal;
  parkFx(
    combatFx(implosion, {
      x: ox,
      y: oy,
      seed: (Math.random() * 1e6) | 0,
      palette: deathPal,
      simHz: 30,
    }),
    ox,
    oy,
    false,
    1.9,
    { uncap: true },
  );

  setTimeout(() => {
    if (fight !== "boss" || boss.deathGen !== gen) return;
    boss.visible = false;
    try { boss.fx?.stop?.(); } catch { /* ignore */ }
  }, 420);

  setTimeout(() => {
    if (mode !== "play" || fight !== "boss" || boss.deathGen !== gen) return;
    if (bossStage >= BOSS_COUNT) {
      showBanner("通关", 1.4);
      endFight(true);
      return;
    }
    advanceBossStage();
  }, 1750);
}

/** Advance to the next of 3 bosses (or stop — final handled in playBossDeath). */
function advanceBossStage() {
  const heal = bossForm?.healNext ?? 28;
  bossStage += 1;
  applyBossForm();
  clearBossAtkFx();
  fxBag.length = 0;
  shots.length = 0;
  state.attack = null;
  state.hp = Math.min(state.hpMax, state.hp + heal);
  state.iFrames = 0.75;
  state.shake = 0;

  boss.x = clamp(state.px + 220, FLOOR_L + 80, FLOOR_R - 40);
  boss.facing = state.px >= boss.x ? 1 : -1;
  boss.phase = "idle";
  boss.t = 0.35;
  boss.hitFlash = 0;
  boss.hitCd = 0.9;
  boss.aimX = null;
  boss.warn = 0;
  boss.skill = null;
  boss.lastSkill = null;
  boss.stealCd = 0;
  boss.windDur = 1;
  boss.recoverDur = 1.2;
  boss.visible = true;
  try { boss.fx?.stop?.(); } catch { /* ignore */ }
  boss.fx = makeBossFx();

  syncHud();
  const tag = bossStage >= BOSS_COUNT ? "最终战" : `第 ${bossStage} 关`;
  showBanner(`${tag} · ${boss.name}`, 1.5);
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
    hitAt: 0.45,
    hitEvery: 0.4,
    aoeReach: 42,
    strikeFx: flamePillar,
    strikeOpts: { height: 120 },
    strikeLife: 2.4,
    strikeUncap: true,
    castFx: spellCharge,
    chargePal: PAL.fire,
    dmg: 11,
    speed: 1.15,
    lock: 0.85,
    push: 1.8,
    straw: 14,
  },
  breath: {
    // dragon breath: no cast — cone sprays straight from the mouth
    mod: {
      meta: { duration: 1.15 },
      act: {
        poses: [
          [0, { ...READY, lean: 5, crouch: 2, fx: 11, fy: -20, bx: 8, by: -18, armsFront: true }],
          [0.55, { ...READY, lean: 6, crouch: 3, fx: 12, fy: -18, bx: 9, by: -16, armsFront: true }],
          [1.15, { ...READY, lean: 3, crouch: 1, fx: 10, fy: -22, bx: 7, by: -20, armsFront: true }],
        ],
      },
    },
    projectile: true,
    stream: true,
    throwAt: 0,
    galleryThrow: 0,
    lock: 1.1,
    // per-tick burn only while the cone stays on the foe
    dmg: 7,
    hitEvery: 0.18,
    speed: 1,
    ballSpd: 0,
    shotFx: fireBreath,
    mouthX: 13,
    mouthY: -30,
    streamLife: 1.15,
    reach: 130,
    boomFx: smallBoom,
    boomOpts: { size: 0.35 },
    boomLife: 0.4,
    push: 1.2,
    straw: 8,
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
    strikeAt: 0.2,
    hitAt: 0.2,
    hitEvery: 0.5,
    aoeReach: 48,
    strikeFx: fireTornado,
    strikeOpts: { height: 64 },
    strikeLife: 1.8,
    castFx: spellCharge,
    chargePal: PAL.fire,
    dmg: 12,
    speed: 1.2,
    lock: 0.7,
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
    stickCaster: true,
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
  shield: {
    // force dome: follows caster, blocks hits, keeps foes outside
    mod: {
      meta: { duration: 0.5 },
      act: {
        poses: [
          [0, { ...READY, crouch: 2, lean: 1, fx: -8, fy: -36, bx: 8, by: -36, armsFront: true }],
          [0.2, { ...READY, crouch: 3, fx: -10, fy: -38, bx: 10, by: -38, armsFront: true }],
          [0.5, { ...READY, crouch: 1, fx: 8, fy: -22, bx: 6, by: -20, armsFront: true }],
        ],
      },
    },
    groundTarget: true,
    aoeAt: "self",
    noHit: true,
    stickCaster: true,
    shield: true,
    shieldR: 50,
    strikeAt: 0.06,
    hitAt: 9,
    strikeFx: forceField,
    strikeOpts: { radius: 48, palette: PAL.electric, impact: false },
    strikeLife: 3.6,
    strikeUncap: true,
    moveFree: true,
    dmg: 0,
    speed: 1.2,
    lock: 0.12,
    push: 0,
    straw: 0,
  },
  // —— arcane mage ——
  missiles: {
    mod: {
      meta: { duration: 0.32 },
      act: {
        poses: [
          [0, { ...READY, lean: 3, crouch: 2, fx: 12, fy: -22, bx: -4, by: -22, armsFront: true }],
          [0.1, { ...READY, lean: 5, crouch: 3, fx: 16, fy: -24, bx: -6, by: -20, armsFront: true }],
          [0.32, { ...READY, lean: 2, fx: 10, fy: -20, bx: 4, by: -18, armsFront: true }],
        ],
      },
    },
    groundTarget: true,
    aoeAt: "self",
    lockFoe: true,
    arcToFoe: true,
    // leave the hand once — do not stick to caster jump/move
    strikeAt: 0.04,
    noHit: true, // damage when the bolt lands (hitAfter), not on attack lock
    hitFlight: true,
    strikeFx: arcaneMissiles,
    strikeOpts: { count: 1 },
    strikeLife: 3.6,
    strikeUncap: true,
    dmg: 12,
    speed: 1.7,
    lock: 0.14,
    push: 1.2,
    straw: 8,
  },
  aBeam: {
    mod: {
      meta: { duration: 0.9 },
      act: {
        poses: [
          [0, { ...READY, lean: 5, crouch: 2, fx: 14, fy: -22, bx: 8, by: -18, armsFront: true }],
          [0.4, { ...READY, lean: 6, crouch: 3, fx: 16, fy: -24, bx: 10, by: -16, armsFront: true }],
          [0.9, { ...READY, lean: 3, fx: 10, fy: -20, bx: 6, by: -18, armsFront: true }],
        ],
      },
    },
    projectile: true,
    stream: true,
    beamToFoe: true,
    throwAt: 0,
    galleryThrow: 0,
    lock: 0.85,
    dmg: 22,
    speed: 1,
    ballSpd: 0,
    shotFx: arcaneBeam,
    shotOpts: { handX: 0, handY: 0 },
    mouthX: 16,
    mouthY: -26,
    streamLife: 0.9,
    reach: 220,
    boomFx: hitSpark,
    boomY: -22,
    boomOpts: { height: 28 },
    boomLife: 0.45,
    push: 2.0,
    straw: 12,
  },
  manaNova: {
    mod: lightningCall,
    groundTarget: true,
    aoeAt: "self",
    aoeReach: 110,
    strikeAt: 0.2,
    hitAt: 0.35,
    strikeFx: manaBurst,
    strikeLife: 1.6,
    chargePal: PAL.arcane,
    dmg: 28,
    speed: 1.2,
    lock: 0.75,
    push: 2.4,
    straw: 16,
  },
  aOrb: {
    mod: lightningCall,
    groundTarget: true,
    followFoe: true,
    strikeAt: 0.18,
    hitAt: 0.2,
    hitEvery: 0.45,
    strikeFx: arcaneOrb,
    strikeLife: 2.6,
    strikeUncap: true,
    castFx: spellCharge,
    chargePal: PAL.arcane,
    dmg: 10,
    speed: 1.25,
    lock: 0.7,
    push: 1.2,
    straw: 8,
  },
  rune: {
    mod: lightningCall,
    groundTarget: true,
    followFoe: true,
    strikeAt: 0.2,
    hitAt: 0.2,
    hitEvery: 0.5,
    strikeFx: runeCircle,
    strikeLife: 3,
    strikeUncap: true,
    castFx: spellCharge,
    chargePal: PAL.arcane,
    dmg: 11,
    speed: 1.2,
    lock: 0.8,
    push: 1.4,
    straw: 10,
  },
  circleCast: {
    mod: holySmite,
    groundTarget: true,
    followFoe: true,
    strikeAt: 0.08,
    // FX flash/column at ~1.52s real — DoT starts then, keeps ticking while the beam is up
    hitAt: 1.6,
    hitEvery: 0.4,
    hitEveryAfter: 1.52,
    strikeFx: magicCircleCast,
    strikeLife: 3.5,
    strikeUncap: true,
    dmg: 11,
    speed: 1.35,
    lock: 0.9,
    push: 1.6,
    straw: 12,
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
  breath: { name: "火焰吐息", desc: "嘴喷火焰锥，喷中持续灼烧。", accent: "#ff6a28", show: fireBreath, iconT: 0.42, tag: "火" },
  ring: { name: "火环", desc: "以自身为中心燃起火环。", accent: "#ff8a3a", show: fireRing, iconT: 0.48, tag: "火" },
  fire: { name: "火球", desc: "蓄力抛出大火球，按朝向飞出，碰敌爆开。", accent: "#ff8a2a", show: fireball, iconT: 0.28, tag: "火" },
  tornado: { name: "火焰龙卷", desc: "在敌人落点卷起火焰龙卷，原地持续灼烧。", accent: "#ff5a2a", show: fireTornado, iconT: 0.55, tag: "火" },
  meteor: { name: "陨石", desc: "陨石砸向敌人，超大伤害。", accent: "#ff6a3c", show: meteor, iconT: 0.5, tag: "火" },
  flamePillar: { name: "火柱", desc: "敌人脚下喷发火柱，原地持续灼烧。", accent: "#ff5a2a", show: flamePillar, iconT: 0.78, tag: "火" },
  ice: { name: "冰矛", desc: "凝聚冰矛掷出，命中后炸开霜花。", accent: "#7ec8ff", show: iceLanceThrow, iconT: 0.95, tag: "冰" },
  frostNova: { name: "冰环", desc: "以自身为中心爆开冰霜新星。", accent: "#a6ecff", show: frostNova, iconT: 0.7, tag: "冰" },
  iceSpikes: { name: "冰刺", desc: "霜线掠过，尖刺从敌人脚下顶出。", accent: "#62c8f4", show: iceSpikes, iconT: 0.55, tag: "冰" },
  lightning: { name: "落雷", desc: "召雷劈向敌人脚下。", accent: "#9ad0ff", show: lightningStrike, iconT: 0.72, tag: "雷" },
  zap: { name: "电光", desc: "近身电弧点杀，前摇短。", accent: "#7cc8ff", show: zapHit, iconT: 0.22, tag: "雷" },
  chain: { name: "连锁闪电", desc: "连锁电弧锁向敌人。", accent: "#7cc8ff", show: chainLightning, iconT: 0.35, tag: "雷" },
  thunder: { name: "雷鸣", desc: "以自身为中心爆开雷霆冲击。", accent: "#a6dcff", show: thunderclap, iconT: 0.28, tag: "雷" },
  orb: { name: "球状闪电", desc: "在敌人身边召唤电球，游走并持续电击。", accent: "#58a6ff", show: ballLightning, iconT: 0.8, tag: "雷" },
  cloud: { name: "雷云", desc: "雷云罩住敌人 3 秒，持续落雷灼烧。", accent: "#8eb4ff", show: stormCloud, iconT: 0.9, tag: "雷" },
  shield: { name: "力场护盾", desc: "展开力场罩：挡住外来攻击，并把敌人挡在外面。", accent: "#8ae8ff", show: forceField, iconT: 0.55, tag: "雷" },
  holy: { name: "圣光", desc: "光柱砸向敌人脚下。", accent: "#fff4c8", show: holySmite, iconT: 0.55, tag: "圣" },
  holyPillar: { name: "圣柱", desc: "天光汇聚成柱，笼罩落点。", accent: "#ffe066", show: holyPillar, iconT: 0.85, tag: "圣" },
  stomp: { name: "地刺", desc: "尖刺从敌人脚下顶出。", accent: "#c4a882", show: earthStomp, iconT: 0.5, tag: "地" },
  quake: { name: "地震", desc: "自身周围地面撕裂震击。", accent: "#8e86a8", show: quake, iconT: 0.55, tag: "地" },
  root: { name: "缠绕", desc: "根须在敌人脚下爆发束缚。", accent: "#6cb83a", show: rootSnare, iconT: 0.45, tag: "自然" },
  disc: { name: "奥术盘", desc: "掷出旋转奥术锯盘，按朝向飞出。", accent: "#c684ff", show: energyDisc, iconT: 0.2, tag: "奥术" },
  starFall: { name: "星落", desc: "星屑雨砸向敌人落点。", accent: "#ecc8ff", show: starFall, iconT: 0.9, tag: "奥术" },
  missiles: { name: "奥术飞弹", desc: "锁定敌人，一发一发飞出去砸中。", accent: "#c684ff", show: arcaneMissiles, iconT: 0.9, tag: "奥术" },
  aBeam: { name: "奥术光束", desc: "从手直射到敌人的奥术射线。", accent: "#b48cff", show: arcaneBeam, iconT: 0.35, tag: "奥术" },
  manaNova: { name: "法力爆发", desc: "以自身为中心爆开法力冲击。", accent: "#ecc8ff", show: manaBurst, iconT: 0.4, tag: "奥术" },
  aOrb: { name: "奥术球", desc: "在敌人身边召唤奥术球，持续冲击。", accent: "#9a48ec", show: arcaneOrb, iconT: 0.6, tag: "奥术" },
  rune: { name: "符文圈", desc: "符文阵罩住敌人，持续灼烧。", accent: "#c684ff", show: runeCircle, iconT: 0.8, tag: "奥术" },
  circleCast: { name: "法阵施法", desc: "敌人脚下绘出法阵，光柱亮起后持续灼烧。", accent: "#c684ff", show: magicCircleCast, iconT: 1.6, tag: "奥术" },
};

/** Per-class fixed kits. */
const CLASS_KITS = {
  mage: {
    title: "火焰法师",
    blurb: "火系专精 · J 火花 · 1–5 本职火招",
    basic: "ember",
    skills: ["breath", "fire", "tornado", "meteor"],
  },
  storm: {
    title: "雷系法师",
    blurb: "雷系专精 · J 连锁锁敌 · 1–5 本职雷招",
    basic: "chain",
    skills: ["thunder", "orb", "cloud", "lightning", "shield"],
  },
  arcane: {
    title: "奥术法师",
    blurb: "奥术专精 · J 飞弹锁敌 · 1–6 本职奥术招",
    basic: "missiles",
    skills: ["aBeam", "aOrb", "rune", "starFall", "circleCast"],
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
  if (next !== "sword" && next !== "archer" && next !== "mage" && next !== "storm" && next !== "arcane") return;
  heroClass = next;
  applyClassKit();
  document.querySelectorAll(".class-card").forEach((el) => {
    el.classList.toggle("is-on", el.dataset.class === heroClass);
  });
  syncHint();
}

function startBasicAttack() {
  if (state.dodgeT > 0 || state.freezeT > 0) return;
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
    $("#boss-name").textContent = bossDisplayName();
    $("#boss-hp").style.transform = `scaleX(${clamp(boss.hp / boss.hpMax, 0, 1)})`;
  }
  const comboEl = $("#combo");
  if (comboEl) {
    if (state.combo >= 2 && state.comboT > 0) {
      comboEl.hidden = false;
      const buff = state.buffT > 0 ? " · 强化" : "";
      comboEl.textContent = `${state.combo} HIT${buff}`;
      comboEl.classList.toggle("is-buff", state.buffT > 0);
    } else {
      comboEl.hidden = true;
    }
  }
}

function resetRun(kind) {
  fight = kind;
  bossStage = 1;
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
  state.iceStacks = 0;
  state.freezeT = 0;
  state.combo = 0;
  state.comboT = 0;
  state.buffT = 0;
  state.hitStop = 0;
  foeBurn.t = 0;
  foeBurn.acc = 0;
  fxBag.length = 0;
  shots.length = 0;
  dummy = new Target(0, 7 + ((Math.random() * 90) | 0));
  train.x = DUMMY_X;
  train.hits = 0;
  boss.x = 480;
  boss.facing = -1;
  applyBossForm();
  boss.phase = "idle";
  boss.t = 0;
  boss.hitFlash = 0;
  boss.hitCd = 0;
  boss.aimX = null;
  boss.warn = 0;
  boss.skill = null;
  boss.lastSkill = null;
  boss.stealCd = 0;
  boss.windDur = 1;
  boss.recoverDur = 1.2;
  boss.visible = true;
  boss.deathGen += 1;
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
  showBanner(kind === "train" ? "训练场" : `第 ${bossStage}/${BOSS_COUNT} 关 · ${boss.name}`, 1.05);
}

function syncHint() {
  const kit = classKit();
  const basic =
    kit.basic === "arrow" ? "J射箭"
      : kit.basic === "ember" ? "J火花"
        : kit.basic === "chain" ? "J连锁"
          : kit.basic === "missiles" ? "J飞弹"
            : "J挥剑";
  const names = loadout.map((id, i) => `${i + 1}${SKILL_INFO[id]?.name ?? id}`).join(" ");
  $("#hint").textContent = `${kit.title} · A/D移动 · W跳 · K闪避(临击完美) · ${basic} · ${names} · Esc暂停`;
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

function wrapIcon(canvas) {
  const wrap = document.createElement("div");
  wrap.className = "icon";
  wrap.append(canvas);
  return wrap;
}

function syncLoadoutUI() {
  const go = $("#skills-go");
  go.disabled = loadout.length === 0;
  const slots = $("#loadout-slots");
  slots.innerHTML = "";
  const n = Math.max(1, loadout.length || LOADOUT_MAX);
  slots.style.setProperty("--slot-count", String(n));
  for (let i = 0; i < n; i++) {
    const id = loadout[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot" + (id ? " is-filled" : "");
    btn.dataset.index = String(i);
    btn.disabled = true;
    if (id) {
      const info = SKILL_INFO[id];
      btn.style.setProperty("--card-accent", info.accent);
      btn.append(wrapIcon(cloneIcon(skillIcon(id))));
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
  btn.append(wrapIcon(cloneIcon(skillIcon(id))));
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
    item.append(wrapIcon(cloneIcon(skillIcon(id))));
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
  $("#over-title").textContent = win ? "通关" : "战败";
  $("#over-sub").textContent = win
    ? `三关全破 · 击败 ${boss.name}`
    : `止步第 ${bossStage}/${BOSS_COUNT} 关 · ${boss.name}`;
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
    shield: !!extra?.shield,
    shieldR: extra?.shieldR ?? 50,
    hitEvery: extra?.hitEvery ?? 0,
    // hitEveryAfter: wait this long (real s) before the first tick; else tick immediately on spawn
    hitAcc: extra?.hitEvery
      ? (extra.hitEveryAfter != null ? extra.hitEvery - extra.hitEveryAfter : extra.hitEvery)
      : 0,
    conf: extra?.conf ?? null,
    // boss → player damage zones / beams
    bossAtk: !!extra?.bossAtk,
    hurtEvery: extra?.hurtEvery ?? 0,
    hurtAcc: extra?.hurtEvery
      ? (extra.hurtEveryAfter != null ? extra.hurtEvery - extra.hurtEveryAfter : extra.hurtEvery)
      : 0,
    hurtDmg: extra?.hurtDmg ?? 0,
    hurtReach: extra?.hurtReach ?? 40,
    hurtAimX: extra?.hurtAimX ?? null,
    hurtBeam: !!extra?.hurtBeam,
    iceHit: !!extra?.iceHit,
    jumpClear: extra?.jumpClear ?? 0,
  });
  // drop oldest non-flight FX first — never yank a flying missile mid-air
  while (fxBag.length > FX_BAG_MAX) {
    let idx = fxBag.findIndex((b) => !b.arcToFoe && !b.stickCaster && b.kind !== "lifeDrain");
    if (idx < 0) idx = 0;
    const old = fxBag.splice(idx, 1)[0];
    try { old.fx?.stop?.(); } catch { /* ignore */ }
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
  const beamFace = c.beamToFoe ? (foeX() >= x ? 1 : -1) : face;
  const beamLen = c.beamToFoe ? Math.max(40, Math.abs(foeX() - x)) : undefined;
  shots.push({
    x,
    y,
    spd: stream ? 0 : (c.ballSpd || 420),
    face: beamFace,
    conf: c,
    stream,
    streamLife: c.streamLife ?? 1,
    reach: c.reach ?? 100,
    didHit: false,
    hitAcc: 0,
    atkRef: stream ? atk : null,
    fx: combatFx(c.shotFx, {
      x,
      y,
      flip: beamFace < 0,
      seed: seed + 1,
      radius: 5,
      ...(c.shotOpts || {}),
      ...(beamLen != null ? { length: beamLen, handX: 0, handY: 0 } : {}),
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
    toX: Math.max(12, along),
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
  const stick = !!c.stickCaster || !!c.shield;
  // arc bolts that stick lift with jump; free missiles freeze spawn height
  const originY = stick && arc ? playerFeetY() : GROUND;
  const spawnY = stick && arc ? originY : playerFeetY();
  const arcPt = arc ? foeArcLocal(tx, spawnY) : null;
  // lock-on missiles: flinch only when the FX bolt pops on the target
  let impactOnce = false;
  const onImpact = c.hitFlight
    ? () => {
      if (impactOnce) return;
      impactOnce = true;
      const dir = Math.sign(foeX() - tx) || (atk.flip ? -1 : 1);
      tryHitFoe(c, { ignoreReach: true, dir, fromX: foeX(), shake: 1.8 });
    }
    : undefined;
  parkFx(
    combatFx(c.strikeFx, {
      x: tx,
      y: spawnY,
      seed,
      ...(c.chargePal ? { palette: c.chargePal } : {}),
      ...(c.strikeOpts || {}),
      ...(arcPt || {}),
      ...(onImpact ? { onImpact } : {}),
    }),
    tx,
    spawnY,
    arcPt?.flip ?? atk.flip,
    c.strikeLife ?? 3,
    follow || c.hitEvery || c.strikeUncap || stick || arc
      ? {
          uncap: follow || !!c.strikeUncap || !!c.hitEvery || stick || arc,
          followFoe: follow,
          arcToFoe: arc,
          stickCaster: stick,
          shield: !!c.shield,
          shieldR: c.shieldR ?? 50,
          hitEvery: c.hitEvery ?? 0,
          hitEveryAfter: c.hitEveryAfter,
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
  if (mode !== "play" || state.dodgeT > 0 || state.freezeT > 0) return;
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

  if (fight !== "train" && (boss.hp <= 0 || boss.phase === "dead")) return false;

  const dealt = notePlayerHit(conf.dmg ?? 1);

  if (fight === "train") {
    train.hits += 1;
    dummy.hit({
      push: (conf.push ?? 2) * (1 + Math.min(0.6, state.combo * 0.03)),
      straw: (conf.straw ?? 12) + Math.min(10, state.combo),
      flash: 0.08,
      y: -26,
    });
    state.shake = Math.max(state.shake, (opts.shake ?? 1.4) + Math.min(1.2, state.combo * 0.05));
    syncHud();
    return true;
  }

  boss.hp = Math.max(0, boss.hp - dealt);
  boss.hitFlash = state.buffT > 0 ? 0.28 : 0.18;
  const knock = 10 + Math.min(10, state.combo | 0) + (state.buffT > 0 ? 8 : 0);
  boss.x = clamp(boss.x + dir * knock, FLOOR_L + 40, FLOOR_R);
  // hard hits during wind can clip the cast short — reward aggression
  if (boss.phase === "wind" && state.combo >= 6 && Math.random() < 0.22) {
    boss.t = Math.max(boss.t, boss.windDur - 0.05);
  }
  state.shake = Math.max(state.shake, (opts.shake ?? 2.2) + Math.min(1.6, state.combo * 0.06));
  syncHud();
  if (boss.hp <= 0) {
    playBossDeath();
  }
  return true;
}

function updateFxBag(dt) {
  for (let i = fxBag.length - 1; i >= 0; i--) {
    const bag = fxBag[i];
    bag.life -= dt;
    if (bag.kind === "lifeDrain") {
      updateLifeDrain(bag, dt);
      if (bag.life <= 0) fxBag.splice(i, 1);
      continue;
    }
    if (bag.followFoe) bag.x = foeX();
    if (bag.stickCaster) {
      // stick to caster; arc bolts lift with jump, shields stay grounded
      bag.x = state.attack ? attackFeetX(state.attack) : state.px;
      bag.y = bag.arcToFoe ? playerFeetY() : GROUND;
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
      let ticks = 0;
      while (bag.hitAcc >= bag.hitEvery && ticks < 3) {
        bag.hitAcc -= bag.hitEvery;
        ticks++;
        const reach = bag.conf.aoeReach;
        if (reach != null && Math.abs(foeX() - bag.x) > reach) continue;
        tryHitFoe(bag.conf, {
          ignoreReach: true,
          fromX: bag.x,
          shake: 1.6,
        });
      }
      if (bag.hitAcc > bag.hitEvery * 2) bag.hitAcc = bag.hitEvery;
    }
    if (bag.hurtEvery > 0 && bag.hurtDmg > 0) {
      bag.hurtAcc = (bag.hurtAcc ?? 0) + dt;
      let ticks = 0;
      while (bag.hurtAcc >= bag.hurtEvery && ticks < 3) {
        bag.hurtAcc -= bag.hurtEvery;
        ticks++;
        const px = state.px;
        let hit = false;
        if (bag.hurtBeam && bag.hurtAimX != null) {
          const a = Math.min(bag.x, bag.hurtAimX) - bag.hurtReach;
          const b = Math.max(bag.x, bag.hurtAimX) + bag.hurtReach;
          hit = px >= a && px <= b;
        } else {
          const ax = bag.hurtAimX ?? bag.x;
          hit = Math.abs(px - ax) < bag.hurtReach;
        }
        if (hit) {
          // jump-clearable ground hazards (ice spikes)
          if (bag.jumpClear > 0 && state.py >= bag.jumpClear) continue;
          hurtPlayer(bag.hurtDmg, { ice: !!bag.iceHit });
        }
      }
      if (bag.hurtAcc > bag.hurtEvery * 2) bag.hurtAcc = bag.hurtEvery;
    }
    if (bag.life <= 0 || bag.fx.done()) fxBag.splice(i, 1);
  }
}

function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.age += dt;

    if (s.stream) {
      // stick the cone/beam to the hand while the cast lasts
      if (s.atkRef && state.attack === s.atkRef) {
        const m = mouthAnchor(s.atkRef, s.conf);
        s.x = m.x;
        s.y = m.y;
        s.face = s.conf.beamToFoe ? (foeX() >= s.x ? 1 : -1) : m.face;
      }
      if (s.conf.beamToFoe) {
        s.face = foeX() >= s.x ? 1 : -1;
        s.fx.options.length = Math.max(40, Math.abs(foeX() - s.x));
        s.fx.options.handX = 0;
        s.fx.options.handY = 0;
      }
      s.fx.options.x = s.x;
      s.fx.options.y = s.y;
      s.fx.options.flip = s.face < 0;
      s.fx.update(dt);

      const tx = foeX();
      const along = (tx - s.x) * s.face;
      const canHit = s.conf.beamToFoe
        ? s.age > 0.06
        : along > 6 && along < (s.reach ?? 100);
      const tickEvery = s.conf.hitEvery ?? 0;
      if (canHit && tickEvery > 0) {
        // continuous burn while the cone stays on the foe
        s.hitAcc = (s.hitAcc ?? 0) + dt;
        let ticks = 0;
        while (s.hitAcc >= tickEvery && ticks < 4) {
          s.hitAcc -= tickEvery;
          ticks++;
          tryHitFoe(s.conf, { ignoreReach: true, dir: s.face, fromX: s.x, shake: 1.4 });
          if (!s.conf.beamToFoe && s.boomFx && (ticks === 1 || !s.didHit)) {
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
              s.boomLife ?? 0.5,
            );
          }
          s.didHit = true;
        }
      } else if (!s.didHit && canHit) {
        s.didHit = true;
        tryHitFoe(s.conf, { ignoreReach: true, dir: s.face, fromX: s.x, shake: 2.2 });
        if (!s.conf.beamToFoe && s.boomFx) {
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
      } else if (!canHit) {
        s.hitAcc = 0;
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

    // boss spears target the player; player shots lock onto the foe
    const tx = s.bossShot ? state.px : foeX();
    const hitR = s.hitR ?? 18;
    const crossed =
      Math.sign(tx - prev) !== 0 && Math.sign(tx - prev) !== Math.sign(tx - s.x);
    const hit = Math.abs(tx - s.x) < hitR || crossed;
    if (hit) {
      if (s.bossShot) {
        // jump over the low spear lane — keep flying, no damage
        const clear = s.jumpClear ?? LANCE_JUMP_CLEAR;
        if (state.py >= clear) continue;
        hurtPlayer(s.hurt ?? bossDmg(12), { ice: !!s.iceHit });
        state.shake = Math.max(state.shake, 2.0);
      } else {
        tryHitFoe(s.conf, { ignoreReach: true, dir: s.face, fromX: s.x, shake: 2.0 });
      }
      const by = s.bossShot ? s.y : GROUND + (s.boomY ?? 0);
      if (s.boomFx) {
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
      }
      try { s.fx.stop?.(); } catch { /* ignore */ }
      shots.splice(i, 1);
      continue;
    }
    // missed / off-screen: fade out, no boom
    if (s.x < -80 || s.x > VW + 80 || s.age > 4) {
      try { s.fx.stop?.(); } catch { /* ignore */ }
      shots.splice(i, 1);
    }
  }
}

function activeShield() {
  for (let i = fxBag.length - 1; i >= 0; i--) {
    const b = fxBag[i];
    if (b.shield && b.life > 0) return b;
  }
  return null;
}

function keepBossOutsideShield() {
  const sh = activeShield();
  if (!sh || fight !== "boss") return;
  const r = sh.shieldR ?? 50;
  const dx = boss.x - sh.x;
  if (Math.abs(dx) >= r) return;
  const dir = Math.sign(dx) || (boss.facing || 1);
  boss.x = clamp(sh.x + dir * r, FLOOR_L + 30, FLOOR_R - 30);
}

function hurtPlayer(dmg, opts = {}) {
  if (fight === "train") return; // dummy never hurts you
  if (state.iFrames > 0 || mode !== "play") return;
  // force field eats the hit
  if (activeShield()) {
    state.shake = Math.max(state.shake, 1.4);
    keepBossOutsideShield();
    return;
  }
  state.hp = Math.max(0, state.hp - dmg);
  state.iFrames = 0.95;
  state.shake = Math.max(state.shake, 2.8);
  // getting hit breaks the flow
  state.combo = 0;
  state.comboT = 0;
  state.buffT = 0;
  syncHud();
  if (opts.ice) noteIceHit();
  if (state.hp <= 0) {
    showBanner("倒下", 1.2);
    setTimeout(() => { if (mode === "play") endFight(false); }, 800);
  }
}

function updateBoss(dt) {
  if (fight !== "boss") return;
  if (boss.hitFlash > 0) boss.hitFlash -= dt;
  if (boss.hitCd > 0) boss.hitCd -= dt;
  if (boss.stealCd > 0) boss.stealCd -= dt;
  boss.t += dt;

  if (boss.fx) {
    boss.fx.options.x = boss.x;
    boss.fx.options.y = bossFeetY();
    boss.fx.options.flip = boss.facing < 0;
    boss.fx.update(dt);
  }

  if (boss.phase === "dead") {
    boss.warn = 0;
    boss.aimX = null;
    boss.skill = null;
    return;
  }

  const dx = state.px - boss.x;
  const dist = Math.abs(dx);

  if (boss.phase === "idle") {
    boss.facing = dx >= 0 ? 1 : -1;
    boss.warn = 0;
    boss.aimX = null;
    // drift toward a comfortable casting band
    if (dist > 190) boss.x = clamp(boss.x + boss.facing * 36 * dt, FLOOR_L + 30, FLOOR_R - 30);
    else if (dist < 90) boss.x = clamp(boss.x - boss.facing * 30 * dt, FLOOR_L + 30, FLOOR_R - 30);
    const idleGap = bossForm?.idleGap ?? 1.35;
    if (boss.t > idleGap) {
      const skill = pickBossSkill(dist);
      const spec = (bossForm || currentBossForm()).skills[skill];
      boss.skill = skill;
      boss.lastSkill = skill;
      boss.windDur = spec.wind;
      boss.recoverDur = spec.recover;
      lockBossAim();
      boss.phase = "wind";
      boss.t = 0;
      // no skill-name spam — red telegraph is the read
    }
  } else if (boss.phase === "wind") {
    // red warn must read BEFORE the skill — full bright from the first frame
    const u = clamp(boss.t / Math.max(0.2, boss.windDur), 0, 1);
    boss.warn = boss.skill === "spikes" || boss.skill === "lance" ? 1 : 0.55 + 0.45 * u;
    if (boss.t >= boss.windDur) {
      boss.phase = "cast";
      boss.t = 0;
      // spikes keep the strip until the ice actually erupts; lance laser clears on fire
      boss.warn = boss.skill === "spikes" ? 1 : 0;
      fireBossSkill();
    }
  } else if (boss.phase === "cast") {
    if (boss.skill === "spikes") boss.warn = boss.t < 0.45 ? 1 : 0;
    else if (boss.skill === "boulder" || boss.skill === "vortex") boss.warn = 0.7;
    else boss.warn = 0;
    if (boss.t >= 0.45) {
      boss.phase = "recover";
      boss.t = 0;
      boss.warn = 0;
      // keep aimX for lingering zone DoT; clear for projectiles
      if (boss.skill === "boulder" || boss.skill === "lance") boss.aimX = null;
    }
  } else if (boss.phase === "recover") {
    boss.warn = 0;
    if (boss.t >= boss.recoverDur) {
      boss.phase = "idle";
      boss.t = 0;
      boss.skill = null;
      boss.aimX = null;
      boss.warnX0 = null;
      boss.warnX1 = null;
    }
  }

  // light bump if you walk into it
  if (boss.phase === "idle" && boss.hitCd <= 0 && dist < 24) {
    hurtPlayer(bossForm?.contact ?? 5);
    boss.hitCd = bossStage >= BOSS_COUNT ? 0.7 : 1.1;
  }

  keepBossOutsideShield();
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

  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    // freeze the world briefly on chunky hits — keep rendering
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 6);
    return;
  }

  state.time += dt;
  if (state.iFrames > 0) state.iFrames -= dt;
  if (state.dodgeCd > 0) state.dodgeCd -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 10);
  if (state.buffT > 0) state.buffT = Math.max(0, state.buffT - dt);
  if (state.comboT > 0) {
    state.comboT -= dt;
    if (state.comboT <= 0) {
      state.combo = 0;
      syncHud();
    }
  }
  if (state.freezeT > 0) {
    state.freezeT = Math.max(0, state.freezeT - dt);
    state.vy = 0;
    state.moving = false;
  }

  if (fight === "train") dummy.step(dt);

  if (state.freezeT > 0) {
    updateJump(dt);
    updateShots(dt);
    updateFxBag(dt);
    updateFoeBurn(dt);
    updateBoss(dt);
    return;
  }

  if (state.dodgeT > 0) {
    state.dodgeT -= dt;
    state.px = clamp(state.px + state.dodgeDir * DODGE_SPD * dt, FLOOR_L, FLOOR_R);
    updateJump(dt);
    updateShots(dt);
    updateFxBag(dt);
    updateFoeBurn(dt);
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
        // follow DoT / shields skip the one-shot ground hit
        if (!atk.conf.hitEvery && !atk.conf.noHit) applyGroundHit(atk);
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
    // always allow dodge-out movement while casting (was locking grounded players in place)
    const mx = readMove();
    if (mx) {
      state.facing = mx > 0 ? 1 : -1;
      state.moving = onGround();
      const k = onGround() ? (atk.conf.moveFree ? 1 : 0.72) : 0.85;
      state.px = clamp(state.px + mx * MOVE_SPD * k * dt, FLOOR_L, FLOOR_R);
      if (onGround()) state.walkT += dt;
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
  updateFoeBurn(dt);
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
const starBake = new Uint32Array(VW * VH);
let starReady = false;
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

/** Bake starfield PNG into 0xAABBGGRR — crop solid black letterbox, then cover-scale to stage. */
(function loadStarfield() {
  const imgEl = new Image();
  imgEl.decoding = "async";
  imgEl.onload = () => {
    const sw = imgEl.naturalWidth || imgEl.width;
    const sh = imgEl.naturalHeight || imgEl.height;
    const probe = document.createElement("canvas");
    probe.width = sw;
    probe.height = sh;
    const pg = probe.getContext("2d", { willReadFrequently: true });
    pg.imageSmoothingEnabled = false;
    pg.drawImage(imgEl, 0, 0);
    const src = pg.getImageData(0, 0, sw, sh).data;
    const isBlack = (x, y) => {
      const i = (y * sw + x) * 4;
      return src[i + 3] < 10 || src[i] + src[i + 1] + src[i + 2] <= 14;
    };
    let L = 0, R = 0, T = 0, B = 0;
    while (L < sw - 8 && Array.from({ length: sh }, (_, y) => y).every((y) => isBlack(L, y))) L++;
    while (R < sw - 8 - L && Array.from({ length: sh }, (_, y) => y).every((y) => isBlack(sw - 1 - R, y))) R++;
    while (T < sh - 8 && Array.from({ length: sw }, (_, x) => x).every((x) => isBlack(x, T))) T++;
    while (B < sh - 8 - T && Array.from({ length: sw }, (_, x) => x).every((x) => isBlack(x, sh - 1 - B))) B++;
    const cw = Math.max(8, sw - L - R);
    const ch = Math.max(8, sh - T - B);
    // cover-scale cropped content into the stage
    const scale = Math.max(VW / cw, VH / ch);
    const dw = Math.ceil(cw * scale);
    const dh = Math.ceil(ch * scale);
    const dx = ((VW - dw) / 2) | 0;
    const dy = ((VH - dh) / 2) | 0;

    const off = document.createElement("canvas");
    off.width = VW;
    off.height = VH;
    const g = off.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#0e0a18";
    g.fillRect(0, 0, VW, VH);
    g.drawImage(imgEl, L, T, cw, ch, dx, dy, dw, dh);
    const data = g.getImageData(0, 0, VW, VH).data;
    for (let i = 0; i < VW * VH; i++) {
      const o = i * 4;
      // force opaque so composite never shows canvas letterbox black
      starBake[i] = (0xff << 24) | (data[o + 2] << 16) | (data[o + 1] << 8) | data[o];
    }
    // dark violet floor strip so feet / shadows still read on the starfield
    for (let y = GROUND - 2; y < VH; y++) {
      for (let x = 0; x < VW; x++) {
        const below = y > GROUND;
        const rim = y >= GROUND - 2 && y <= GROUND;
        let r = 22, g2 = 16, b = 36;
        if (rim) { r = 58; g2 = 42; b = 88; }
        else if (below && ((x + y) & 7) === 0) { r = 28; g2 = 20; b = 44; }
        starBake[y * VW + x] = (0xff << 24) | (b << 16) | (g2 << 8) | r;
      }
    }
    starReady = true;
  };
  imgEl.onerror = () => { starReady = false; };
  imgEl.src = new URL("./assets/starfield.png", import.meta.url).href;
})();

function drawGround(f) {
  const useStars = starReady;
  f.color.set(useStars ? starBake : groundBake);
  f.light.fill(0);
  const glow = useStars ? 0xff241848 : 0xff182038;
  for (let i = 0; i < floorGlow.length; i++) f.light[floorGlow[i]] = glow;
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

/** Beat-em-up style danger oval — fills while the boss winds up. */
function blendWarnPx(f, px, py, a, rgb) {
  if (px < 0 || py < 0 || px >= VW || py >= VH || a <= 0) return;
  const i = py * VW + px;
  const prev = f.color[i];
  const pa = prev >>> 24;
  if (a > pa) f.color[i] = ((a | 0) << 24) | rgb;
  const li = f.light[i];
  const lr = Math.min(255, (li & 255) + ((a * 0.45) | 0));
  f.light[i] = (li & 0xffffff00) | lr;
}

function drawWarnZone(f, x, progress) {
  const cx = x | 0;
  const cy = GROUND + 1;
  const k = clamp(progress, 0, 1);
  const rx = 14 + 12 * k;
  const ry = 4 + 3 * k;
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 14);
  const rim = 0x000018c8; // deep red
  const fill = 0x00000c48;
  for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
    const py = cy + dy;
    if (py < 0 || py >= VH) continue;
    for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
      const u = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      if (u > 1) continue;
      const px = cx + dx;
      if (px < 0 || px >= VW) continue;
      const edge = u > 0.7;
      const a = edge
        ? Math.min(220, (140 + 80 * k) * pulse)
        : Math.min(160, 36 + 90 * k * (1 - u));
      blendWarnPx(f, px, py, a, edge ? rim : fill);
    }
  }
}

/** Long floor strip for ice spikes — thick bright red so it reads on starfield. */
function drawWarnStrip(f, x0, x1, progress) {
  const a0 = Math.min(x0, x1) | 0;
  const a1 = Math.max(x0, x1) | 0;
  const k = clamp(progress, 0, 1);
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 18);
  const cy = GROUND + 1;
  const half = 8 + 4 * k;
  // 0xAABBGGRR — hot red on dark floors
  const rim = 0x000038ff;
  const fill = 0x000018e0;
  const glow = 0x000060ff;
  for (let x = a0; x <= a1; x++) {
    for (let dy = -half - 2; dy <= half + 2; dy++) {
      const t = Math.abs(dy) / (half + 2);
      if (t > 1) continue;
      const edge = Math.abs(dy) >= half - 1 || x === a0 || x === a1;
      const a = edge
        ? Math.min(255, (200 + 55 * k) * pulse)
        : Math.min(220, (70 + 120 * k * (1 - t)) * pulse);
      blendWarnPx(f, x, cy + dy, a, edge ? rim : fill);
    }
    // floor bloom so the lane can't be missed
    blendWarnPx(f, x, cy - half - 3, 90 * pulse * k, glow);
    blendWarnPx(f, x, cy + half + 3, 90 * pulse * k, glow);
  }
  const tip = x1 > x0 ? a1 : a0;
  for (let dy = -half - 4; dy <= half + 4; dy++) {
    blendWarnPx(f, tip, cy + dy, Math.min(255, 230 * pulse), 0x00ffffff);
  }
}

/** Infrared aim laser for ice spears — low jumpable lane. */
function drawWarnLaser(f, x0, x1, y, progress) {
  const a0 = Math.min(x0, x1) | 0;
  const a1 = Math.max(x0, x1) | 0;
  const cy = (y ?? LANCE_Y) | 0;
  const k = clamp(progress, 0, 1);
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 22);
  const core = 0x000028ff;
  const glow = 0x000014c8;
  for (let x = a0; x <= a1; x++) {
    const u = (x - a0) / Math.max(1, a1 - a0);
    if (k < 0.9 && ((x + ((state.time * 40) | 0)) & 5) > 3) continue;
    blendWarnPx(f, x, cy, Math.min(255, (210 + 45 * k) * pulse), core);
    blendWarnPx(f, x, cy - 1, Math.min(200, (100 + 70 * k) * pulse * (0.6 + 0.4 * u)), glow);
    blendWarnPx(f, x, cy + 1, Math.min(200, (100 + 70 * k) * pulse * (0.6 + 0.4 * u)), glow);
  }
  blendWarnPx(f, a0, cy, 255, 0x00ffffff);
  blendWarnPx(f, a1, cy, Math.min(255, 230 * pulse), core);
  for (let i = -2; i <= 2; i++) {
    blendWarnPx(f, a1 + i, cy - 2, 180 * k, glow);
    blendWarnPx(f, a1 + i, cy + 2, 180 * k, glow);
  }
}

function drawDummy(f) {
  drawShadow(f, train.x, GROUND + 1, 12);
  dummy.draw(f.color, VW, VH, train.x, GROUND, false);
  dummy.drawStraw(f.color, VW, VH, train.x, GROUND, false);
}

function drawBossBody(f) {
  if (!boss.fx || !boss.visible) return;
  // death: rapid flicker while being sucked into the void
  if (boss.phase === "dead") {
    if (((boss.t * 22) | 0) % 2 === 0) return;
  } else if (boss.hitFlash > 0 && ((boss.hitFlash * 28) | 0) % 2 === 0) {
    return;
  }
  const shadowW = boss.phase === "dead" ? Math.max(4, 16 - (boss.t * 18) | 0) : 16;
  drawShadow(f, boss.x, GROUND + 1, shadowW);
  const by = bossFeetY();
  boss.fx.options.x = boss.x;
  boss.fx.options.y = by;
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
    if (bag.kind === "lifeDrain") continue;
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
  for (const bag of fxBag) {
    if (bag.kind === "lifeDrain") drawLifeDrain(f, bag);
    else bag.fx.draw(f, "front");
  }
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

  // telegraphs on top so the red strip / IR laser can't hide under VFX
  if (fight === "boss" && boss.warn > 0) {
    if (boss.skill === "lance" && boss.warnX0 != null && boss.warnX1 != null) {
      drawWarnLaser(f, boss.warnX0, boss.warnX1, boss.warnY ?? LANCE_Y, boss.warn);
    } else if (boss.skill === "spikes" && boss.warnX0 != null && boss.warnX1 != null) {
      drawWarnStrip(f, boss.warnX0, boss.warnX1, boss.warn);
    } else if (boss.aimX != null) {
      drawWarnZone(f, boss.aimX, boss.warn);
    }
  }

  composite(f, img.data, starReady ? starBake : groundBake);
  // shake without clearRect — avoids black letterbox strips on the edges
  ctx.putImageData(img, ox, oy);
  if (ox || oy) {
    // fill the uncovered strip with the same backdrop so edges never go black
    const bak = starReady ? starBake : groundBake;
    const fill = (x0, y0, w, h) => {
      if (w <= 0 || h <= 0) return;
      const row = new Uint8ClampedArray(w * 4);
      for (let y = 0; y < h; y++) {
        const sy = clamp(y0 + y - oy, 0, VH - 1);
        for (let x = 0; x < w; x++) {
          const sx = clamp(x0 + x - ox, 0, VW - 1);
          const c = bak[sy * VW + sx];
          const i = x * 4;
          row[i] = c & 255;
          row[i + 1] = (c >>> 8) & 255;
          row[i + 2] = (c >>> 16) & 255;
          row[i + 3] = 255;
        }
        ctx.putImageData(new ImageData(row, w, 1), x0, y0 + y);
      }
    };
    if (ox > 0) fill(0, 0, ox, VH);
    if (ox < 0) fill(VW + ox, 0, -ox, VH);
    if (oy > 0) fill(0, 0, VW, oy);
    if (oy < 0) fill(0, VH + oy, VW, -oy);
  }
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
$("#class-arcane")?.addEventListener("click", () => setHeroClass("arcane"));
$("#start-train").addEventListener("click", () => openSkillPicker("train"));
$("#start-boss").addEventListener("click", () => begin("boss"));
$("#again").addEventListener("click", () => {
  if (fight === "boss") begin("boss");
  else openSkillPicker(fight);
});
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
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const t0 = performance.now();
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
    // emergency: dump combat FX so a bad effect can't keep freezing frames
    clearBossAtkFx();
    while (fxBag.length) {
      try { fxBag.pop().fx.stop?.(); } catch { /* ignore */ }
    }
  }
  // only dump boss zones on a hitch — keep player missiles/shots in flight
  if (performance.now() - t0 > 40) {
    clearBossAtkFx();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
