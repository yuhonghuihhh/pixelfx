/**
 * 方块开炮
 * 拖转 3D 体素目标 · 胶囊入炮位 · 自动开火打同色暴露方块
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  LEVELS,
  CHAPTERS,
  PALETTE,
  NEST_SLOTS,
  buildAmmo,
  MAX_BOXES_PER_COL,
} from "./levels.js?v=123";

/** 选关封面：复用主 WebGL，避免第二上下文把舞台画布弄挂 */
const coverCache = new Map();
const COVER_FALLBACK =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect fill="#355248" width="256" height="256"/><text x="128" y="140" text-anchor="middle" fill="#ffe9c0" font-size="42" font-family="sans-serif">?</text></svg>`
  );

function renderLevelCover(levelId, voxels) {
  if (coverCache.has(levelId)) return coverCache.get(levelId);
  if (!renderer || !root || !scene || !camera) {
    coverCache.set(levelId, COVER_FALLBACK);
    return COVER_FALLBACK;
  }

  const prevPos = camera.position.clone();
  const prevTarget = controls?.target.clone() || new THREE.Vector3(0, 1.6, 0);
  const prevAspect = camera.aspect;
  const prevFov = camera.fov;
  const size2 = new THREE.Vector2();
  renderer.getSize(size2);

  try {
    clearRoot();
    let minY = Infinity;
    for (const v of voxels) minY = Math.min(minY, v.y);
    for (const v of voxels) {
      const mesh = makeVoxelMesh(v.c);
      mesh.position.set(
        v.x * CELL,
        (v.y - minY) * CELL + CELL / 2,
        v.z * CELL
      );
      root.add(mesh);
    }

    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const span = Math.max(size.x, size.y, size.z, 1);
    const dist = span * 1.65 + 2.2;

    camera.fov = 34;
    camera.aspect = 1;
    camera.position.set(
      center.x + dist * 0.78,
      center.y + dist * 0.48,
      center.z + dist * 0.88
    );
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(1);
    renderer.setSize(256, 256, false);
    renderer.render(scene, camera);

    const url = renderer.domElement.toDataURL("image/jpeg", 0.88);
    coverCache.set(levelId, url);
    return url;
  } catch (err) {
    console.warn("cover render failed", levelId, err);
    coverCache.set(levelId, COVER_FALLBACK);
    return COVER_FALLBACK;
  } finally {
    clearRoot();
    camera.fov = prevFov;
    camera.aspect = prevAspect || 1;
    camera.position.copy(prevPos);
    camera.lookAt(prevTarget);
    camera.updateProjectionMatrix();
    if (controls) {
      controls.target.copy(prevTarget);
      controls.update();
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    onResize();
  }
}

const $ = (s) => document.querySelector(s);
const canvas = $("#stage");

/** @type {'menu'|'play'|'won'|'lost'} */
let mode = "menu";
let levelIndex = 0;
let boxSeq = 0;

/** @type {{x:number,y:number,z:number,c:string,key:string,mesh?:THREE.Mesh}[]} */
let voxels = [];
let voxelMap = new Map(); // key -> voxel
/** 5 列弹药，与上方 5 凹槽对齐；每列队首可点进空凹槽 */
/** @type {{color:string,ants:number,id:string}[][]} */
let cols = [];
/** @type {({color:string,left:number,id:string}|null)[]} */
let slots = [];
/** @type {{mesh:THREE.Mesh, targetKey:string, color:string, slotId:string, t:number}[]} */
let bullets = [];
let fireCool = {}; // slotId -> cooldown
let reserved = new Set();
let loseArm = 0;
let last = performance.now();

let scene, camera, renderer, controls, root, bulletGroup, fxGroup;
const CELL = 1;
/** @type {{mesh:THREE.Mesh, life:number, max:number, vel:THREE.Vector3, gravity?:number, stretch?:boolean}[]} */
let particles = [];
const sparkGeo = new THREE.SphereGeometry(0.11, 6, 6);
const trailGeo = new THREE.SphereGeometry(0.12, 6, 6);
const shardGeo = new THREE.BoxGeometry(CELL * 0.42, CELL * 0.42, CELL * 0.42);

/* 糖果体素：细缝别太大（太大能透视内层，像两种色）+ 轻描边 */
const voxelGeo = new THREE.BoxGeometry(CELL * 0.94, CELL * 0.94, CELL * 0.94);
const voxelEdgeGeo = new THREE.EdgesGeometry(
  new THREE.BoxGeometry(CELL * 0.94, CELL * 0.94, CELL * 0.94)
);
const voxelEdgeMat = new THREE.LineBasicMaterial({
  color: 0x2a2030,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
});

function makeCandyVoxelMat(colorKey) {
  // 同色必须一致；材质别太炫，避免面与面看起来像不同色
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexOf(colorKey)),
    roughness: 0.42,
    metalness: 0.06,
  });
}

function makeVoxelMesh(colorKey) {
  const mesh = new THREE.Mesh(voxelGeo, makeCandyVoxelMat(colorKey));
  mesh.add(new THREE.LineSegments(voxelEdgeGeo, voxelEdgeMat));
  return mesh;
}

function disposeVoxelMesh(mesh) {
  if (!mesh) return;
  mesh.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.material && obj.material !== voxelEdgeMat) obj.material.dispose?.();
  });
}

/* ---------- SFX（WebAudio 合成，清脆打击感） ---------- */
let audioCtx = null;
let hitTone = 0;

function ensureAudio() {
  if (audioCtx) return audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audioCtx = new AC();
  return audioCtx;
}

let sfxMuted = false;
try {
  sfxMuted = localStorage.getItem("ant-sfx-muted") === "1";
} catch (_) {}

function unlockAudio() {
  if (sfxMuted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();
}

function syncMuteBtn() {
  const btn = $("#btn-mute");
  if (!btn) return;
  btn.title = sfxMuted ? "开启音效" : "关闭音效";
  btn.setAttribute("aria-label", sfxMuted ? "开启音效" : "关闭音效");
  btn.setAttribute("aria-pressed", sfxMuted ? "true" : "false");
  btn.classList.toggle("is-off", sfxMuted);
}

function toggleMute() {
  sfxMuted = !sfxMuted;
  try {
    localStorage.setItem("ant-sfx-muted", sfxMuted ? "1" : "0");
  } catch (_) {}
  syncMuteBtn();
  if (!sfxMuted) unlockAudio();
}

/** 总音量：连打时也不刺耳 */
const SFX_VOL = 0.28;

function tone(freq, dur, type, gain0, when = 0) {
  if (sfxMuted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(Math.max(0.0001, gain0 * SFX_VOL), t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain0, when = 0) {
  if (sfxMuted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  const t0 = ctx.currentTime + when;
  g.gain.setValueAtTime(Math.max(0.0001, gain0 * SFX_VOL), t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1400;
  bp.Q.value = 0.7;
  src.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** 手机碎块触感（短震；连打节流避免糊成一片） */
let lastHapticAt = 0;
function hapticHit() {
  try {
    if (typeof navigator === "undefined" || !navigator.vibrate) return;
    const now = performance.now();
    if (now - lastHapticAt < 26) return;
    lastHapticAt = now;
    navigator.vibrate(15);
  } catch (_) {
    /* iOS 无震动 API 等忽略 */
  }
}

/** 命中：轻咔一下，连打不吵 */
function sfxHit() {
  hapticHit();
  if (sfxMuted) return;
  unlockAudio();
  const ctx = ensureAudio();
  if (!ctx) return;
  hitTone = (hitTone + 1) % 6;
  const base = 320 + hitTone * 40;
  noiseBurst(0.028, 0.12);
  tone(base, 0.05, "triangle", 0.1);
  tone(base * 0.55, 0.06, "sine", 0.08);
}

/** 开火：轻短嗒 */
function sfxFire() {
  if (sfxMuted) return;
  unlockAudio();
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const jitter = 0.94 + Math.random() * 0.12;

  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(900 * jitter, t0);
  osc.frequency.exponentialRampToValueAtTime(220 * jitter, t0 + 0.022);
  og.gain.setValueAtTime(0.045 * SFX_VOL, t0);
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.025);
  osc.connect(og);
  og.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + 0.03);

  const thump = ctx.createOscillator();
  const tg = ctx.createGain();
  thump.type = "sine";
  thump.frequency.setValueAtTime(70 * jitter, t0);
  thump.frequency.exponentialRampToValueAtTime(40, t0 + 0.03);
  tg.gain.setValueAtTime(0.05 * SFX_VOL, t0);
  tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
  thump.connect(tg);
  tg.connect(ctx.destination);
  thump.start(t0);
  thump.stop(t0 + 0.04);
}

/** 入槽：软扑 */
function sfxSlot() {
  unlockAudio();
  tone(220, 0.07, "sine", 0.1);
  tone(340, 0.05, "triangle", 0.06, 0.02);
}

/** 胜利小叮当 */
function sfxWin() {
  unlockAudio();
  tone(523, 0.12, "triangle", 0.1, 0);
  tone(659, 0.12, "triangle", 0.1, 0.1);
  tone(784, 0.16, "triangle", 0.11, 0.2);
}

/** 失败闷音 */
function sfxLose() {
  unlockAudio();
  tone(150, 0.2, "sine", 0.1);
  tone(100, 0.24, "triangle", 0.08, 0.05);
}

function hexOf(c) {
  return PALETTE[c] || "#888";
}

/** 浅底深字、深底暖米字，避免白字刺眼或糊在浅色上 */
function inkOn(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.52 ? "#1a100c" : "#ffe9c0";
}
function keyOf(x, y, z) {
  return `${x},${y},${z}`;
}
function freeSlots() {
  return slots.filter((s) => !s).length;
}

function isExposed(v) {
  const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const [dx, dy, dz] of dirs) {
    if (!voxelMap.has(keyOf(v.x + dx, v.y + dy, v.z + dz))) return true;
  }
  return false;
}

function findTargets(color) {
  const list = [];
  for (const v of voxels) {
    if (v.c !== color) continue;
    if (reserved.has(v.key)) continue;
    if (!isExposed(v)) continue;
    list.push(v);
  }
  return list;
}

function anySlotCanWork() {
  if (bullets.length) return true;
  for (const s of slots) {
    if (s && findTargets(s.color).length) return true;
  }
  return false;
}

function isDeadlock() {
  // 凹槽全满，且槽内颜色都打不到暴露方块 → 输
  return freeSlots() === 0 && !anySlotCanWork();
}

/* ---------- three ---------- */
function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a4840);

  const w = canvas.clientWidth || 400;
  const h = canvas.clientHeight || 400;
  camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 200);
  camera.position.set(11, 9, 13);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x2a4840, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      console.warn("WebGL context lost");
    },
    false
  );

  const amb = new THREE.AmbientLight(0xfff0e4, 0.85);
  scene.add(amb);
  const dir = new THREE.DirectionalLight(0xfff8f0, 1.35);
  dir.position.set(8, 14, 10);
  scene.add(dir);
  const fill = new THREE.DirectionalLight(0xffc8a8, 0.5);
  fill.position.set(-10, 6, -8);
  scene.add(fill);
  const hemi = new THREE.HemisphereLight(0xe0fff6, 0xffd8b8, 0.55);
  scene.add(hemi);
  const rim = new THREE.DirectionalLight(0xb8e8ff, 0.35);
  rim.position.set(-4, 2, -10);
  scene.add(rim);

  root = new THREE.Group();
  scene.add(root);
  bulletGroup = new THREE.Group();
  scene.add(bulletGroup);
  fxGroup = new THREE.Group();
  scene.add(fxGroup);

  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 32;
  controls.target.set(0, 1.6, 0);
  controls.update();

  window.addEventListener("resize", onResize);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => onResize()).observe(canvas.parentElement || canvas);
  }
}

function onResize() {
  const w = canvas.clientWidth || 400;
  const h = canvas.clientHeight || 400;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

function clearRoot() {
  while (root.children.length) {
    disposeVoxelMesh(root.children.pop());
  }
  while (bulletGroup.children.length) {
    const m = bulletGroup.children.pop();
    m.geometry?.dispose?.();
    m.material?.dispose?.();
  }
  while (fxGroup.children.length) {
    const m = fxGroup.children.pop();
    if (
      m.geometry &&
      m.geometry !== sparkGeo &&
      m.geometry !== trailGeo &&
      m.geometry !== shardGeo
    ) {
      m.geometry.dispose?.();
    }
    m.material?.dispose?.();
  }
  bullets = [];
  particles = [];
  reserved.clear();
  fireCool = {};
}

function spawnHitBurst(pos, colorHex) {
  const col = new THREE.Color(colorHex);
  // 方块碎成小块飞散
  const offsets = [
    [-1, -1, -1],
    [1, -1, -1],
    [-1, 1, -1],
    [1, 1, -1],
    [-1, -1, 1],
    [1, -1, 1],
    [-1, 1, 1],
    [1, 1, 1],
  ];
  for (const [ox, oy, oz] of offsets) {
    const mat = new THREE.MeshStandardMaterial({
      color: col.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.12),
      roughness: 0.4,
      metalness: 0.08,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(shardGeo, mat);
    const jitter = 0.08;
    mesh.position.set(
      pos.x + ox * 0.22 + (Math.random() - 0.5) * jitter,
      pos.y + oy * 0.22 + (Math.random() - 0.5) * jitter,
      pos.z + oz * 0.22 + (Math.random() - 0.5) * jitter
    );
    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    const scale = 0.7 + Math.random() * 0.45;
    mesh.scale.setScalar(scale);
    const vel = new THREE.Vector3(
      ox * (2.8 + Math.random() * 3.5) + (Math.random() - 0.5) * 2,
      2.5 + Math.random() * 5.5,
      oz * (2.8 + Math.random() * 3.5) + (Math.random() - 0.5) * 2
    );
    fxGroup.add(mesh);
    particles.push({
      mesh,
      life: 0.45 + Math.random() * 0.25,
      max: 0.7,
      vel,
      gravity: 18,
      spin: new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      ),
    });
  }
}

function spawnTrail(pos, colorHex) {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(trailGeo, mat);
  mesh.position.copy(pos);
  fxGroup.add(mesh);
  particles.push({
    mesh,
    life: 0.1,
    max: 0.1,
    vel: new THREE.Vector3(),
    pop: -0.6,
  });
}

function updateFX(dt) {
  for (const p of particles) {
    p.life -= dt;
    if (p.gravity) p.vel.y -= p.gravity * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    if (p.spin) {
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
    }
    const t = Math.max(0, p.life / Math.max(0.001, p.max));
    if (p.mesh.material?.opacity !== undefined) p.mesh.material.opacity = t;
    if (p.pop) {
      const s = 1 + (1 - t) * p.pop;
      p.mesh.scale.setScalar(Math.max(0.05, s));
    } else if (p.spin) {
      // 碎块落地前略缩小
      const base = p.mesh.userData.baseScale || 1;
      if (!p.mesh.userData.baseScale) p.mesh.userData.baseScale = p.mesh.scale.x;
      p.mesh.scale.setScalar(Math.max(0.08, (p.mesh.userData.baseScale || base) * (0.55 + 0.45 * t)));
    }
    if (p.life <= 0) p._dead = true;
  }
  for (const p of particles) {
    if (!p._dead) continue;
    fxGroup.remove(p.mesh);
    p.mesh.material.dispose();
  }
  particles = particles.filter((p) => !p._dead);
}

function buildSculpture(list) {
  clearRoot();
  voxels = list.map((v) => ({
    ...v,
    key: keyOf(v.x, v.y, v.z),
  }));
  voxelMap = new Map(voxels.map((v) => [v.key, v]));

  let minY = Infinity;
  for (const v of voxels) minY = Math.min(minY, v.y);

  for (const v of voxels) {
    const mesh = makeVoxelMesh(v.c);
    mesh.position.set(v.x * CELL, (v.y - minY) * CELL + CELL / 2, v.z * CELL);
    mesh.userData.key = v.key;
    root.add(mesh);
    v.mesh = mesh;
    v.worldY = mesh.position.y;
  }

  // frame camera：看清模型，略留边距别撑满
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  controls.target.copy(center);
  const span = Math.max(size.x, size.y, size.z, 1);
  const dist = span * 1.55 + 2.5;
  camera.position.set(center.x + dist * 0.75, center.y + dist * 0.42, center.z + dist * 0.85);
  controls.minDistance = Math.max(4, dist * 0.55);
  controls.maxDistance = dist * 2.8;
  controls.update();
}

function removeVoxel(v) {
  if (!v) return;
  voxelMap.delete(v.key);
  reserved.delete(v.key);
  voxels = voxels.filter((x) => x.key !== v.key);
  if (v.mesh) {
    root.remove(v.mesh);
    disposeVoxelMesh(v.mesh);
    v.mesh = null;
  }
}

/* ---------- game UI ---------- */
function syncHud() {
  const lv = LEVELS[levelIndex];
  $("#level-label").textContent = `第 ${lv.id} 关 · ${lv.name}`;
  $("#remain").textContent = `剩余 ${voxels.length}`;
}

/** 5 列：上凹槽 + 下弹药对齐；队首可落入任意空凹槽 */
function renderDock(flashIndex = -1) {
  const el = $("#dock");
  el.innerHTML = "";
  const anyFree = freeSlots() > 0;
  for (let c = 0; c < NEST_SLOTS; c++) {
    const lane = document.createElement("div");
    lane.className = "lane";

    const s = slots[c];
    const slot = document.createElement("div");
    slot.className = "slot";
    const queue = cols[c] || [];
    if (s) {
      slot.classList.add("is-filled");
      if (c === flashIndex) slot.classList.add("is-just-in");
      const bg = hexOf(s.color);
      slot.style.background = bg;
      const n = document.createElement("span");
      n.className = "chip-n";
      n.style.color = inkOn(bg);
      n.textContent = String(s.left);
      slot.appendChild(n);
    } else {
      slot.classList.add("is-empty");
    }
    lane.appendChild(slot);

    const cell = document.createElement("div");
    cell.className = "col" + (queue.length ? "" : " is-empty");
    const frontColor = queue[0]?.color;
    const colorAlive = frontColor ? voxels.some((v) => v.c === frontColor) : false;
    const canTake = mode === "play" && anyFree && queue.length > 0 && colorAlive;
    const VISIBLE = 3; // 露出最多 3 个；每列总共约 3–5，多的用 +N
    for (let depth = 0; depth < VISIBLE; depth++) {
      const box = queue[depth];
      if (box) {
        const btn = document.createElement(depth === 0 ? "button" : "div");
        if (depth === 0) btn.type = "button";
        btn.className =
          depth === 0
            ? "box" + (canTake ? "" : " is-waiting")
            : "box is-queued";
        const bg = hexOf(box.color);
        btn.style.background = bg;
        btn.style.color = inkOn(bg);
        btn.textContent = String(box.ants);
        if (depth === 0) {
          btn.dataset.col = String(c);
          btn.setAttribute(
            "aria-label",
            canTake ? `装入空凹槽 ${box.ants}` : "没有空凹槽或暂不可用"
          );
        }
        cell.appendChild(btn);
      } else {
        const ph = document.createElement("div");
        ph.className = "box-ph";
        ph.setAttribute("aria-hidden", "true");
        cell.appendChild(ph);
      }
    }
    const more = document.createElement("span");
    more.className = "col-more";
    const hidden = Math.max(0, queue.length - VISIBLE);
    more.textContent = hidden > 0 ? `+${hidden}` : "";
    cell.appendChild(more);
    lane.appendChild(cell);
    el.appendChild(lane);
  }
}

function renderSlots(flashIndex = -1) {
  renderDock(flashIndex);
}
function renderTray() {
  renderDock();
}

/** 点某一列队首 → 落入任意一个空凹槽 */
function takeFromCol(col) {
  if (mode !== "play") return false;
  const empty = slots.findIndex((s) => !s);
  if (empty < 0) return false;
  const queue = cols[col];
  if (!queue?.length) return false;
  const box = queue[0];
  // 模型上已经没有这种颜色了，不能再装
  if (!voxels.some((v) => v.c === box.color)) {
    pruneAmmo();
    renderDock();
    return false;
  }
  queue.shift();
  slots[empty] = { color: box.color, left: box.ants, id: box.id };
  sfxSlot();
  $("#drag-hint").hidden = true;
  renderDock(empty);
  loseArm = 0;
  return true;
}

function bindTrayClicks() {
  const el = $("#dock");
  let lastAt = 0;
  el.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const btn = e.target.closest?.("button.box");
      if (!btn || !el.contains(btn)) return;
      const now = performance.now();
      if (now - lastAt < 80) return;
      lastAt = now;
      const c = Number(btn.dataset.col);
      if (!Number.isFinite(c)) return;
      takeFromCol(c);
    },
    { passive: true }
  );
}

function onHit(slotId) {
  const idx = slots.findIndex((s) => s && s.id === slotId);
  if (idx >= 0) {
    const slot = slots[idx];
    slot.left = Math.max(0, slot.left - 1);
    if (slot.left <= 0) slots[idx] = null;
  }
  const changed = pruneAmmo();
  syncHud();
  if (changed || idx >= 0) renderDock();
}

function countNeed() {
  const need = {};
  for (const v of voxels) need[v.c] = (need[v.c] || 0) + 1;
  return need;
}

function ammoSupply(color) {
  let n = 0;
  for (const s of slots) if (s && s.color === color) n += s.left;
  for (const q of cols) for (const b of q) if (b.color === color) n += b.ants;
  return n;
}

/** 模型上没了的颜色，槽和托盘立刻清掉；弹药数不超过剩余体素 */
function pruneAmmo() {
  const need = countNeed();
  let changed = false;

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s) continue;
    if (!(need[s.color] > 0)) {
      slots[i] = null;
      changed = true;
    }
  }

  for (let c = 0; c < cols.length; c++) {
    const before = cols[c].length;
    cols[c] = cols[c].filter((box) => need[box.color] > 0);
    if (cols[c].length !== before) changed = true;
  }

  const colors = new Set([
    ...Object.keys(need),
    ...slots.filter(Boolean).map((s) => s.color),
    ...cols.flatMap((q) => q.map((b) => b.color)),
  ]);
  for (const color of colors) {
    const leftNeed = need[color] || 0;
    let extra = ammoSupply(color) - leftNeed;
    if (extra <= 0) continue;
    changed = true;
    for (let c = cols.length - 1; c >= 0 && extra > 0; c--) {
      for (let j = cols[c].length - 1; j >= 0 && extra > 0; j--) {
        if (cols[c][j].color !== color) continue;
        const take = Math.min(cols[c][j].ants, extra);
        cols[c][j].ants -= take;
        extra -= take;
        if (cols[c][j].ants <= 0) cols[c].splice(j, 1);
      }
    }
    for (let i = 0; i < slots.length && extra > 0; i++) {
      const s = slots[i];
      if (!s || s.color !== color) continue;
      const take = Math.min(s.left, extra);
      s.left -= take;
      extra -= take;
      if (s.left <= 0) slots[i] = null;
    }
  }

  // 取消打已经不存在颜色的子弹
  for (const b of bullets) {
    if ((need[b.color] || 0) <= 0) {
      b._dead = true;
      reserved.delete(b.targetKey);
      changed = true;
    }
  }
  return changed;
}

/** 把第 i 个炮位 DOM 中心映射到画面底部的 3D 开火点 */
function muzzleWorldFromSlot(index) {
  const els = document.querySelectorAll("#dock .slot");
  const crect = canvas.getBoundingClientRect();
  let ndcX = ((index + 0.5) / NEST_SLOTS) * 2 - 1;
  if (els[index]) {
    const r = els[index].getBoundingClientRect();
    const cx = r.left + r.width / 2;
    ndcX = ((cx - crect.left) / Math.max(1, crect.width)) * 2 - 1;
  }
  // 贴着画布下沿，对准这个炮位正上方
  const ndcY = -0.88;
  const unproj = new THREE.Vector3(ndcX, ndcY, 0.45).unproject(camera);
  const dir = unproj.sub(camera.position).normalize();
  return camera.position.clone().addScaledVector(dir, 4.2);
}

/** 下方弹药全部装进凹槽后 → 暴力加速射击 */
function isRageFire() {
  return cols.every((q) => q.length === 0);
}

function fireFromSlots(dt) {
  const rage = isRageFire();
  const cool = rage ? 0.028 : 0.11;
  const bulletSpeed = rage ? 78 : 48;

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s || s.left <= 0) continue;
    fireCool[s.id] = (fireCool[s.id] || 0) - dt;
    if (fireCool[s.id] > 0) continue;

    const inFlight = bullets.filter((b) => b.slotId === s.id).length;
    if (inFlight >= s.left) continue;

    const targets = findTargets(s.color);
    if (!targets.length) continue;

    const muzzle = muzzleWorldFromSlot(i);
    targets.sort((a, b) => {
      const da = a.mesh.position.distanceToSquared(muzzle);
      const db = b.mesh.position.distanceToSquared(muzzle);
      return da - db;
    });
    const t = targets[0];
    reserved.add(t.key);
    fireCool[s.id] = cool;

    const hex = hexOf(s.color);
    const geo = new THREE.SphereGeometry(0.22, 10, 10);
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(muzzle);
    mesh.scale.set(0.55, 0.55, 1.8);
    bulletGroup.add(mesh);
    bullets.push({
      mesh,
      targetKey: t.key,
      color: s.color,
      slotId: s.id,
      speed: bulletSpeed,
      trailAcc: 0,
    });
    sfxFire();
  }
}

function updateBullets(dt) {
  for (const b of bullets) {
    const v = voxelMap.get(b.targetKey);
    if (!v || !v.mesh) {
      b._dead = true;
      reserved.delete(b.targetKey);
      continue;
    }
    const target = v.mesh.position;
    const pos = b.mesh.position;
    const dir = target.clone().sub(pos);
    const dist = dir.length();
    if (dist < 0.42) {
      const hitPos = target.clone();
      removeVoxel(v);
      onHit(b.slotId);
      spawnHitBurst(hitPos, hexOf(b.color));
      sfxHit();
      b._dead = true;
      continue;
    }
    dir.normalize();
    // 弹体朝向飞行方向拉长
    b.mesh.lookAt(pos.clone().add(dir));
    b.mesh.scale.set(0.5, 0.5, 1.6 + Math.min(1.2, dist * 0.08));
    pos.addScaledVector(dir, b.speed * dt);
    b.trailAcc = (b.trailAcc || 0) + dt;
    if (b.trailAcc > 0.012) {
      b.trailAcc = 0;
      spawnTrail(pos.clone(), hexOf(b.color));
    }
  }
  for (const b of bullets) {
    if (!b._dead) continue;
    bulletGroup.remove(b.mesh);
    b.mesh.geometry.dispose();
    b.mesh.material.dispose();
  }
  bullets = bullets.filter((b) => !b._dead);
}

function showResult(win) {
  mode = win ? "won" : "lost";
  if (win) sfxWin();
  else sfxLose();
  $("#result").hidden = false;
  $("#result-title").textContent = win ? "打完了！" : "凹槽堵死了";
  $("#result-sub").textContent = win
    ? `${LEVELS[levelIndex].name} · 全部打掉`
    : "5 个凹槽满了，槽里的颜色都打不到";
  $("#btn-next").hidden = !win || levelIndex >= LEVELS.length - 1;
  renderTray();
}

function startLevel(i) {
  levelIndex = Math.max(0, Math.min(LEVELS.length - 1, i));
  const lv = LEVELS[levelIndex];
  // 每色拆成多盒小弹药，打乱后均分进 5 列
  cols = Array.from({ length: NEST_SLOTS }, () => []);
  buildAmmo(lv).forEach((b, i) => {
    cols[i % NEST_SLOTS].push({
      color: b.color,
      ants: b.ants,
      id: `b${++boxSeq}`,
    });
  });
  slots = Array(NEST_SLOTS).fill(null);
  mode = "play";
  loseArm = 0;
  buildSculpture(lv.voxels.map((v) => ({ ...v })));
  syncHud();
  renderSlots();
  renderTray();
  $("#menu").hidden = true;
  $("#result").hidden = true;
  $("#drag-hint").hidden = false;
  document.body.classList.remove("mode-menu");
  document.body.classList.add("mode-play");
  onResize();
}

/** 各章独立展开，互不影响 */
const openChapters = new Set(CHAPTERS[0]?.id ? [CHAPTERS[0].id] : []);

function levelIndexById(id) {
  return LEVELS.findIndex((lv) => lv.id === id);
}

function buildLevelCard(lv, animIndex) {
  const i = levelIndexById(lv.id);
  const coverUrl = renderLevelCover(lv.id, lv.voxels);
  const no = String(lv.id).padStart(2, "0");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "level-card";
  btn.style.setProperty("--i", String(animIndex));
  btn.innerHTML = `
    <div class="level-cover">
      <img class="level-cover-img" src="${coverUrl}" alt="${lv.name}" draggable="false">
    </div>
    <div class="level-meta">
      <span class="level-no">NO.${no}</span>
      <strong class="level-name">${lv.name}</strong>
    </div>`;
  btn.onclick = () => startLevel(i);
  return btn;
}

function setChapterOpen(section, head, chapterId, open) {
  section.classList.toggle("is-open", open);
  head.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) {
    openChapters.add(chapterId);
    section.querySelectorAll(".level-card").forEach((el) => {
      el.style.animation = "none";
      void el.offsetWidth;
      el.style.animation = "";
    });
  } else {
    openChapters.delete(chapterId);
  }
}

function buildMenu() {
  const list = $("#level-list");
  list.innerHTML = "";
  list.className = "chapter-list";
  CHAPTERS.forEach((ch, ci) => {
    const levels = ch.levelIds
      .map((id) => LEVELS.find((lv) => lv.id === id))
      .filter(Boolean);
    if (!levels.length) return;
    const first = levels[0].id;
    const last = levels[levels.length - 1].id;
    const open = openChapters.has(ch.id);
    const section = document.createElement("section");
    section.className = "chapter-block" + (open ? " is-open" : "");
    section.dataset.chapter = ch.id;

    const head = document.createElement("button");
    head.type = "button";
    head.className = "chapter-head";
    head.setAttribute("aria-expanded", open ? "true" : "false");
    head.innerHTML = `
      <span class="chapter-caret" aria-hidden="true"></span>
      <span class="chapter-label">第${ci + 1}章 · ${ch.title}</span>
      <span class="chapter-range">${first}-${last}</span>`;

    const panel = document.createElement("div");
    panel.className = "chapter-panel";
    const grid = document.createElement("div");
    grid.className = "level-grid";
    levels.forEach((lv, i) => grid.appendChild(buildLevelCard(lv, i)));
    panel.appendChild(grid);

    head.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setChapterOpen(section, head, ch.id, !openChapters.has(ch.id));
    };

    section.appendChild(head);
    section.appendChild(panel);
    list.appendChild(section);
  });
}

function tick(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  controls?.update();
  updateFX(dt);

  if (mode === "play") {
    const before = slots.map((s) => (s ? `${s.id}:${s.left}` : "")).join("|")
      + "#" + cols.map((q) => q.map((b) => b.color + b.ants).join(",")).join(";");
    fireFromSlots(dt);
    updateBullets(dt);
    if (pruneAmmo()) {
      /* 打光的颜色从槽/托盘清掉 */
    }
    const after = slots.map((s) => (s ? `${s.id}:${s.left}` : "")).join("|")
      + "#" + cols.map((q) => q.map((b) => b.color + b.ants).join(",")).join(";");
    if (before !== after) {
      syncHud();
      renderDock();
    }

    if (voxels.length === 0 && bullets.length === 0) {
      pruneAmmo();
      renderDock();
      showResult(true);
    } else {
      loseArm += dt;
      if (loseArm > 1.1) {
        loseArm = 0;
        if (isDeadlock()) showResult(false);
      }
    }
  }

  if (renderer) renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

function openMenu() {
  mode = "menu";
  $("#menu").hidden = false;
  $("#result").hidden = true;
  document.body.classList.add("mode-menu");
  document.body.classList.remove("mode-play");
  const menu = $("#menu");
  menu.classList.remove("is-enter");
  void menu.offsetWidth;
  menu.classList.add("is-enter");
}

$("#btn-menu").onclick = () => openMenu();
$("#btn-mute").onclick = () => toggleMute();
$("#btn-again").onclick = () => startLevel(levelIndex);
$("#btn-next").onclick = () => startLevel(levelIndex + 1);

initThree();
buildMenu();
bindTrayClicks();
syncMuteBtn();
openMenu();
window.addEventListener("pointerdown", unlockAudio, { once: true });
requestAnimationFrame(tick);
