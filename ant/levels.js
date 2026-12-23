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

/** 小鸡：圆身 + 圆头 + 红冠 + 橙嘴脚，一眼能认 */
function buildChick() {
  const m = makeMap();
  // 圆滚身体（朝 +Z）— 加厚加实
  ellipsoid(m, 7, 6, 6, 5.0, 4.6, 5.2, "Y");
  ellipsoid(m, 7, 5, 5, 4.2, 3.6, 4.0, "Y");
  // 头略靠前上
  ellipsoid(m, 7, 12, 9.5, 3.6, 3.4, 3.5, "Y");
  // 红冠三瓣
  box(m, 5, 9, 16, 17, 9, 11, "R");
  box(m, 6, 8, 18, 18, 9, 11, "R");
  box(m, 7, 7, 19, 19, 9, 10, "R");
  box(m, 5, 5, 16, 17, 8, 9, "R");
  box(m, 9, 9, 16, 17, 8, 9, "R");
  // 橙嘴伸出
  box(m, 5, 9, 10, 12, 13, 15, "O");
  box(m, 6, 8, 10, 11, 16, 16, "O");
  // 眼睛
  box(m, 4, 4, 13, 14, 10, 11, "K");
  box(m, 10, 10, 13, 14, 10, 11, "K");
  // 翅膀外轮廓
  box(m, 1, 2, 4, 8, 4, 8, "O");
  box(m, 12, 13, 4, 8, 4, 8, "O");
  ellipsoid(m, 1, 6, 6, 1.2, 2.2, 2.4, "O");
  ellipsoid(m, 13, 6, 6, 1.2, 2.2, 2.4, "O");
  // 脚
  box(m, 4, 5, 0, 2, 4, 8, "O");
  box(m, 9, 10, 0, 2, 4, 8, "O");
  box(m, 3, 3, 0, 0, 5, 7, "O");
  box(m, 6, 6, 0, 0, 5, 7, "O");
  box(m, 8, 8, 0, 0, 5, 7, "O");
  box(m, 11, 11, 0, 0, 5, 7, "O");
  // 外壳橙 → 中层黄 → 内核白（先装白容易堵死）
  peelLayers(m, ["R", "K"], [
    { min: 0, max: 0, color: "O" },
    { min: 1, max: 1, color: "Y" },
    { min: 2, max: 99, color: "W" },
  ]);
  return m.values();
}

/** 橘猫：卧姿侧脸，尖耳长尾 */
function buildCat() {
  const m = makeMap();
  // 身体横躺（长 z）
  ellipsoid(m, 7, 4, 7, 4.0, 3.6, 6.4, "O");
  ellipsoid(m, 7, 3, 7, 3.4, 2.8, 5.6, "O");
  // 头在前方
  ellipsoid(m, 7, 7, 14, 3.8, 3.6, 3.5, "O");
  // 尖耳朵
  box(m, 3, 5, 11, 13, 13, 15, "O");
  box(m, 9, 11, 11, 13, 13, 15, "O");
  box(m, 3, 4, 14, 15, 13, 14, "O");
  box(m, 10, 11, 14, 15, 13, 14, "O");
  box(m, 4, 5, 12, 13, 13, 14, "S");
  box(m, 9, 10, 12, 13, 13, 14, "S");
  // 翘尾巴在身后
  box(m, 7, 7, 4, 10, 0, 2, "O");
  box(m, 7, 9, 10, 12, 0, 1, "O");
  box(m, 9, 11, 12, 12, 0, 0, "O");
  // 脸
  box(m, 5, 5, 8, 9, 17, 17, "K");
  box(m, 9, 9, 8, 9, 17, 17, "K");
  box(m, 5, 9, 5, 7, 16, 17, "S");
  box(m, 6, 8, 6, 7, 18, 18, "S");
  // 四条腿
  for (const [x, z] of [
    [4, 4],
    [10, 4],
    [4, 10],
    [10, 10],
  ]) {
    box(m, x, x + 1, 0, 2, z, z + 2, "W");
  }
  peelLayers(m, ["K", "S"], [
    { min: 0, max: 0, color: "N" },
    { min: 1, max: 1, color: "O" },
    { min: 2, max: 99, color: "W" },
  ]);
  return m.values();
}

