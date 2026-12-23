/**
 * 方块搬家 — 3D 体素关卡
 * boxes: 底下弹药池；Σ ants = 体素数
 * 输：5 凹槽满且槽内颜色都打不到暴露方块
 */

export const PALETTE = {
  R: "#ff3b5c",
  O: "#ff8a2b",
  Y: "#ffd400",
  G: "#2ee66b",
  B: "#3b7cff",
  P: "#c44dff",
  W: "#f2f4f8",
  K: "#2a2e3a",
  C: "#2ad4c8",
  N: "#c47a3a",
  S: "#ff6bab",
  A: "#7a5cff",
};

export const NEST_SLOTS = 5;

const DIRS6 = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function countByColor(voxels) {
  const m = {};
  for (const v of voxels) m[v.c] = (m[v.c] || 0) + 1;
  return m;
}

function finalize(lv) {
  const counts = countByColor(lv.voxels);
  const boxC = {};
  let sum = 0;
  for (const b of lv.boxes) {
    boxC[b.color] = (boxC[b.color] || 0) + b.ants;
    sum += b.ants;
  }
  if (sum !== lv.voxels.length) {
    throw new Error(`level ${lv.id}: Σ盒 ${sum} ≠ 体素 ${lv.voxels.length}`);
  }
  for (const c of Object.keys(counts)) {
    if ((boxC[c] || 0) !== counts[c]) {
      throw new Error(`level ${lv.id}: 色 ${c} 盒${boxC[c] || 0} ≠ 体素${counts[c]}`);
    }
  }
  return lv;
}

function centerVoxels(voxels) {
  if (!voxels.length) return voxels;
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  for (const v of voxels) {
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y);
    maxY = Math.max(maxY, v.y);
    minZ = Math.min(minZ, v.z);
    maxZ = Math.max(maxZ, v.z);
  }
  const cx = Math.floor((minX + maxX) / 2);
  const cy = Math.floor((minY + maxY) / 2);
  const cz = Math.floor((minZ + maxZ) / 2);
  return voxels.map((v) => ({
    x: v.x - cx,
    y: v.y - cy,
    z: v.z - cz,
    c: v.c,
  }));
}

function makeMap() {
  const map = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  return {
    map,
    key,
    set: (x, y, z, c) => map.set(key(x, y, z), { x, y, z, c }),
    has: (x, y, z) => map.has(key(x, y, z)),
    values: () => [...map.values()],
  };
}

/** 把完全被包住的内核涂成 paint(v) 返回的颜色 */
function buryCore(m, paint) {
  for (const v of m.values()) {
    const buried = DIRS6.every(([dx, dy, dz]) => m.has(v.x + dx, v.y + dy, v.z + dz));
    if (!buried) continue;
    const c = paint(v);
    if (c) m.set(v.x, v.y, v.z, c);
  }
}

function ellipsoid(m, cx, cy, cz, rx, ry, rz, color) {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  const z0 = Math.floor(cz - rz);
  const z1 = Math.ceil(cz + rz);
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const nz = (z - cz) / rz;
        if (nx * nx + ny * ny + nz * nz <= 1) m.set(x, y, z, color);
      }
    }
  }
}

function box(m, x0, x1, y0, y1, z0, z1, color) {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) m.set(x, y, z, color);
    }
  }
}

/** 小鸡：圆身 + 圆头 + 红冠 + 橙嘴脚，一眼能认 */
function buildChick() {
  const m = makeMap();
  // 圆滚身体（朝 +Z）
  ellipsoid(m, 5, 4, 4, 3.2, 3.0, 3.4, "Y");
  // 头略靠前上
  ellipsoid(m, 5, 8, 6.5, 2.3, 2.2, 2.3, "Y");
  // 红冠三瓣
  box(m, 4, 6, 11, 11, 6, 7, "R");
  box(m, 5, 5, 12, 12, 6, 7, "R");
  m.set(4, 11, 5, "R");
  m.set(6, 11, 5, "R");
  m.set(5, 12, 5, "R");
  // 橙嘴伸出
  box(m, 4, 6, 7, 8, 9, 10, "O");
  m.set(5, 7, 11, "O");
  m.set(5, 8, 11, "O");
  // 眼睛
  m.set(3, 9, 7, "K");
  m.set(7, 9, 7, "K");
  m.set(3, 9, 8, "K");
  m.set(7, 9, 8, "K");
  // 翅膀外轮廓
  box(m, 1, 1, 3, 5, 3, 5, "O");
  box(m, 9, 9, 3, 5, 3, 5, "O");
  // 脚
  box(m, 3, 3, 0, 1, 3, 5, "O");
  box(m, 7, 7, 0, 1, 3, 5, "O");
  m.set(2, 0, 4, "O");
  m.set(4, 0, 4, "O");
  m.set(6, 0, 4, "O");
  m.set(8, 0, 4, "O");
  buryCore(m, (v) => {
    if (v.z <= 3 && v.y >= 2 && v.y <= 5) return "W";
    if ((v.x <= 2 || v.x >= 8) && v.y >= 3 && v.y <= 5) return "O";
    return null;
  });
  return m.values();
}

