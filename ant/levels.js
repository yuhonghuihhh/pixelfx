/**
 * 方块开炮 — 3D 体素关卡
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

/** 到空气的深度：0=外露，越大越靠里 */
function distToAir(m) {
  const dist = new Map();
  const q = [];
  for (const v of m.values()) {
    const exposed = DIRS6.some(
      ([dx, dy, dz]) => !m.has(v.x + dx, v.y + dy, v.z + dz)
    );
    if (!exposed) continue;
    const k = m.key(v.x, v.y, v.z);
    dist.set(k, 0);
    q.push(v);
  }
  for (let i = 0; i < q.length; i++) {
    const v = q[i];
    const d = dist.get(m.key(v.x, v.y, v.z));
    for (const [dx, dy, dz] of DIRS6) {
      const x = v.x + dx;
      const y = v.y + dy;
      const z = v.z + dz;
      if (!m.has(x, y, z)) continue;
      const k = m.key(x, y, z);
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      q.push({ x, y, z });
    }
  }
  return dist;
}

/**
 * 按剥层上色：外壳 → 中间 → 内核，逼玩家按顺序打。
 * keep 里的颜色（五官等）不动。
 */
function peelLayers(m, keep, layers) {
  const dist = distToAir(m);
  const keepSet = keep instanceof Set ? keep : new Set(keep);
  for (const v of m.values()) {
    if (keepSet.has(v.c)) continue;
    const d = dist.get(m.key(v.x, v.y, v.z)) ?? 0;
    for (const layer of layers) {
      if (d >= layer.min && d <= layer.max) {
        m.set(v.x, v.y, v.z, layer.color);
        break;
      }
    }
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

/** 在已有体素上刷强调色（需加入 peel keep） */
function dab(m, cx, cy, cz, rx, ry, rz, color) {
  ellipsoid(m, cx, cy, cz, rx, ry, rz, color);
}

/**
 * 中等体量（约 700–1400 块）就够认形。
 * 每关尽量 5～6 色，弹药才不会只剩两三种。
 */
function buildChick() {
  const m = makeMap();
  ellipsoid(m, 8, 4.2, 7, 5.0, 4.0, 4.6, "Y");
  ellipsoid(m, 8, 3.2, 7, 4.2, 3.2, 4.0, "Y");
  ellipsoid(m, 8, 9.6, 10.2, 3.5, 3.3, 3.4, "Y");
  ellipsoid(m, 8, 7.6, 9.4, 2.6, 1.8, 2.4, "Y");
  // 红冠
  dab(m, 8, 13.2, 10, 1.4, 1.2, 1.2, "R");
  box(m, 7, 9, 12, 14, 9, 11, "R");
  // 粉颊
  dab(m, 5, 9, 11, 1.2, 1.0, 1.0, "S");
  dab(m, 11, 9, 11, 1.2, 1.0, 1.0, "S");
  // 喙 + 脚
  box(m, 7, 9, 8, 9, 13, 14, "O");
  m.set(8, 8, 15, "O");
  m.set(8, 9, 15, "O");
  m.set(5, 10, 11, "K");
  m.set(11, 10, 11, "K");
  m.set(5, 10, 10, "K");
  m.set(11, 10, 10, "K");
  ellipsoid(m, 2.2, 4.5, 7, 1.8, 2.2, 2.8, "Y");
  ellipsoid(m, 13.8, 4.5, 7, 1.8, 2.2, 2.8, "Y");
  // 翅尖青绿点缀
  dab(m, 1.5, 4.5, 7, 1.0, 1.2, 1.4, "G");
  dab(m, 14.5, 4.5, 7, 1.0, 1.2, 1.4, "G");
  box(m, 5, 6, 0, 1, 6, 7, "O");
  box(m, 10, 11, 0, 1, 6, 7, "O");
  for (const x of [4, 5, 6, 7]) m.set(x, 0, 8, "O");
  for (const x of [9, 10, 11, 12]) m.set(x, 0, 8, "O");
  peelLayers(m, ["K", "O", "R", "S", "G"], [
    { min: 0, max: 1, color: "Y" },
    { min: 2, max: 3, color: "W" },
    { min: 4, max: 99, color: "C" },
  ]);
  return m.values();
}

function buildCat() {
  const m = makeMap();
  ellipsoid(m, 7, 4, 8, 3.8, 3.4, 7.2, "O");
  ellipsoid(m, 7, 3, 8, 3.2, 2.6, 6.2, "O");
  ellipsoid(m, 7, 6.5, 15, 3.4, 3.2, 3.2, "O");
  box(m, 4, 5, 9, 12, 14, 15, "O");
  box(m, 9, 10, 9, 12, 14, 15, "O");
  // 耳内侧粉
  box(m, 4, 5, 10, 11, 15, 15, "S");
  box(m, 9, 10, 10, 11, 15, 15, "S");
  box(m, 7, 7, 3, 9, 0, 1, "O");
  box(m, 7, 9, 9, 10, 0, 0, "O");
  ellipsoid(m, 7, 2, 8, 2.4, 1.4, 5.0, "W");
  // 项圈
  box(m, 5, 9, 5, 6, 13, 14, "A");
  dab(m, 7, 5, 14, 0.9, 0.9, 0.9, "Y");
  m.set(5, 7, 17, "K");
  m.set(9, 7, 17, "K");
  box(m, 6, 8, 5, 6, 17, 17, "S");
  for (const [x, z] of [
    [4, 4],
    [9, 4],
    [4, 11],
    [9, 11],
  ]) {
    box(m, x, x, 0, 2, z, z + 1, "O");
  }
  peelLayers(m, ["K", "W", "S", "A", "Y"], [
    { min: 0, max: 1, color: "O" },
    { min: 2, max: 3, color: "N" },
    { min: 4, max: 99, color: "C" },
  ]);
  return m.values();
}

function buildWhale() {
  const m = makeMap();
  ellipsoid(m, 9, 5, 6, 8.5, 3.8, 4.0, "B");
  ellipsoid(m, 8, 4, 6, 7.0, 3.0, 3.2, "B");
  ellipsoid(m, 16, 5, 6, 4.4, 3.6, 3.8, "B");
  ellipsoid(m, 10, 2, 6, 6.5, 1.5, 2.8, "W");
  ellipsoid(m, 15, 2.5, 6, 3.2, 1.3, 2.4, "W");
  // 背斑 / 腮粉
  dab(m, 6, 7, 6, 1.6, 1.0, 1.4, "A");
  dab(m, 12, 7, 5, 1.4, 1.0, 1.2, "P");
  dab(m, 16, 3, 6, 1.8, 1.0, 1.6, "S");
  box(m, 0, 2, 4, 5, 1, 4, "B");
  box(m, 0, 2, 4, 5, 8, 11, "B");
  // 尾鳍黄边
  dab(m, 1, 4.5, 2.5, 1.2, 1.0, 1.4, "Y");
  dab(m, 1, 4.5, 9.5, 1.2, 1.0, 1.4, "Y");
  box(m, 7, 9, 8, 9, 5, 7, "C");
  // 喷水孔
  box(m, 15, 16, 8, 8, 5, 7, "C");
  // 双眼：头左右两侧
  box(m, 16, 17, 5, 6, 2, 3, "K");
  box(m, 16, 17, 5, 6, 9, 10, "K");
  dab(m, 16.5, 5.5, 2.5, 0.9, 0.8, 0.9, "W");
  dab(m, 16.5, 5.5, 9.5, 0.9, 0.8, 0.9, "W");
  m.set(17, 6, 2, "K");
  m.set(17, 6, 3, "K");
  m.set(17, 6, 9, "K");
  m.set(17, 6, 10, "K");
  box(m, 11, 14, 2, 3, 1, 2, "B");
  box(m, 11, 14, 2, 3, 10, 11, "B");
  peelLayers(m, ["K", "W", "A", "P", "S", "Y", "C"], [
    { min: 0, max: 1, color: "B" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildFrog() {
  const m = makeMap();
  ellipsoid(m, 8, 3, 7, 6.2, 2.6, 4.8, "G");
  ellipsoid(m, 8, 2, 6, 5.2, 1.8, 4.0, "G");
  ellipsoid(m, 8, 5, 9.5, 4.6, 2.4, 3.6, "G");
  ellipsoid(m, 3, 7, 9, 1.8, 1.5, 1.5, "G");
  ellipsoid(m, 13, 7, 9, 1.8, 1.5, 1.5, "G");
  // 眼圈黄 + 瞳孔
  dab(m, 3, 7, 9.5, 1.2, 1.0, 1.0, "Y");
  dab(m, 13, 7, 9.5, 1.2, 1.0, 1.0, "Y");
  m.set(3, 7, 10, "K");
  m.set(13, 7, 10, "K");
  // 肚皮 + 背斑
  box(m, 5, 11, 2, 4, 10, 12, "Y");
  dab(m, 8, 5, 5, 1.8, 1.2, 1.4, "C");
  dab(m, 5, 4, 6, 1.2, 1.0, 1.2, "B");
  dab(m, 11, 4, 6, 1.2, 1.0, 1.2, "B");
  // 舌尖
  box(m, 7, 9, 3, 3, 12, 13, "S");
  box(m, 1, 3, 0, 2, 8, 10, "G");
  box(m, 13, 15, 0, 2, 8, 10, "G");
  box(m, 0, 2, 0, 2, 2, 5, "G");
  box(m, 14, 16, 0, 2, 2, 5, "G");
  peelLayers(m, ["K", "Y", "C", "B", "S"], [
    { min: 0, max: 1, color: "G" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "W" },
  ]);
  return m.values();
}

function buildPig() {
  const m = makeMap();
  ellipsoid(m, 8, 5, 7, 5.8, 4.4, 6.0, "S");
  ellipsoid(m, 8, 4, 6, 5.0, 3.4, 5.0, "S");
  ellipsoid(m, 8, 8, 11, 3.8, 3.4, 3.6, "S");
  box(m, 4, 5, 11, 13, 9, 11, "S");
  box(m, 11, 12, 11, 13, 9, 11, "S");
  // 耳内侧更深粉
  box(m, 4, 5, 12, 12, 11, 11, "R");
  box(m, 11, 12, 12, 12, 11, 11, "R");
  box(m, 5, 11, 6, 8, 14, 16, "S");
  // 鼻头高光白
  box(m, 6, 10, 6, 8, 15, 16, "W");
  box(m, 7, 8, 7, 8, 16, 16, "K");
  box(m, 9, 9, 7, 8, 16, 16, "K");
  m.set(5, 9, 12, "K");
  m.set(11, 9, 12, "K");
  // 蝴蝶结
  dab(m, 8, 4, 2, 1.6, 1.2, 1.2, "A");
  dab(m, 6.5, 4, 2, 1.0, 0.8, 0.8, "Y");
  dab(m, 9.5, 4, 2, 1.0, 0.8, 0.8, "Y");
  for (const [x, z] of [
    [5, 3],
    [10, 3],
    [5, 9],
    [10, 9],
  ]) {
    box(m, x, x, 0, 1, z, z + 1, "N");
  }
  peelLayers(m, ["K", "N", "W", "R", "A", "Y"], [
    { min: 0, max: 1, color: "S" },
    { min: 2, max: 3, color: "P" },
    { min: 4, max: 99, color: "O" },
  ]);
  return m.values();
}

function buildDuck() {
  const m = makeMap();
  ellipsoid(m, 8, 3, 7, 5.8, 3.0, 6.4, "Y");
  ellipsoid(m, 8, 2, 6, 4.8, 2.2, 5.2, "Y");
  // 绿头
  ellipsoid(m, 8, 7, 12, 3.2, 3.0, 3.0, "G");
  ellipsoid(m, 8, 5, 10, 3.6, 2.4, 2.8, "G");
  // 颈环白 + 翅青
  box(m, 5, 11, 4, 5, 10, 12, "W");
  dab(m, 2, 3, 7, 1.4, 1.4, 2.0, "C");
  dab(m, 14, 3, 7, 1.4, 1.4, 2.0, "C");
  box(m, 5, 11, 5, 6, 14, 17, "O");
  box(m, 7, 9, 6, 6, 18, 18, "O");
  // 嘴根一点红
  dab(m, 8, 5.5, 15, 1.2, 0.8, 1.0, "R");
  m.set(5, 8, 12, "K");
  m.set(11, 8, 12, "K");
  box(m, 5, 6, 0, 0, 6, 9, "O");
  box(m, 10, 11, 0, 0, 6, 9, "O");
  peelLayers(m, ["K", "O", "G", "W", "C", "R"], [
    { min: 0, max: 1, color: "Y" },
    { min: 2, max: 3, color: "B" },
    { min: 4, max: 99, color: "N" },
  ]);
  return m.values();
}

function buildRabbit() {
  const m = makeMap();
  ellipsoid(m, 8, 5, 7, 4.8, 4.2, 5.0, "N");
  ellipsoid(m, 8, 4, 6, 4.0, 3.2, 4.0, "N");
  ellipsoid(m, 8, 9, 10, 3.6, 3.2, 3.4, "N");
  box(m, 4, 5, 12, 19, 9, 10, "N");
  box(m, 11, 12, 12, 19, 9, 10, "N");
  box(m, 4, 5, 13, 18, 10, 10, "S");
  box(m, 11, 12, 13, 18, 10, 10, "S");
  m.set(5, 10, 12, "K");
  m.set(11, 10, 12, "K");
  // 鼻 + 颊 + 领结
  box(m, 7, 9, 8, 9, 12, 13, "S");
  dab(m, 5, 9, 11, 1.1, 0.9, 1.0, "P");
  dab(m, 11, 9, 11, 1.1, 0.9, 1.0, "P");
  dab(m, 8, 4, 4, 1.4, 1.0, 1.2, "A");
  ellipsoid(m, 8, 3, 8, 2.6, 2.2, 2.4, "W");
  box(m, 4, 5, 0, 2, 3, 5, "N");
  box(m, 11, 12, 0, 2, 3, 5, "N");
  box(m, 5, 5, 0, 2, 9, 10, "N");
  box(m, 11, 11, 0, 2, 9, 10, "N");
  ellipsoid(m, 8, 5, 1, 1.6, 1.6, 1.4, "W");
  peelLayers(m, ["K", "W", "S", "P", "A"], [
    { min: 0, max: 1, color: "N" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "O" },
  ]);
  return m.values();
}

function buildPanda() {
  const m = makeMap();
  ellipsoid(m, 8, 5, 7, 5.6, 4.8, 5.4, "W");
  ellipsoid(m, 8, 4, 6, 4.6, 3.6, 4.4, "W");
  ellipsoid(m, 8, 9, 10, 4.0, 3.6, 3.6, "W");
  ellipsoid(m, 3, 12, 10, 1.7, 1.5, 1.4, "K");
  ellipsoid(m, 13, 12, 10, 1.7, 1.5, 1.4, "K");
  box(m, 4, 5, 8, 10, 11, 12, "K");
  box(m, 11, 12, 8, 10, 11, 12, "K");
  m.set(4, 9, 12, "W");
  m.set(12, 9, 12, "W");
  box(m, 7, 9, 7, 7, 13, 13, "K");
  // 竹子 / 竹叶点缀
  box(m, 1, 2, 2, 10, 7, 8, "G");
  box(m, 1, 2, 6, 7, 6, 9, "G");
  dab(m, 2, 9, 6, 1.2, 1.0, 1.2, "Y");
  dab(m, 2, 4, 9, 1.0, 0.8, 1.0, "Y");
  // 腮红
  dab(m, 5, 8, 12, 1.0, 0.8, 0.8, "S");
  dab(m, 11, 8, 12, 1.0, 0.8, 0.8, "S");
  box(m, 2, 4, 0, 3, 3, 5, "K");
  box(m, 12, 14, 0, 3, 3, 5, "K");
  box(m, 2, 4, 0, 3, 8, 10, "K");
  box(m, 12, 14, 0, 3, 8, 10, "K");
  peelLayers(m, ["K", "G", "Y", "S"], [
    { min: 0, max: 1, color: "W" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildPenguin() {
  const m = makeMap();
  ellipsoid(m, 7, 7, 5, 3.6, 5.8, 3.4, "K");
  ellipsoid(m, 7, 6, 5, 2.8, 4.6, 2.6, "K");
  ellipsoid(m, 7, 6.5, 6.5, 2.4, 4.4, 1.6, "W");
  ellipsoid(m, 7, 12.5, 5, 2.8, 2.6, 2.6, "K");
  box(m, 5, 9, 11, 12, 6, 6, "W");
  box(m, 6, 8, 11, 12, 7, 9, "O");
  m.set(7, 11, 10, "O");
  // 领黄 + 翅青边
  dab(m, 7, 9, 6.5, 1.8, 1.2, 1.0, "Y");
  box(m, 3, 3, 3, 9, 4, 5, "K");
  box(m, 11, 11, 3, 9, 4, 5, "K");
  dab(m, 3, 6, 5, 0.9, 1.6, 1.0, "C");
  dab(m, 11, 6, 5, 0.9, 1.6, 1.0, "C");
  // 围巾一点红
  box(m, 5, 9, 8, 9, 3, 4, "R");
  box(m, 4, 6, 0, 0, 5, 7, "O");
  box(m, 8, 10, 0, 0, 5, 7, "O");
  peelLayers(m, ["O", "W", "K", "Y", "C", "R"], [
    { min: 0, max: 1, color: "K" },
    { min: 2, max: 3, color: "B" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildElephant() {
  const m = makeMap();
  ellipsoid(m, 8, 6, 7, 5.8, 5.0, 5.6, "N");
  ellipsoid(m, 8, 5, 6, 4.8, 3.8, 4.6, "N");
  ellipsoid(m, 8, 9.5, 10, 4.0, 3.6, 3.8, "N");
  // 粉耳
  ellipsoid(m, 1, 8, 7, 2.6, 3.6, 2.4, "S");
  ellipsoid(m, 15, 8, 7, 2.6, 3.6, 2.4, "S");
  dab(m, 1, 8, 7, 1.4, 2.2, 1.2, "P");
  dab(m, 15, 8, 7, 1.4, 2.2, 1.2, "P");
  box(m, 7, 9, 1, 8, 13, 14, "N");
  box(m, 7, 9, 0, 2, 14, 16, "N");
  m.set(8, 0, 17, "N");
  m.set(5, 10, 12, "K");
  m.set(11, 10, 12, "K");
  // 象牙
  box(m, 5, 5, 5, 8, 12, 13, "W");
  box(m, 11, 11, 5, 8, 12, 13, "W");
  // 毯子装饰
  box(m, 5, 11, 7, 9, 5, 9, "R");
  dab(m, 8, 8, 7, 1.4, 1.0, 1.6, "Y");
  dab(m, 6, 8, 6, 1.0, 0.8, 1.0, "A");
  dab(m, 10, 8, 8, 1.0, 0.8, 1.0, "A");
  for (const [x, z] of [
    [4, 3],
    [11, 3],
    [4, 9],
    [11, 9],
  ]) {
    box(m, x, x + 1, 0, 3, z, z + 1, "N");
  }
  peelLayers(m, ["K", "W", "S", "P", "R", "Y", "A"], [
    { min: 0, max: 1, color: "N" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "B" },
  ]);
  return m.values();
}

function buildTiger() {
  const m = makeMap();
  ellipsoid(m, 8, 4.5, 8, 3.6, 3.4, 6.8, "O");
  ellipsoid(m, 8, 3.5, 8, 3.0, 2.6, 5.8, "O");
  ellipsoid(m, 8, 7.2, 15, 3.6, 3.4, 3.4, "O");
  ellipsoid(m, 8, 2.2, 8, 2.4, 1.4, 5.0, "W");
  box(m, 6, 10, 5, 6, 17, 18, "W");
  box(m, 4, 5, 10, 12, 14, 15, "O");
  box(m, 11, 12, 10, 12, 14, 15, "O");
  // 耳粉 + 眼周黄
  box(m, 4, 5, 11, 11, 15, 15, "S");
  box(m, 11, 12, 11, 11, 15, 15, "S");
  dab(m, 5, 8, 16, 1.0, 0.9, 0.9, "Y");
  dab(m, 11, 8, 16, 1.0, 0.9, 0.9, "Y");
  m.set(5, 8, 17, "K");
  m.set(11, 8, 17, "K");
  m.set(8, 6, 19, "K");
  for (const z of [4, 7, 10, 12]) {
    box(m, 4, 4, 3, 6, z, z, "K");
    box(m, 12, 12, 3, 6, z, z, "K");
  }
  box(m, 7, 9, 10, 10, 15, 15, "K");
  m.set(6, 9, 16, "K");
  m.set(10, 9, 16, "K");
  // 尾尖白 + 颈红绳
  box(m, 8, 8, 4, 6, 0, 2, "O");
  box(m, 8, 10, 6, 7, 0, 0, "W");
  box(m, 5, 11, 6, 7, 13, 14, "R");
  for (const [x, z] of [
    [4, 4],
    [10, 4],
    [4, 11],
    [10, 11],
  ]) {
    box(m, x, x + 1, 0, 2, z, z + 1, "O");
  }
  peelLayers(m, ["K", "W", "S", "Y", "R"], [
    { min: 0, max: 1, color: "O" },
    { min: 2, max: 3, color: "N" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildBear() {
  const m = makeMap();
  ellipsoid(m, 8, 5, 7, 5.4, 4.6, 5.2, "N");
  ellipsoid(m, 8, 4, 7, 4.6, 3.6, 4.4, "N");
  ellipsoid(m, 8, 9.5, 10.5, 4.0, 3.6, 3.8, "N");
  ellipsoid(m, 8, 8, 14, 2.2, 1.8, 1.8, "N");
  box(m, 7, 9, 7, 8, 15, 16, "W");
  m.set(8, 8, 17, "K");
  ellipsoid(m, 3.5, 12, 10, 1.5, 1.4, 1.2, "N");
  ellipsoid(m, 12.5, 12, 10, 1.5, 1.4, 1.2, "N");
  // 耳粉 + 舌红 + 蜂罐
  dab(m, 3.5, 12, 10, 0.9, 0.8, 0.8, "S");
  dab(m, 12.5, 12, 10, 0.9, 0.8, 0.8, "S");
  box(m, 7, 9, 7, 7, 16, 17, "R");
  dab(m, 12, 3, 4, 1.6, 1.8, 1.4, "Y");
  dab(m, 12, 4, 4, 1.2, 1.0, 1.0, "O");
  m.set(5, 10, 13, "K");
  m.set(11, 10, 13, "K");
  ellipsoid(m, 8, 3.5, 7, 3.2, 2.6, 3.6, "W");
  // 围巾青
  box(m, 5, 11, 6, 7, 9, 12, "C");
  for (const [x, z] of [
    [3, 3],
    [11, 3],
    [3, 10],
    [11, 10],
  ]) {
    box(m, x, x + 2, 0, 3, z, z + 1, "N");
  }
  box(m, 7, 9, 4, 5, 1, 2, "N");
  peelLayers(m, ["K", "W", "S", "R", "Y", "O", "C"], [
    { min: 0, max: 1, color: "N" },
    { min: 2, max: 3, color: "P" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildCactus() {
  const m = makeMap();
  // 主茎
  ellipsoid(m, 8, 8, 7, 2.4, 7.2, 2.4, "G");
  box(m, 6, 10, 1, 14, 5, 9, "G");
  // 左右臂
  box(m, 2, 6, 8, 10, 6, 8, "G");
  box(m, 2, 4, 8, 13, 6, 8, "G");
  box(m, 10, 14, 6, 8, 6, 8, "G");
  box(m, 12, 14, 6, 12, 6, 8, "G");
  // 顶花：粉 + 紫 + 黄蕊
  ellipsoid(m, 8, 16, 7, 1.8, 1.4, 1.8, "S");
  dab(m, 8, 16.5, 7, 1.2, 1.0, 1.2, "P");
  m.set(8, 17, 7, "Y");
  // 刺点 / 条纹黄
  for (const y of [4, 7, 10, 12]) {
    m.set(6, y, 5, "Y");
    m.set(10, y, 9, "Y");
  }
  // 花盆红边
  box(m, 4, 12, 0, 2, 4, 10, "N");
  box(m, 5, 11, 2, 3, 5, 9, "N");
  box(m, 4, 12, 2, 2, 4, 10, "R");
  peelLayers(m, ["S", "Y", "N", "P", "R"], [
    { min: 0, max: 1, color: "G" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildSunflower() {
  const m = makeMap();
  ellipsoid(m, 8, 14, 7, 2.6, 2.4, 2.2, "N");
  // 花心橙点
  dab(m, 8, 14, 7, 1.4, 1.2, 1.2, "O");
  for (const [dx, dy] of [
    [0, 4],
    [3, 3],
    [4, 0],
    [3, -3],
    [0, -4],
    [-3, -3],
    [-4, 0],
    [-3, 3],
    [2, 4],
    [-2, 4],
    [4, 2],
    [4, -2],
    [2, -4],
    [-2, -4],
    [-4, 2],
    [-4, -2],
  ]) {
    ellipsoid(m, 8 + dx, 14 + dy, 7, 1.5, 1.4, 1.2, "Y");
  }
  // 部分花瓣偏橙
  dab(m, 12, 14, 7, 1.3, 1.2, 1.0, "O");
  dab(m, 4, 14, 7, 1.3, 1.2, 1.0, "O");
  box(m, 7, 9, 0, 11, 6, 8, "G");
  ellipsoid(m, 4, 7, 7, 2.4, 1.2, 1.6, "G");
  ellipsoid(m, 12, 6, 7, 2.4, 1.2, 1.6, "G");
  // 叶脉青 + 小虫红点
  dab(m, 4, 7, 7, 1.2, 0.7, 0.9, "C");
  dab(m, 12, 6, 7, 1.2, 0.7, 0.9, "C");
  m.set(10, 8, 8, "R");
  box(m, 5, 11, 0, 1, 5, 9, "N");
  // 盆沿白
  box(m, 5, 11, 1, 1, 5, 9, "W");
  peelLayers(m, ["Y", "N", "O", "C", "R", "W"], [
    { min: 0, max: 1, color: "G" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildMushroom() {
  const m = makeMap();
  ellipsoid(m, 8, 9, 7, 5.4, 2.8, 5.0, "R");
  ellipsoid(m, 8, 8, 7, 4.6, 2.0, 4.2, "R");
  // 白斑 + 紫斑
  for (const [x, z] of [
    [5, 5],
    [10, 5],
    [6, 9],
    [11, 8],
    [8, 4],
    [4, 8],
  ]) {
    box(m, x, x + 1, 10, 10, z, z + 1, "W");
  }
  dab(m, 9, 10, 6, 1.2, 0.8, 1.2, "P");
  dab(m, 6, 10, 7, 1.0, 0.8, 1.0, "Y");
  ellipsoid(m, 8, 4, 7, 2.2, 3.6, 2.2, "W");
  box(m, 6, 10, 0, 6, 5, 9, "W");
  // 菌环青
  box(m, 6, 10, 5, 6, 5, 9, "C");
  box(m, 5, 11, 0, 0, 4, 10, "N");
  // 草地点缀
  dab(m, 4, 1, 4, 1.2, 0.8, 1.2, "G");
  dab(m, 12, 1, 9, 1.2, 0.8, 1.2, "G");
  peelLayers(m, ["W", "N", "P", "Y", "C", "G"], [
    { min: 0, max: 1, color: "R" },
    { min: 2, max: 3, color: "O" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildPottedPlant() {
  const m = makeMap();
  box(m, 4, 12, 0, 4, 4, 10, "O");
  box(m, 5, 11, 4, 5, 5, 9, "O");
  box(m, 5, 11, 1, 3, 5, 9, "N");
  // 盆花纹
  box(m, 4, 12, 2, 2, 4, 10, "R");
  dab(m, 8, 2, 4, 1.2, 0.8, 0.8, "Y");
  ellipsoid(m, 8, 10, 7, 4.2, 4.0, 3.6, "G");
  ellipsoid(m, 5, 11, 6, 2.4, 3.2, 2.2, "G");
  ellipsoid(m, 11, 11, 8, 2.4, 3.2, 2.2, "G");
  ellipsoid(m, 8, 13, 7, 2.0, 2.4, 2.0, "G");
  // 多彩小花
  dab(m, 6, 14, 7, 1.2, 1.0, 1.0, "S");
  dab(m, 10, 14, 6, 1.2, 1.0, 1.0, "P");
  dab(m, 8, 15, 8, 1.2, 1.0, 1.0, "Y");
  dab(m, 9, 13, 5, 1.0, 0.9, 1.0, "A");
  dab(m, 5, 12, 8, 1.0, 0.9, 1.0, "R");
  peelLayers(m, ["O", "N", "S", "Y", "R", "P", "A"], [
    { min: 0, max: 1, color: "G" },
    { min: 2, max: 3, color: "C" },
    { min: 4, max: 99, color: "W" },
  ]);
  return m.values();
}

function buildWatermelon() {
  const m = makeMap();
  // 半个西瓜：后半球绿皮，切面朝前（+Z）露出红瓤
  const cx = 8,
    cy = 6,
    cz = 7;
  const rx = 6.6,
    ry = 5.4,
    rz = 6.2;
  const cut = cz;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + 0.6); z++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const nz = (z - cz) / rz;
        const d2 = nx * nx + ny * ny + nz * nz;
        if (d2 > 1) continue;
        if (z > cut + 0.35) continue;
        const dist = Math.sqrt(d2);
        const onFace = z >= cut - 0.55;
        let c;
        if (onFace) {
          if (dist > 0.9) c = "G";
          else if (dist > 0.74) c = "W";
          else c = "R";
        } else if (dist > 0.88) {
          // 外皮深绿条纹
          const stripe = Math.floor((Math.atan2(ny, nx) + Math.PI) * 3.2) % 2;
          c = stripe === 0 ? "G" : "C";
        } else if (dist > 0.72) c = "W";
        else c = "R";
        m.set(x, y, z, c);
      }
    }
  }
  // 切面上的瓜子
  for (const [x, y] of [
    [5, 5],
    [7, 4],
    [9, 6],
    [6, 7],
    [10, 5],
    [8, 3],
    [4, 6],
    [11, 7],
    [7, 6],
    [9, 4],
  ]) {
    if (!m.has(x, y, cut) && !m.has(x, y, cut - 1)) continue;
    m.set(x, y, cut, "K");
    if (m.has(x, y, cut - 1)) m.set(x, y, cut - 1, "K");
  }
  // 蒂
  box(m, 7, 9, 11, 12, 4, 6, "N");
  dab(m, 8, 12.5, 5, 1.2, 1.0, 1.2, "N");
  dab(m, 8, 13, 5, 0.9, 0.8, 0.9, "G");
  peelLayers(m, ["K", "R", "W", "G", "C", "N"], [
    { min: 3, max: 4, color: "Y" },
    { min: 5, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildDonut() {
  const m = makeMap();
  const cx = 8,
    cy = 4,
    cz = 7;
  const R = 4.6,
    r = 1.9;
  // 面团甜甜圈（圆环）
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let z = cz - 8; z <= cz + 8; z++) {
      for (let x = cx - 8; x <= cx + 8; x++) {
        const dx = x - cx;
        const dz = z - cz;
        const dy = y - cy;
        const ring = Math.sqrt(dx * dx + dz * dz) - R;
        if (ring * ring + dy * dy * 1.15 <= r * r) m.set(x, y, z, "N");
      }
    }
  }
  // 粉色糖霜盖在上半圈
  for (let y = cy + 1; y <= cy + 3; y++) {
    for (let z = cz - 8; z <= cz + 8; z++) {
      for (let x = cx - 8; x <= cx + 8; x++) {
        if (!m.has(x, y - 1, z) && !m.has(x, y, z)) continue;
        const dx = x - cx;
        const dz = z - cz;
        const ring = Math.abs(Math.sqrt(dx * dx + dz * dz) - R);
        if (ring <= r * 0.95 && y >= cy + 1) m.set(x, y, z, "S");
      }
    }
  }
  // 糖霜往下滴
  for (const [x, z] of [
    [12, 7],
    [4, 7],
    [8, 11],
    [8, 3],
    [11, 10],
    [5, 4],
  ]) {
    box(m, x, x, cy - 1, cy + 1, z, z, "S");
  }
  // 彩色糖针
  const sprinkles = [
    [11, 6, 9, "Y"],
    [5, 6, 9, "B"],
    [11, 6, 5, "G"],
    [5, 6, 5, "R"],
    [9, 6, 11, "A"],
    [7, 6, 3, "P"],
    [13, 6, 7, "C"],
    [3, 6, 7, "O"],
    [10, 6, 8, "W"],
    [6, 6, 6, "Y"],
  ];
  for (const [x, y, z, c] of sprinkles) dab(m, x, y, z, 1.0, 0.8, 1.0, c);
  peelLayers(m, ["S", "Y", "B", "G", "R", "A", "P", "C", "O", "W"], [
    { min: 0, max: 1, color: "N" },
    { min: 2, max: 3, color: "O" },
    { min: 4, max: 99, color: "Y" },
  ]);
  return m.values();
}

function buildIceCream() {
  const m = makeMap();
  // 甜筒：尖底圆锥
  for (let y = 0; y <= 7; y++) {
    const t = y / 7;
    const rad = 0.8 + t * 2.6;
    for (let z = Math.floor(7 - rad); z <= Math.ceil(7 + rad); z++) {
      for (let x = Math.floor(8 - rad); x <= Math.ceil(8 + rad); x++) {
        const dx = x - 8;
        const dz = z - 7;
        if (dx * dx + dz * dz <= rad * rad) {
          const stripe = (x + z + y) % 3 === 0;
          m.set(x, y, z, stripe ? "O" : "N");
        }
      }
    }
  }
  // 筒口沿
  box(m, 5, 11, 7, 7, 4, 10, "N");
  // 三球堆叠更像甜筒冰淇淋
  ellipsoid(m, 8, 10, 7, 3.4, 2.8, 3.4, "S");
  ellipsoid(m, 6, 12.5, 7, 2.8, 2.4, 2.8, "W");
  ellipsoid(m, 10, 12.5, 7, 2.8, 2.4, 2.8, "C");
  ellipsoid(m, 8, 14.5, 7, 2.4, 2.2, 2.4, "Y");
  // 顶樱桃 + 梗
  dab(m, 8, 17, 7, 1.5, 1.3, 1.5, "R");
  box(m, 8, 8, 18, 19, 7, 7, "G");
  // 巧克力酱
  dab(m, 7, 11, 9, 1.2, 1.0, 1.0, "K");
  dab(m, 9, 12, 5, 1.0, 0.9, 1.0, "K");
  peelLayers(m, ["S", "W", "C", "Y", "R", "G", "K", "O"], [
    { min: 0, max: 1, color: "N" },
    { min: 2, max: 3, color: "O" },
    { min: 4, max: 99, color: "A" },
  ]);
  return m.values();
}

function buildStrawberry() {
  const m = makeMap();
  // 心形尖底莓身
  for (let y = 0; y <= 11; y++) {
    const t = y / 11;
    const rad = 1.2 + Math.sin(t * Math.PI) * 3.6;
    const cy = y;
    for (let z = Math.floor(7 - rad); z <= Math.ceil(7 + rad); z++) {
      for (let x = Math.floor(8 - rad); x <= Math.ceil(8 + rad); x++) {
        const dx = (x - 8) / rad;
        const dz = (z - 7) / (rad * 0.95);
        if (dx * dx + dz * dz <= 1) m.set(x, cy, z, "R");
      }
    }
  }
  // 表面黄籽
  for (const [x, y, z] of [
    [5, 3, 5],
    [7, 5, 4],
    [10, 4, 5],
    [6, 2, 8],
    [9, 6, 8],
    [11, 3, 9],
    [4, 5, 7],
    [8, 1, 6],
    [8, 7, 5],
    [5, 6, 9],
    [10, 7, 6],
    [6, 8, 6],
    [9, 3, 9],
    [7, 4, 9],
  ]) {
    if (m.has(x, y, z)) {
      m.set(x, y, z, "Y");
      if (m.has(x + 1, y, z)) m.set(x + 1, y, z, "Y");
    }
  }
  // 顶部绿萼
  dab(m, 8, 11.5, 7, 2.6, 1.2, 2.6, "G");
  dab(m, 5, 11, 7, 1.6, 1.0, 1.4, "G");
  dab(m, 11, 11, 7, 1.6, 1.0, 1.4, "G");
  dab(m, 8, 11, 5, 1.4, 0.9, 1.2, "C");
  dab(m, 8, 11, 9, 1.4, 0.9, 1.2, "C");
  // 叶柄
  box(m, 7, 9, 12, 14, 6, 8, "N");
  // 高光
  dab(m, 6, 7, 10, 1.3, 1.5, 1.0, "W");
  peelLayers(m, ["Y", "G", "C", "W", "N"], [
    { min: 0, max: 1, color: "R" },
    { min: 2, max: 3, color: "S" },
    { min: 4, max: 99, color: "P" },
  ]);
  return m.values();
}

const RAW = [
  { id: 1, name: "小鸡", voxels: centerVoxels(buildChick()) },
  { id: 2, name: "橘猫", voxels: centerVoxels(buildCat()) },
  { id: 3, name: "鲸鱼", voxels: centerVoxels(buildWhale()) },
  { id: 4, name: "青蛙", voxels: centerVoxels(buildFrog()) },
  { id: 5, name: "小猪", voxels: centerVoxels(buildPig()) },
  { id: 6, name: "小鸭", voxels: centerVoxels(buildDuck()) },
  { id: 7, name: "兔子", voxels: centerVoxels(buildRabbit()) },
  { id: 8, name: "熊猫", voxels: centerVoxels(buildPanda()) },
  { id: 9, name: "企鹅", voxels: centerVoxels(buildPenguin()) },
  { id: 10, name: "大象", voxels: centerVoxels(buildElephant()) },
  { id: 11, name: "老虎", voxels: centerVoxels(buildTiger()) },
  { id: 12, name: "熊", voxels: centerVoxels(buildBear()) },
  { id: 13, name: "仙人掌", voxels: centerVoxels(buildCactus()) },
  { id: 14, name: "向日葵", voxels: centerVoxels(buildSunflower()) },
  { id: 15, name: "蘑菇", voxels: centerVoxels(buildMushroom()) },
  { id: 16, name: "盆栽", voxels: centerVoxels(buildPottedPlant()) },
  { id: 17, name: "西瓜", voxels: centerVoxels(buildWatermelon()) },
  { id: 18, name: "甜甜圈", voxels: centerVoxels(buildDonut()) },
  { id: 19, name: "冰淇淋", voxels: centerVoxels(buildIceCream()) },
  { id: 20, name: "草莓", voxels: centerVoxels(buildStrawberry()) },
];

/** 章节：主题分类，不是难度 */
export const CHAPTERS = [
  {
    id: "animals",
    title: "动物图鉴",
    levelIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  },
  {
    id: "plants",
    title: "植物园",
    levelIds: [13, 14, 15, 16],
  },
  {
    id: "snacks",
    title: "水果零食",
    levelIds: [17, 18, 19, 20],
  },
];

/** 弹药顺序提示：靠前=外壳/诱饵，靠后=内核；实际还会把部分内核插到前排坑人 */
const ORDERS = {
  1: ["K", "R", "S", "G", "O", "Y", "W", "C"],
  2: ["K", "S", "A", "Y", "W", "O", "N", "C"],
  3: ["K", "Y", "S", "A", "P", "W", "B", "C"],
  4: ["K", "S", "B", "Y", "C", "G", "W"],
  5: ["K", "R", "A", "Y", "W", "N", "S", "P", "O"],
  6: ["K", "R", "C", "G", "W", "O", "Y", "B", "N"],
  7: ["K", "A", "P", "S", "W", "N", "C", "O"],
  8: ["K", "S", "Y", "G", "W", "C", "A"],
  9: ["O", "Y", "C", "R", "W", "K", "B", "A"],
  10: ["K", "Y", "A", "R", "S", "P", "W", "N", "C", "B"],
  11: ["K", "R", "S", "Y", "W", "O", "N", "A"],
  12: ["K", "R", "S", "Y", "O", "C", "W", "N", "P", "A"],
  13: ["S", "P", "Y", "R", "N", "G", "C", "A"],
  14: ["Y", "O", "R", "W", "N", "C", "G", "A"],
  15: ["W", "P", "Y", "C", "G", "N", "R", "O", "A"],
  16: ["S", "P", "Y", "A", "R", "O", "N", "G", "C", "W"],
  17: ["K", "Y", "N", "R", "W", "G", "C", "A"],
  18: ["S", "Y", "B", "G", "R", "A", "P", "C", "O", "W", "N"],
  19: ["K", "R", "G", "Y", "S", "W", "C", "O", "N", "A"],
  20: ["Y", "G", "C", "W", "N", "R", "S", "P"],
};

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** 每列弹药大约 3–5 个 */
export const MAX_BOXES_PER_COL = 5;

/** 把一种颜色拆成 n 盒，有大有小 */
function splitInto(color, total, n) {
  if (total <= 0 || n <= 0) return [];
  if (n === 1 || total <= 12) return [{ color, ants: total }];
  const parts = [];
  let left = total;
  for (let i = 0; i < n - 1; i++) {
    const slots = n - i;
    const avg = left / slots;
    const wantBig = i % 2 === 0;
    const lo = Math.max(1, Math.floor(avg * (wantBig ? 1.05 : 0.45)));
    const hi = Math.max(lo, Math.ceil(avg * (wantBig ? 1.55 : 0.9)));
    const maxTake = left - (slots - 1);
    let v = lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
    v = Math.max(1, Math.min(v, maxTake));
    parts.push(v);
    left -= v;
  }
  parts.push(left);
  return shuffle(parts.map((ants) => ({ color, ants })));
}

/** 按体素比例分配盒数，总盒数约 5 列 × 4，每列大约 3–5 */
function budgetBoxes(counts, colors, targetTotal) {
  const budgets = {};
  let assigned = 0;
  for (const c of colors) {
    budgets[c] = 1;
    assigned++;
  }
  let remain = Math.max(0, targetTotal - assigned);
  const totalVox = colors.reduce((s, c) => s + counts[c], 0) || 1;
  const frac = colors.map((c) => ({
    c,
    exact: (counts[c] / totalVox) * remain,
  }));
  for (const f of frac) {
    const add = Math.floor(f.exact);
    budgets[f.c] += add;
    remain -= add;
    f.rem = f.exact - add;
  }
  frac.sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < remain; i++) budgets[frac[i % frac.length].c] += 1;
  return budgets;
}

/** 外壳偏前；约一半内核 + 部分中层插进前排当陷阱，乱点易堵死 */
function weaveAmmo(byColor, order) {
  const colors = order.filter((c) => byColor[c]?.length);
  if (!colors.length) return [];
  const core = colors[colors.length - 1];
  const shell = colors.slice(0, Math.max(1, colors.length - 2));
  const mid = colors.slice(Math.max(0, colors.length - 2), colors.length - 1);

  const shellBoxes = shuffle(shell.flatMap((c) => byColor[c] || []));
  const midBoxes = shuffle(mid.flatMap((c) => byColor[c] || []));
  const coreBoxes = shuffle(byColor[core] || []);

  const trapCore = coreBoxes.slice(0, Math.ceil(coreBoxes.length * 0.55));
  const restCore = coreBoxes.slice(trapCore.length);
  const trapMid = midBoxes.slice(0, Math.ceil(midBoxes.length * 0.35));
  const restMid = midBoxes.slice(trapMid.length);

  // 前排：外壳与陷阱交错，保证每列队首常混着打不到的色
  const traps = shuffle([...trapCore, ...trapMid]);
  const front = [];
  const a = shellBoxes.slice();
  const b = traps.slice();
  while (a.length || b.length) {
    if (a.length) front.push(a.shift());
    if (b.length) front.push(b.shift());
    if (a.length && Math.random() < 0.35) front.push(a.shift());
  }
  return front.concat(restMid, restCore);
}

export function buildAmmo(lv) {
  const counts = countByColor(lv.voxels);
  const order = [...(ORDERS[lv.id] || Object.keys(counts))];
  const seen = new Set();
  const colors = [];
  for (const c of order) {
    if (!counts[c] || seen.has(c)) continue;
    seen.add(c);
    colors.push(c);
  }
  for (const c of Object.keys(counts)) {
    if (seen.has(c)) continue;
    colors.push(c);
  }
  // 目标约 20 盒 → 每列 4 个左右（3–5）
  const target = NEST_SLOTS * 4;
  const budgets = budgetBoxes(counts, colors, target);
  const byColor = {};
  for (const c of colors) {
    byColor[c] = splitInto(c, counts[c], budgets[c]);
  }
  return weaveAmmo(byColor, colors);
}

export const LEVELS = RAW.map((lv) => {
  const boxes = buildAmmo(lv);
  return finalize({ ...lv, boxes });
});