/** 小鱼：侧视，头右尾左，背鳍尾叉 */
function buildFish() {
  const m = makeMap();
  // 梭形身体沿 X
  ellipsoid(m, 9, 6, 6, 7.0, 3.6, 3.4, "B");
  ellipsoid(m, 8, 5, 6, 5.5, 2.8, 2.6, "B");
  // 头更圆一点
  ellipsoid(m, 15, 6, 6, 3.0, 3.0, 2.9, "C");
  // 叉形尾（加厚）
  for (let dy = -5; dy <= 5; dy++) {
    const thick = 5 - Math.abs(dy);
    for (let t = 0; t < thick; t++) {
      for (let dz = -1; dz <= 1; dz++) {
        m.set(2 - t, 6 + dy, 6 + dz, "P");
        m.set(1 - t, 6 + dy, 6 + dz, "P");
      }
    }
  }
  // 背鳍
  box(m, 6, 11, 10, 11, 5, 7, "S");
  box(m, 7, 10, 12, 12, 5, 7, "S");
  box(m, 8, 9, 13, 13, 6, 6, "S");
  // 腹鳍
  box(m, 7, 10, 1, 2, 5, 7, "S");
  // 眼 + 嘴
  box(m, 16, 16, 7, 8, 5, 6, "K");
  box(m, 16, 16, 7, 8, 4, 4, "W");
  box(m, 18, 18, 5, 6, 5, 7, "C");
  peelLayers(m, ["K", "P", "S", "W"], [
    { min: 0, max: 0, color: "C" },
    { min: 1, max: 1, color: "B" },
    { min: 2, max: 99, color: "Y" },
  ]);
  return m.values();
}

/** 青蛙：正面蹲姿，大眼泡短腿 */
function buildFrog() {
  const m = makeMap();
  // 宽扁身子
  ellipsoid(m, 7, 3, 6, 6.2, 2.8, 4.6, "G");
  ellipsoid(m, 7, 2, 5, 5.2, 2.0, 3.8, "G");
  // 头
  ellipsoid(m, 7, 6, 9, 4.6, 2.8, 3.6, "G");
  // 左右眼泡
  ellipsoid(m, 3, 9, 9, 2.2, 2.0, 2.0, "G");
  ellipsoid(m, 11, 9, 9, 2.2, 2.0, 2.0, "G");
  box(m, 2, 3, 9, 11, 10, 11, "R");
  box(m, 11, 12, 9, 11, 10, 11, "R");
  box(m, 2, 3, 9, 10, 9, 9, "K");
  box(m, 11, 12, 9, 10, 9, 9, "K");
  // 嘴缝
  box(m, 4, 10, 4, 5, 12, 12, "K");
  // 前腿
  box(m, 1, 3, 0, 2, 7, 9, "G");
  box(m, 11, 13, 0, 2, 7, 9, "G");
  // 后腿蹲着外撇
  box(m, 0, 2, 0, 2, 2, 5, "G");
  box(m, 12, 14, 0, 2, 2, 5, "G");
  box(m, 0, 1, 0, 0, 1, 3, "Y");
  box(m, 13, 14, 0, 0, 1, 3, "Y");
  peelLayers(m, ["R", "K"], [
    { min: 0, max: 0, color: "Y" },
    { min: 1, max: 1, color: "G" },
    { min: 2, max: 99, color: "W" },
  ]);
  return m.values();
}

/** 小猪：圆滚粉身 + 方鼻子 + 小耳 */
function buildPig() {
  const m = makeMap();
  ellipsoid(m, 7, 5, 6, 5.2, 4.0, 5.4, "S");
  ellipsoid(m, 7, 4, 5, 4.4, 3.2, 4.4, "S");
  ellipsoid(m, 7, 9, 10, 3.8, 3.5, 3.6, "S");
  // 招风耳
  box(m, 2, 4, 12, 14, 8, 11, "S");
  box(m, 10, 12, 12, 14, 8, 11, "S");
  box(m, 2, 3, 12, 13, 8, 9, "R");
  box(m, 11, 12, 12, 13, 8, 9, "R");
  // 突出猪鼻
  box(m, 4, 10, 7, 9, 14, 16, "N");
  box(m, 5, 6, 8, 9, 16, 16, "K");
  box(m, 8, 9, 8, 9, 16, 16, "K");
  // 眼
  box(m, 4, 4, 10, 11, 11, 12, "K");
  box(m, 10, 10, 10, 11, 11, 12, "K");
  // 卷尾巴
  box(m, 7, 7, 5, 8, 0, 1, "S");
  box(m, 7, 9, 8, 8, 0, 0, "S");
  box(m, 9, 9, 6, 8, 0, 0, "S");
  // 四蹄
  for (const [x, z] of [
    [4, 3],
    [10, 3],
    [4, 8],
    [10, 8],
  ]) {
    box(m, x, x + 1, 0, 2, z, z + 2, "N");
  }
  peelLayers(m, ["R", "K"], [
    { min: 0, max: 0, color: "N" },
    { min: 1, max: 1, color: "S" },
    { min: 2, max: 99, color: "W" },
  ]);
  return m.values();
}