/** 橘猫：卧姿侧脸，尖耳长尾 */
function buildCat() {
  const m = makeMap();
  // 身体横躺（长 z）
  ellipsoid(m, 5, 3, 5, 2.6, 2.4, 4.2, "O");
  // 头在前方
  ellipsoid(m, 5, 5, 9, 2.5, 2.4, 2.3, "O");
  // 尖耳朵
  box(m, 2, 3, 8, 9, 9, 10, "O");
  box(m, 7, 8, 8, 9, 9, 10, "O");
  m.set(2, 10, 9, "O");
  m.set(8, 10, 9, "O");
  m.set(3, 9, 9, "S");
  m.set(7, 9, 9, "S");
  // 翘尾巴在身后
  box(m, 5, 5, 3, 7, 0, 1, "O");
  box(m, 5, 6, 7, 8, 0, 0, "O");
  m.set(6, 8, 0, "O");
  m.set(7, 8, 0, "O");
  // 脸
  m.set(4, 6, 11, "K");
  m.set(6, 6, 11, "K");
  box(m, 4, 6, 4, 5, 11, 11, "S");
  m.set(5, 5, 12, "S");
  // 四条腿
  for (const [x, z] of [
    [3, 3],
    [7, 3],
    [3, 7],
    [7, 7],
  ]) {
    box(m, x, x, 0, 1, z, z + 1, "W");
  }
  buryCore(m, (v) => {
    if (v.y <= 2 && v.z >= 3 && v.z <= 7) return "W";
    if (v.y <= 3 && Math.abs(v.x - 5) <= 1) return "N";
    return null;
  });
  return m.values();
}

/** 小鱼：侧视，头右尾左，背鳍尾叉 */
function buildFish() {
  const m = makeMap();
  // 梭形身体沿 X
  ellipsoid(m, 6, 4, 4, 4.5, 2.2, 2.0, "B");
  // 头更圆一点
  ellipsoid(m, 10, 4, 4, 1.8, 1.9, 1.8, "C");
  // 叉形尾
  for (let dy = -3; dy <= 3; dy++) {
    const thick = 3 - Math.abs(dy);
    for (let t = 0; t < thick; t++) {
      m.set(1 - t, 4 + dy, 4, "P");
      m.set(0 - t, 4 + dy, 4, "P");
    }
  }
  m.set(0, 7, 4, "P");
  m.set(0, 1, 4, "P");
  // 背鳍
  box(m, 4, 7, 7, 7, 4, 4, "S");
  box(m, 5, 6, 8, 8, 4, 4, "S");
  // 腹鳍
  m.set(5, 1, 4, "S");
  m.set(6, 1, 4, "S");
  // 眼 + 嘴
  m.set(11, 5, 4, "K");
  m.set(11, 5, 3, "W");
  m.set(12, 4, 4, "C");
  buryCore(m, (v) => {
    if (v.y <= 3) return "Y";
    if (v.x >= 8) return "C";
    return null;
  });
  return m.values();
}

/** 青蛙：正面蹲姿，大眼泡短腿 */
function buildFrog() {
  const m = makeMap();
  // 宽扁身子
  ellipsoid(m, 5, 2, 4, 4.0, 1.8, 3.0, "G");
  // 头
  ellipsoid(m, 5, 4, 6, 3.0, 1.8, 2.4, "G");
  // 左右眼泡
  ellipsoid(m, 2, 6, 6, 1.4, 1.3, 1.3, "G");
  ellipsoid(m, 8, 6, 6, 1.4, 1.3, 1.3, "G");
  box(m, 2, 2, 6, 7, 7, 7, "R");
  box(m, 8, 8, 6, 7, 7, 7, "R");
  m.set(2, 6, 6, "K");
  m.set(8, 6, 6, "K");
  // 嘴缝
  box(m, 3, 7, 3, 3, 8, 8, "K");
  // 前腿
  box(m, 1, 2, 0, 1, 5, 6, "G");
  box(m, 8, 9, 0, 1, 5, 6, "G");
  // 后腿蹲着外撇
  box(m, 0, 1, 0, 1, 2, 3, "G");
  box(m, 9, 10, 0, 1, 2, 3, "G");
  box(m, 0, 0, 0, 0, 1, 2, "Y");
  box(m, 10, 10, 0, 0, 1, 2, "Y");
  buryCore(m, (v) => {
    if (v.z <= 3 && v.y <= 2) return "Y";
    if (v.y <= 1) return "W";
    return null;
  });
  return m.values();
}

/** 小猪：圆滚粉身 + 方鼻子 + 小耳 */
function buildPig() {
  const m = makeMap();
  ellipsoid(m, 5, 3, 4, 3.3, 2.6, 3.5, "S");
  ellipsoid(m, 5, 6, 7, 2.5, 2.3, 2.4, "S");
  // 招风耳
  box(m, 2, 3, 8, 9, 6, 7, "S");
  box(m, 7, 8, 8, 9, 6, 7, "S");
  m.set(2, 8, 6, "R");
  m.set(8, 8, 6, "R");
  // 突出猪鼻
  box(m, 3, 7, 5, 6, 10, 11, "N");
  m.set(4, 6, 11, "K");
  m.set(6, 6, 11, "K");
  // 眼
  m.set(3, 7, 8, "K");
  m.set(7, 7, 8, "K");
  // 卷尾巴
  m.set(5, 4, 0, "S");
  m.set(5, 5, 0, "S");
  m.set(6, 5, 0, "S");
  m.set(6, 4, 0, "S");
  m.set(5, 3, 0, "S");
  // 四蹄
  for (const [x, z] of [
    [3, 2],
    [7, 2],
    [3, 6],
    [7, 6],
  ]) {
    box(m, x, x, 0, 1, z, z + 1, "N");
  }
  buryCore(m, (v) => {
    if (v.z <= 3 && v.y >= 2 && v.y <= 4) return "W";
    return null;
  });
  return m.values();
}

/** 小鸭：船身 + 圆头 + 扁嘴 */
function buildDuck() {
  const m = makeMap();
  // 船形身子
  ellipsoid(m, 5, 2, 4, 3.5, 2.0, 4.0, "Y");
  // 头
  ellipsoid(m, 5, 5, 7, 2.2, 2.1, 2.2, "Y");
  // 扁嘴
  box(m, 3, 7, 4, 5, 9, 11, "O");
  box(m, 4, 6, 5, 5, 12, 12, "O");
  // 眼
  m.set(3, 6, 8, "K");
  m.set(7, 6, 8, "K");
  // 翅
  box(m, 1, 1, 2, 3, 3, 5, "W");
  box(m, 9, 9, 2, 3, 3, 5, "W");
  // 脚蹼
  box(m, 3, 4, 0, 0, 4, 6, "O");
  box(m, 6, 7, 0, 0, 4, 6, "O");
  m.set(3, 1, 5, "O");
  m.set(7, 1, 5, "O");
  buryCore(m, (v) => {
    if (v.z <= 2) return "W";
    if ((v.x <= 2 || v.x >= 8) && v.y >= 1 && v.y <= 3) return "W";
    return null;
  });
  return m.values();
}

const RAW = [
  { id: 1, name: "小鸡", voxels: centerVoxels(buildChick()) },
  { id: 2, name: "橘猫", voxels: centerVoxels(buildCat()) },
  { id: 3, name: "小鱼", voxels: centerVoxels(buildFish()) },
  { id: 4, name: "青蛙", voxels: centerVoxels(buildFrog()) },
  { id: 5, name: "小猪", voxels: centerVoxels(buildPig()) },
  { id: 6, name: "小鸭", voxels: centerVoxels(buildDuck()) },
];

/** 弹药出场：外露陷阱色偏前，内核色靠后 */
const ORDERS = {
  1: ["O", "R", "K", "W", "Y"],
  2: ["S", "W", "K", "N", "O"],
  3: ["P", "S", "K", "W", "Y", "C", "B"],
  4: ["R", "Y", "K", "W", "G"],
  5: ["N", "R", "K", "W", "S"],
  6: ["O", "K", "W", "Y"],
};

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function splitRandom(color, total) {
  if (total <= 0) return [];
  if (total <= 14) return [{ color, ants: total }];

  const maxBoxes = total <= 40 ? 2 : total <= 90 ? 3 : 4;
  const parts = [];
  let left = total;
  for (let i = 0; i < maxBoxes - 1 && left > 9; i++) {
    const remainSlots = maxBoxes - i;
    const maxTake = left - (remainSlots - 1) * 3;
    const wantBig = i % 2 === 0;
    let n;
    if (wantBig) {
      const lo = Math.min(22, maxTake);
      const hi = Math.min(50, maxTake);
      n = lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
    } else {
      const lo = 3;
      const hi = Math.min(9, maxTake);
      n = lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
    }
    n = Math.max(3, Math.min(n, maxTake));
    parts.push(n);
    left -= n;
  }
  parts.push(left);
  return shuffle(parts.map((ants) => ({ color, ants })));
}

export function buildAmmo(lv) {
  const counts = countByColor(lv.voxels);
  const order = ORDERS[lv.id] || Object.keys(counts);
  const seen = new Set();
  const boxes = [];
  for (const c of order) {
    if (!counts[c]) continue;
    seen.add(c);
    boxes.push(...splitRandom(c, counts[c]));
  }
  for (const c of Object.keys(counts)) {
    if (seen.has(c)) continue;
    boxes.push(...splitRandom(c, counts[c]));
  }
  return shuffle(boxes);
}

export const LEVELS = RAW.map((lv) => {
  const boxes = buildAmmo(lv);
  return finalize({ ...lv, boxes });
});