/** 小鸭：船身 + 圆头 + 扁嘴 */
function buildDuck() {
  const m = makeMap();
  // 船形身子
  ellipsoid(m, 7, 3, 6, 5.4, 3.2, 6.2, "Y");
  ellipsoid(m, 7, 2, 5, 4.4, 2.4, 5.0, "Y");
  // 头
  ellipsoid(m, 7, 8, 11, 3.4, 3.2, 3.3, "Y");
  // 扁嘴
  box(m, 4, 10, 6, 8, 14, 17, "O");
  box(m, 5, 9, 7, 8, 18, 18, "O");
  // 眼
  box(m, 4, 4, 9, 10, 12, 13, "K");
  box(m, 10, 10, 9, 10, 12, 13, "K");
  // 翅
  box(m, 1, 2, 2, 5, 4, 8, "W");
  box(m, 12, 13, 2, 5, 4, 8, "W");
  // 脚蹼
  box(m, 4, 6, 0, 1, 5, 9, "O");
  box(m, 8, 10, 0, 1, 5, 9, "O");
  peelLayers(m, ["K"], [
    { min: 0, max: 0, color: "O" },
    { min: 1, max: 1, color: "Y" },
    { min: 2, max: 99, color: "W" },
  ]);
  return m.values();
}

/** 兔子：圆身 + 长耳 + 粉鼻 */
function buildRabbit() {
  const m = makeMap();
  ellipsoid(m, 7, 5, 6, 4.6, 4.0, 4.8, "W");
  ellipsoid(m, 7, 4, 5, 3.8, 3.2, 3.8, "W");
  ellipsoid(m, 7, 9, 9, 3.4, 3.2, 3.2, "W");
  // 长耳朵
  box(m, 3, 4, 12, 18, 8, 10, "W");
  box(m, 10, 11, 12, 18, 8, 10, "W");
  box(m, 3, 4, 13, 17, 9, 9, "S");
  box(m, 10, 11, 13, 17, 9, 9, "S");
  // 眼 / 鼻 / 牙
  box(m, 5, 5, 10, 11, 11, 12, "K");
  box(m, 9, 9, 10, 11, 11, 12, "K");
  box(m, 6, 8, 8, 9, 12, 13, "S");
  box(m, 7, 7, 7, 8, 12, 12, "W");
  // 前爪 + 后腿
  box(m, 4, 5, 0, 2, 8, 10, "S");
  box(m, 9, 10, 0, 2, 8, 10, "S");
  box(m, 3, 4, 0, 2, 3, 5, "W");
  box(m, 10, 11, 0, 2, 3, 5, "W");
  // 小尾巴
  ellipsoid(m, 7, 5, 1, 1.6, 1.6, 1.4, "S");
  peelLayers(m, ["K", "S"], [
    { min: 0, max: 0, color: "S" },
    { min: 1, max: 1, color: "W" },
    { min: 2, max: 99, color: "A" },
  ]);
  return m.values();
}

/** 熊猫：白身 + 黑耳黑眼圈黑肢（外壳保持白色，别涂成一团黑） */
function buildPanda() {
  const m = makeMap();
  ellipsoid(m, 7, 5, 6, 5.0, 4.2, 5.0, "W");
  ellipsoid(m, 7, 4, 5, 4.0, 3.2, 4.0, "W");
  ellipsoid(m, 7, 9, 9, 3.6, 3.4, 3.4, "W");
  // 黑耳
  ellipsoid(m, 3, 12, 9, 1.8, 1.6, 1.5, "K");
  ellipsoid(m, 11, 12, 9, 1.8, 1.6, 1.5, "K");
  // 大眼圈
  box(m, 3, 5, 8, 11, 10, 12, "K");
  box(m, 9, 11, 8, 11, 10, 12, "K");
  box(m, 4, 4, 9, 10, 12, 12, "W");
  box(m, 10, 10, 9, 10, 12, 12, "W");
  // 鼻口
  box(m, 6, 8, 7, 8, 12, 13, "K");
  // 四肢黑
  box(m, 2, 4, 0, 3, 3, 5, "K");
  box(m, 10, 12, 0, 3, 3, 5, "K");
  box(m, 2, 4, 0, 3, 8, 10, "K");
  box(m, 10, 12, 0, 3, 8, 10, "K");
  // 黑斑保留；外壳仍是白，内核再剥
  peelLayers(m, ["K"], [
    { min: 0, max: 0, color: "W" },
    { min: 1, max: 1, color: "Y" },
    { min: 2, max: 99, color: "G" },
  ]);
  return m.values();
}

/** 企鹅：立姿黑背白肚 + 橙嘴脚 */
function buildPenguin() {
  const m = makeMap();
  // 立着的椭圆身子
  ellipsoid(m, 7, 7, 5, 3.6, 5.4, 3.4, "K");
  ellipsoid(m, 7, 6, 5, 2.8, 4.4, 2.6, "K");
  // 白肚
  ellipsoid(m, 7, 6, 7, 2.4, 4.0, 1.6, "W");
  // 头
  ellipsoid(m, 7, 13, 5, 2.8, 2.6, 2.6, "K");
  box(m, 5, 9, 12, 13, 6, 7, "W");
  // 橙嘴
  box(m, 6, 8, 12, 13, 8, 10, "O");
  // 眼
  box(m, 5, 5, 14, 14, 6, 7, "W");
  box(m, 9, 9, 14, 14, 6, 7, "W");
  box(m, 5, 5, 14, 14, 7, 7, "K");
  box(m, 9, 9, 14, 14, 7, 7, "K");
  // 翅
  box(m, 2, 3, 4, 9, 4, 6, "K");
  box(m, 11, 12, 4, 9, 4, 6, "K");
  // 脚
  box(m, 4, 6, 0, 1, 5, 8, "O");
  box(m, 8, 10, 0, 1, 5, 8, "O");
  // 保留黑背/白肚/橙嘴脚外形，只往里埋层
  peelLayers(m, ["O", "W", "K"], [
    { min: 1, max: 1, color: "B" },
    { min: 2, max: 99, color: "C" },
  ]);
  return m.values();
}

/** 大象：大身 + 扇耳 + 长鼻 */
function buildElephant() {
  const m = makeMap();
  ellipsoid(m, 7, 6, 6, 5.2, 4.6, 5.4, "N");
  ellipsoid(m, 7, 5, 5, 4.2, 3.6, 4.2, "N");
  ellipsoid(m, 7, 9, 9, 3.8, 3.4, 3.6, "N");
  // 扇形大耳
  ellipsoid(m, 1, 8, 7, 2.2, 3.2, 2.4, "N");
  ellipsoid(m, 13, 8, 7, 2.2, 3.2, 2.4, "N");
  box(m, 0, 1, 6, 10, 6, 8, "S");
  box(m, 13, 14, 6, 10, 6, 8, "S");
  // 长鼻子垂下再向前
  box(m, 6, 8, 2, 8, 12, 13, "N");
  box(m, 6, 8, 1, 3, 13, 15, "N");
  box(m, 6, 8, 1, 2, 16, 16, "S");
  // 眼牙
  box(m, 4, 4, 10, 11, 11, 12, "K");
  box(m, 10, 10, 10, 11, 11, 12, "K");
  box(m, 4, 5, 6, 7, 11, 12, "W");
  box(m, 9, 10, 6, 7, 11, 12, "W");
  // 四腿
  for (const [x, z] of [
    [3, 3],
    [10, 3],
    [3, 8],
    [10, 8],
  ]) {
    box(m, x, x + 1, 0, 3, z, z + 2, "N");
  }
  peelLayers(m, ["K", "W", "S"], [
    { min: 0, max: 0, color: "N" },
    { min: 1, max: 1, color: "A" },
    { min: 2, max: 99, color: "C" },
  ]);
  return m.values();
}

const RAW = [
  { id: 1, name: "小鸡", voxels: centerVoxels(buildChick()) },
  { id: 2, name: "橘猫", voxels: centerVoxels(buildCat()) },
  { id: 3, name: "小鱼", voxels: centerVoxels(buildFish()) },
  { id: 4, name: "青蛙", voxels: centerVoxels(buildFrog()) },
  { id: 5, name: "小猪", voxels: centerVoxels(buildPig()) },
  { id: 6, name: "小鸭", voxels: centerVoxels(buildDuck()) },
  { id: 7, name: "兔子", voxels: centerVoxels(buildRabbit()) },
  { id: 8, name: "熊猫", voxels: centerVoxels(buildPanda()) },
  { id: 9, name: "企鹅", voxels: centerVoxels(buildPenguin()) },
  { id: 10, name: "大象", voxels: centerVoxels(buildElephant()) },
];

/** 弹药顺序提示：靠前=外壳/诱饵，靠后=内核；实际还会把部分内核插到前排坑人 */
const ORDERS = {
  1: ["R", "K", "O", "Y", "W"],
  2: ["S", "K", "N", "O", "W"],
  3: ["P", "S", "K", "W", "C", "B", "Y"],
  4: ["R", "K", "Y", "G", "W"],
  5: ["R", "K", "N", "S", "W"],
  6: ["K", "O", "Y", "W"],
  7: ["K", "S", "W", "A"],
  8: ["K", "W", "Y", "G"],
  9: ["O", "W", "K", "B", "C"],
  10: ["K", "W", "S", "N", "A", "C"],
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
