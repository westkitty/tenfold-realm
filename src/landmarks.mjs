import * as T from 'three';
import { R, D, ground, riverX, rng } from './world.mjs';
import { mat, softGlowTex } from './textures.mjs';
import { NO_MERGE, mergeStatic } from './mergeStatic.mjs';
import { MUSEUM_GEOS } from './museumModels.mjs';
import { buildAmbientVillager } from './creatures.mjs';
import {
  ROCKS,
  CRYSTAL_CLUSTERS,
  WHEAT_SHEAF,
  STELE_GEO,
  ARCH_PORTAL_GEO,
  CHEST_BASE_GEO,
  CHEST_LID_GEO,
  makeCrystalShaftGeo,
  makeVortexMat,
  makeContactShadow,
} from './geometries.mjs';

const BOX = new T.BoxGeometry(1, 1, 1);
const CYL = new T.CylinderGeometry(0.72, 1, 1, 10);
const SPH = new T.IcosahedronGeometry(1, 1);
const CONE = new T.ConeGeometry(1, 1, 10);
const TORUS = new T.TorusGeometry(1, 0.085, 7, 42);
const SHARD = makeCrystalShaftGeo(6, 0.68, 0.08);
const GABLE_GEO = new T.CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI / 6);
const MUSEUM_MAT = new T.MeshLambertMaterial({ vertexColors: true });

const LAMBERT_KINDS = new Set(['wood', 'stone', 'sandstone', 'fabric', 'roof', 'bark', 'foliage', 'brick']);

function add(g, geo, c, opts, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, shadow = true) {
  let finalOpts = opts;
  if (opts && typeof opts === 'object' && LAMBERT_KINDS.has(opts.kind) && !opts.glow && opts.lambert === undefined) {
    finalOpts = { ...opts, lambert: true };
  }
  const m = new T.Mesh(geo, mat(c, finalOpts));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  if (shadow) {
    m.castShadow = true;
    m.receiveShadow = true;
  } else {
    m.receiveShadow = true;
  }
  g.add(m);
  return m;
}

function addMuseumProp(parent, kind, x, y, z, s = 1, ry = 0, shadow = false) {
  const geo = MUSEUM_GEOS[kind];
  if (!geo) return null;
  const m = new T.Mesh(geo, MUSEUM_MAT);
  m.position.set(x, y, z);
  m.scale.setScalar(s);
  m.rotation.y = ry;
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const GLOW_MATS = new Map();
export function addGlowHalo(g, color, x, y, z, size = 2.0, opacity = 0.55, glowSprites = null) {
  const key = `${color}:${opacity}`;
  let mat = GLOW_MATS.get(key);
  if (!mat) {
    mat = new T.SpriteMaterial({
      map: softGlowTex(),
      color,
      transparent: true,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    GLOW_MATS.set(key, mat);
  }
  const sp = new T.Sprite(mat);
  sp.position.set(x, y, z);
  sp.scale.set(size, size, 1);
  g.add(sp);
  if (glowSprites) glowSprites.push(sp);
  return sp;
}

function cutbeam(g, c, opts, a, b, w, shadow = true) {
  const A = new T.Vector3(...a);
  const dir = new T.Vector3(...b).sub(A);
  const len = dir.length();
  const m = add(g, BOX, c, opts, 0, 0, 0, w, len, w, 0, 0, 0, shadow);
  m.position.copy(A.addScaledVector(dir, 0.5));
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  return m;
}

// #12 Vernacular settlement lodges
function buildLodge(g, x, y, z, col, roof, turn = 0, style = 'vale', lightAnchors = null, glowSprites = null, smokeAnchors = null, regionIndex = 0, layer = 0) {
  const a = new T.Group();
  a.position.set(x, y, z);
  a.rotation.y = turn;
  g.add(a);
  a.add(makeContactShadow(4.5, 0.45));

  if (style === 'sands') {
    // Terraced sandstone adobe dwelling with recessed arch, awning & rooftop parapet
    add(a, BOX, 0x9c7f5e, { kind: 'sandstone', repeat: [2, 1] }, 0, 0.3, 0, 7.6, 0.6, 5.8);
    add(a, BOX, col, { kind: 'sandstone', repeat: [2, 2] }, 0, 2.15, 0, 7.0, 3.2, 5.2);
    // Parapet walls
    for (const qz of [-2.45, 2.45]) add(a, BOX, col, { kind: 'sandstone' }, 0, 3.98, qz, 7.2, 0.48, 0.32);
    for (const qx of [-3.35, 3.35]) add(a, BOX, col, { kind: 'sandstone' }, qx, 3.98, 0, 0.32, 0.48, 5.2);
    // Exposed roof rafters (no shadow)
    for (let k = -2; k <= 2; k++) add(a, CYL, 0x664830, { kind: 'wood' }, k * 1.3, 3.6, 0, 0.12, 5.9, 0.12, Math.PI / 2, 0, 0, false);
    // Door + steps + terracotta awning
    add(a, BOX, 0x876a4b, { kind: 'sandstone' }, 0, 0.25, 3.05, 2.1, 0.5, 0.9, 0, 0, 0, false);
    add(a, BOX, 0x36241c, { kind: 'wood' }, 0, 1.3, 2.63, 1.25, 2.2, 0.14, 0, 0, 0, false);
    add(a, BOX, 0x9d4934, { kind: 'fabric', repeat: [2, 1] }, 0, 2.62, 3.35, 3.2, 0.12, 1.5, 0.28);
    for (const qx of [-1.45, 1.45]) add(a, CYL, 0x6b4b32, { kind: 'wood' }, qx, 1.5, 3.9, 0.08, 2.4, 0.08, 0, 0, 0, false);
    // Warm shuttered windows (no shadow)
    for (const qx of [-2.25, 2.25]) {
      add(a, BOX, 0x4b3628, { kind: 'wood' }, qx, 2.25, 2.64, 1.15, 1.1, 0.12, 0, 0, 0, false);
      add(a, BOX, 0xffcb7a, { kind: 'fabric', glow: 0.72 }, qx, 2.25, 2.71, 0.8, 0.78, 0.05, 0, 0, 0, false);
    }
    // Clay amphorae by door (no shadow)
    for (const [ax, az] of [[-1.2, 2.95], [1.25, 2.9]]) add(a, CYL, 0xb86e48, { kind: 'sandstone' }, ax, 0.75, az, 0.32, 0.72, 0.32, 0, 0, 0, false);
    return a;
  }

  // Vale or Coast timber-and-stone house
  const isCoast = style === 'coast';
  if (isCoast) {
    for (const px of [-3.1, 0, 3.1]) for (const pz of [-2.2, 2.2]) add(a, CYL, 0x4c3c31, { kind: 'wood' }, px, 0.35, pz, 0.22, 1.2, 0.22, 0, 0, 0, false);
    add(a, BOX, 0x635042, { kind: 'wood', repeat: [3, 2] }, 0, 0.72, 0, 7.8, 0.26, 6.4);
  } else {
    add(a, BOX, 0x5c5b53, { kind: 'stone', repeat: [2, 1] }, 0, 0.38, 0, 7.45, 0.76, 5.65);
    add(a, BOX, 0x6f6c61, { kind: 'stone' }, 0, 0.22, 3.05, 2.2, 0.44, 0.9, 0, 0, 0, false);
  }

  const baseH = isCoast ? 0.85 : 0.72;
  add(a, BOX, col, { kind: 'fabric', repeat: [2, 1] }, 0, baseH + 1.48, 0, 6.95, 2.96, 5.2);
  // Half-timber framing posts & crossbeam
  for (const qx of [-3.35, -1.2, 1.2, 3.35]) {
    add(a, BOX, 0x493529, { kind: 'wood' }, qx, baseH + 1.5, 2.64, 0.22, 3.0, 0.14, 0, 0, 0, false);
    add(a, BOX, 0x493529, { kind: 'wood' }, qx, baseH + 1.5, -2.64, 0.22, 3.0, 0.14, 0, 0, 0, false);
  }
  add(a, BOX, 0x493529, { kind: 'wood' }, 0, baseH + 2.92, 0, 7.15, 0.22, 5.4, 0, 0, 0, false);

  // Pitched shingle roof with rafters (rafters shadow=false) & gable ends
  for (const q of [-1, 1]) {
    add(a, BOX, roof, { kind: 'roof', repeat: [3, 2] }, 0, baseH + 3.72, q * 1.44, 7.75, 0.22, 3.48, q * 0.44);
    for (let k = -5; k <= 5; k++) {
      add(a, BOX, 0x543c2e, { kind: 'wood' }, k * 0.7, baseH + 3.55, q * 1.44, 0.08, 0.14, 3.56, q * 0.44, 0, 0, false);
    }
  }
  // Ridge beam (no shadow)
  add(a, BOX, 0x4c372a, { kind: 'wood' }, 0, baseH + 4.44, 0, 7.85, 0.18, 0.22, 0, 0, 0, false);
  // Gables
  for (const qx of [-3.42, 3.42]) {
    add(a, GABLE_GEO, col, { kind: 'fabric' }, qx, baseH + 3.38, 0, 1, 0.22, 3.04, 0, 0, Math.PI / 2);
  }

  // Recessed timber door + porch lantern (trim shadow=false)
  add(a, BOX, 0x2f231c, { kind: 'wood' }, 0, baseH + 1.15, 2.63, 1.24, 2.25, 0.14, 0, 0, 0, false);
  add(a, BOX, 0xb88b55, { kind: 'bronze' }, 0.36, baseH + 1.1, 2.71, 0.12, 0.12, 0.08, 0, 0, 0, false);
  add(a, BOX, 0x543e2d, { kind: 'wood' }, 0, baseH + 2.38, 2.98, 1.9, 0.12, 0.9, 0.25, 0, 0, false);

  // Shuttered warm windows (trim/mullions shadow=false)
  for (const qx of [-2.28, 2.28]) {
    add(a, BOX, 0x352922, { kind: 'wood' }, qx, baseH + 1.72, 2.65, 1.25, 1.26, 0.14, 0, 0, 0, false);
    add(a, BOX, 0xffca78, { kind: 'fabric', glow: 0.8 }, qx, baseH + 1.72, 2.73, 0.9, 0.92, 0.05, 0, 0, 0, false);
    add(a, BOX, 0x3b2d23, { kind: 'wood' }, qx, baseH + 1.72, 2.76, 0.08, 1.15, 0.05, 0, 0, 0, false);
    add(a, BOX, 0x3b2d23, { kind: 'wood' }, qx, baseH + 1.72, 2.76, 1.05, 0.08, 0.05, 0, 0, 0, false);
    add(a, BOX, 0x5c4636, { kind: 'wood' }, qx, baseH + 1.04, 2.8, 1.28, 0.12, 0.28, 0, 0, 0, false);
  }

  // Stone chimney + smoke emitter
  add(a, BOX, 0x6f6258, { kind: 'stone', repeat: [1, 2] }, 2.45, baseH + 4.35, -1.35, 0.72, 2.6, 0.68);
  add(a, BOX, 0x4b403a, { kind: 'stone' }, 2.45, baseH + 5.66, -1.35, 0.88, 0.18, 0.84, 0, 0, 0, false);
  if (smokeAnchors) {
    const wy = y + baseH + 5.9;
    const wx = x + Math.cos(-turn) * 2.45 - Math.sin(-turn) * -1.35;
    const wz = z + Math.sin(-turn) * 2.45 + Math.cos(-turn) * -1.35;
    smokeAnchors.push({ x: wx, y: wy, z: wz, i: regionIndex, l: layer });
  }
  if (lightAnchors && (turn > 0 || style === 'vale')) {
    const lx = x + Math.sin(turn) * 3.5;
    const lz = z + Math.cos(turn) * 3.5;
    lightAnchors.push({ x: lx, y: y + baseH + 2.2, z: lz, color: 0xffc675, intensity: 6.5, distance: 16, l: layer, i: regionIndex });
  }
  return a;
}

// #12 Vernacular village ensembles enriched with villagers & OpenLife props
export function buildVillage(g, i, x, z, collision, lightAnchors, glowSprites, smokeAnchors) {
  const style = i === 6 ? 'coast' : i === 8 ? 'sands' : 'vale';
  const c = i === 6 ? 0x9aa095 : i === 8 ? 0xd2a46d : 0xd4be92;
  const roof = i === 6 ? 0x486678 : 0x7e5043;
  for (const [dx, dz, a] of [[-11, 4, 0.12], [11, 7, -0.35], [-14, -6, 1.25], [12, -7, -0.36], [0, -13, Math.PI]]) {
    const y = ground(x + dx, z + dz);
    buildLodge(g, x + dx, y, z + dz, c, roof, a, style, lightAnchors, glowSprites, smokeAnchors, i, 0);
    collision.push([x + dx, z + dz, 3.1]);
  }

  // Avenue lanterns with wrought-iron arms + glow sprites (arms/bulbs shadow=false)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const xx = x + side * 5, zz = z + k * 3.6 - 7;
      const h = ground(xx, zz);
      add(g, CYL, 0x5c473c, { kind: 'wood' }, xx, h + 1.25, zz, 0.12, 2.5, 0.12);
      add(g, BOX, 0x4a4542, { kind: 'steel' }, xx - side * 0.25, h + 2.38, zz, 0.56, 0.08, 0.08, 0, 0, 0, false);
      add(g, SPH, 0xffd088, { kind: 'crystal', glow: 1.2 }, xx - side * 0.45, h + 2.22, zz, 0.18, 0.26, 0.18, 0, 0, 0, false);
      if (k === 1 || k === 3) {
        addGlowHalo(g, 0xffc875, xx - side * 0.45, h + 2.22, zz, 2.2, 0.52, glowSprites);
        lightAnchors.push({ x: xx - side * 0.45, y: h + 2.4, z: zz, color: 0xffcc7c, intensity: 8.5, distance: 17, l: 0, i });
      }
    }
  }

  // Settlement centerpiece props + ambient townsfolk + raided OpenLife props
  const cy = ground(x, z);
  const villagerSpots = [[-4, 3], [3.5, 4.5], [-6, -4], [5.5, -3.5]];
  for (let idx = 0; idx < villagerSpots.length; idx++) {
    const vx = x + villagerSpots[idx][0], vz = z + villagerSpots[idx][1];
    buildAmbientVillager(g, vx, ground(vx, vz), vz, i, idx);
  }

  if (style === 'vale') {
    add(g, CYL, 0x736c61, { kind: 'stone' }, x - 2.2, cy + 0.5, z + 1.5, 1.15, 1.0, 1.15);
    add(g, CYL, 0x3b6e75, { kind: 'crystal' }, x - 2.2, cy + 0.65, z + 1.5, 0.85, 0.2, 0.85, 0, 0, 0, false);
    for (const q of [-0.9, 0.9]) add(g, CYL, 0x5e4432, { kind: 'wood' }, x - 2.2 + q, cy + 1.5, z + 1.5, 0.09, 1.4, 0.09, 0, 0, 0, false);
    add(g, CONE, 0x7c5040, { kind: 'roof' }, x - 2.2, cy + 2.55, z + 1.5, 1.45, 0.9, 1.45);
    add(g, CYL, 0x785235, { kind: 'wood' }, x + 3.2, cy + 0.45, z - 1.4, 0.42, 0.9, 0.42, 0, 0, 0, false);
    add(g, CYL, 0x6b472d, { kind: 'wood' }, x + 2.4, cy + 0.42, z - 1.9, 0.38, 0.84, 0.38, 0, 0, 0, false);

    addMuseumProp(g, 'festival_booth', x + 4.2, ground(x + 4.2, z + 2.5), z + 2.5, 1.35, -0.45, true);
    const bfy = ground(x - 1.2, z - 4.8);
    addMuseumProp(g, 'bonfire', x - 1.2, bfy, z - 4.8, 1.05, 0.2, false);
    addGlowHalo(g, 0xff9d4a, x - 1.2, bfy + 0.95, z - 4.8, 3.2, 0.5, glowSprites);
    lightAnchors.push({ x: x - 1.2, y: bfy + 1.2, z: z - 4.8, color: 0xff8d3a, intensity: 10, distance: 18, l: 0, i });
    addMuseumProp(g, 'horse_trough', x - 7.5, ground(x - 7.5, z + 6.5), z + 6.5, 1.05, 0.3, false);
    addMuseumProp(g, 'park_bench', x + 2.5, ground(x + 2.5, z + 6.5), z + 6.5, 1.05, 0.2, false);
    addMuseumProp(g, 'park_bench', x - 5.5, ground(x - 5.5, z - 1.5), z - 1.5, 1.05, 1.4, false);
    addMuseumProp(g, 'alchemy_station', x + 6.5, ground(x + 6.5, z - 2.2), z - 2.2, 1.05, -0.8, false);
    for (const [fx, fz] of [[-7.2, 3.5], [-7.2, 5.2], [6.8, 4.8], [6.8, 6.5], [-3.2, -9.2], [3.2, -9.2]]) {
      addMuseumProp(g, 'flower_bed', x + fx, ground(x + fx, z + fz), z + fz, 2.6, fx, false);
    }
    for (let k = 0; k < 6; k++) {
      const fz = z - 8 + k * 2.5;
      addMuseumProp(g, 'fence_panel', x - 16.5, ground(x - 16.5, fz), fz, 1.15, Math.PI / 2, false);
    }
  } else if (style === 'coast') {
    add(g, BOX, 0x625144, { kind: 'wood', repeat: [2, 2] }, x, cy + 0.14, z + 0.5, 6.2, 0.28, 4.2);
    for (const bx of [-2.4, 2.4]) add(g, CYL, 0x4d3f35, { kind: 'wood' }, x + bx, cy + 0.55, z + 2.2, 0.22, 0.72, 0.22, 0, 0, 0, false);
    add(g, BOX, 0x7d6045, { kind: 'wood' }, x - 1.5, cy + 0.62, z - 0.5, 0.95, 0.85, 0.95, 0, 0, 0, false);
    add(g, BOX, 0x6b533c, { kind: 'wood' }, x - 0.6, cy + 0.52, z - 0.8, 0.75, 0.68, 0.75, 0, 0, 0, false);

    addMuseumProp(g, 'fishing_sign', x + 3.8, ground(x + 3.8, z + 3.2), z + 3.2, 1.2, -0.4, false);
    const bfy = ground(x + 0.2, z - 4.5);
    addMuseumProp(g, 'bonfire', x + 0.2, bfy, z - 4.5, 1.05, 0, false);
    addGlowHalo(g, 0xff9d4a, x + 0.2, bfy + 0.95, z - 4.5, 3.0, 0.45, glowSprites);
    lightAnchors.push({ x: x + 0.2, y: bfy + 1.2, z: z - 4.5, color: 0xff9442, intensity: 9.5, distance: 18, l: 0, i });
    addMuseumProp(g, 'festival_booth', x - 4.8, ground(x - 4.8, z + 1.5), z + 1.5, 1.3, 0.45, true);
    addMuseumProp(g, 'park_bench', x + 2.6, ground(x + 2.6, z + 6.2), z + 6.2, 1.05, -0.25, false);
    addMuseumProp(g, 'park_bench', x - 3.6, ground(x - 3.6, z + 6.4), z + 6.4, 1.05, 0.25, false);
    addMuseumProp(g, 'telescope', x + 3.2, ground(x + 3.2, z + 6.8), z + 6.8, 1.15, -0.8, false);
  } else {
    add(g, BOX, 0xa84735, { kind: 'fabric', repeat: [2, 1] }, x - 1.5, cy + 2.35, z - 1.2, 3.4, 0.12, 2.4, 0.18);
    for (const [ax, az] of [[-3.0, -2.2], [-3.0, -0.2], [0.0, -2.2], [0.0, -0.2]]) {
      add(g, CYL, 0x6d4a31, { kind: 'wood' }, x + ax, cy + 1.15, z + az, 0.08, 2.3, 0.08, 0, 0, 0, false);
    }
    for (const [jx, jz] of [[2.2, 1.2], [2.8, 0.6], [1.9, 0.3]]) add(g, CYL, 0xc4734b, { kind: 'sandstone' }, x + jx, cy + 0.5, z + jz, 0.36, 0.95, 0.36, 0, 0, 0, false);

    addMuseumProp(g, 'festival_booth', x - 3.2, ground(x - 3.2, z - 1.4), z - 1.4, 1.35, 0.35, true);
    addMuseumProp(g, 'gem_display', x + 4.4, ground(x + 4.4, z + 1.2), z + 1.2, 1.15, -0.5, false);
    const bfy = ground(x + 0.5, z + 4.8);
    addMuseumProp(g, 'bonfire', x + 0.5, bfy, z + 4.8, 1.05, 0.3, false);
    addGlowHalo(g, 0xffaa58, x + 0.5, bfy + 0.95, z + 4.8, 3.0, 0.45, glowSprites);
    lightAnchors.push({ x: x + 0.5, y: bfy + 1.2, z: z + 4.8, color: 0xff9842, intensity: 9.5, distance: 18, l: 0, i });
    addMuseumProp(g, 'park_bench', x - 4.4, ground(x - 4.4, z + 5.8), z + 5.8, 1.05, 0.5, false);
    addMuseumProp(g, 'park_bench', x + 3.8, ground(x + 3.8, z - 4.2), z - 4.2, 1.05, -0.4, false);
    for (const [fx, fz] of [[-7, 2], [-7, 4], [7, 2], [7, 4]]) {
      addMuseumProp(g, 'flower_bed', x + fx, ground(x + fx, z + fz), z + fz, 2.4, fz, false);
    }
  }
}

// #13 10 Unique Hero Landmarks + Dormant/Awakened Visual States
export function buildLandmark(g, i, x, y, z, lightAnchors, glowSprites) {
  const o = new T.Group();
  o.position.set(x, y, z);
  g.add(o);
  o.add(makeContactShadow(7.8, 0.42));

  const accent = R[i].accent;
  const c = [0xbbaa77, 0x665e4f, 0xc3d9da, 0x69897e, 0x5f4a52, 0x5d5681, 0x9caa94, 0xddb074, 0xdfab71, 0x8474a5][i];
  const anim = [];
  const dormantGroup = new T.Group(); dormantGroup.userData.dormant = i; o.add(dormantGroup);
  const awakeGroup = new T.Group(); awakeGroup.userData.persistent = i; o.add(awakeGroup);

  // Carved radial harmonic dais
  add(o, CYL, c, { kind: 'stone', repeat: [3, 1] }, 0, 0.22, 0, 7.2, 0.44, 7.2);
  add(o, CYL, 0x54494f, { kind: 'rune' }, 0, 0.48, 0, 4.9, 0.16, 4.9);
  for (let j = 0; j < 11; j++) {
    const th = (j * Math.PI * 2) / 11;
    add(o, BOX, accent, { kind: 'bronze', glow: 0.16 }, Math.cos(th) * 5.05, 0.55, Math.sin(th) * 5.05, 0.62, 0.12, 0.22, 0, Math.PI / 2 - th, 0, false);
  }

  if (i === 0) {
    // 0: Gilded Vale — The Unwound Monument (Windmill + Mara's Mill House + Bronze Brake Gear)
    buildLodge(o, -10.5, 0, -3.5, 0xd6b580, 0x6c4634, 0.18, 'vale', null, null, null, 0, 0);
    add(o, CYL, c, { kind: 'stone', repeat: [2, 4] }, 0, 5.4, 0, 2.25, 10.6, 2.25);
    add(o, CYL, 0x8e6446, { kind: 'wood' }, 0, 9.6, 0, 2.65, 0.46, 2.65);
    add(o, CONE, 0x7b4c39, { kind: 'roof', repeat: [2, 2] }, 0, 11.4, 0, 2.85, 3.0, 2.85);
    add(o, SPH, 0xd4a45a, { kind: 'bronze' }, 0, 13.0, 0, 0.28, 0.35, 0.28, 0, 0, 0, false);
    const arm = new T.Group();
    arm.position.set(0, 7.4, 1.9);
    o.add(arm);
    add(arm, CYL, 0xd4b985, { kind: 'bronze' }, 0, 0, 0, 0.52, 0.45, 0.52, Math.PI / 2, 0, 0, false);
    add(arm, TORUS, 0xd4a862, { kind: 'bronze', glow: 0.15 }, 0, 0, 0, 1.38, 1.38, 1.38, 0, 0, 0, false);
    for (let j = 0; j < 4; j++) {
      const s = new T.Group(); s.rotation.z = (j * Math.PI) / 2; arm.add(s);
      add(s, BOX, 0x694833, { kind: 'wood' }, 0, 2.1, 0, 0.22, 4.4, 0.18, 0, 0, 0, false);
      add(s, BOX, 0xcab38b, { kind: 'fabric', repeat: [1, 2] }, 0.38, 3.0, 0.05, 0.85, 2.55, 0.07, 0, 0, 0, false);
      for (let r = 0; r < 4; r++) add(s, BOX, 0x694833, { kind: 'wood' }, 0.38, 1.9 + r * 0.72, 0.07, 0.9, 0.06, 0.1, 0, 0, 0, false);
    }
    anim.push({ m: arm, k: 'sail' });
    for (let j = 0; j < 4; j++) {
      const th = j * 1.57 + 0.78;
      add(awakeGroup, CYL, accent, { kind: 'bronze', glow: 0.8 }, Math.cos(th) * 2.4, 2.6, Math.sin(th) * 2.4, 0.16, 4.4, 0.16, 0, 0, 0, false);
    }
    addGlowHalo(awakeGroup, accent, 0, 7.4, 2.1, 4.2, 0.45, glowSprites);
  } else if (i === 1) {
    // 1: Elderwood — Sanctuary of the Upturned Root
    add(o, CYL, 0x4c3d2e, { kind: 'bark', repeat: [2, 4] }, 0, 9.8, 1, 3.1, 20.0, 3.1);
    for (let j = 0; j < 8; j++) {
      const th = j * 0.785;
      add(o, CYL, 0x5c4a38, { kind: 'bark' }, Math.cos(th) * 3.1, 3.1, 1 + Math.sin(th) * 3.1, 1.12, 8.6, 1.15, 0, th, 0.42);
      add(o, SPH, 0x345b44, { kind: 'foliage', repeat: [2, 2] }, Math.cos(th) * 5.8, 17 + (j % 3) * 1.9, Math.sin(th) * 5.8, 5.2, 3.9, 5.0, 0, th, 0);
    }
    add(o, SPH, 0x375640, { kind: 'foliage' }, 0, 22.8, 1, 8.8, 4.1, 8.8);
    add(o, TORUS, accent, { kind: 'bronze', glow: 0.25 }, 0, 3.15, 3.4, 2.65, 2.65, 2.65, 0, 0, 0, false);
    for (let j = 0; j < 4; j++) cutbeam(o, 0x685a44, { kind: 'bark' }, [-4 + j * 2.7, 1, 2], [j - 1.5, 9, -0.5], 0.68);
    for (let j = 0; j < 6; j++) {
      const th = (j * Math.PI) / 3;
      add(awakeGroup, SPH, 0xa8ff9c, { kind: 'crystal', glow: 1.1 }, Math.cos(th) * 3.1, 2.4 + (j % 2), Math.sin(th) * 3.1, 0.24, 0.28, 0.24, 0, 0, 0, false);
    }
    addGlowHalo(awakeGroup, 0x95d99b, 0, 3.2, 3.4, 4.6, 0.5, glowSprites);
  } else if (i === 2) {
    // 2: Frostcrown Peaks — High Meridian Observatory
    add(o, CYL, 0xa7bec7, { kind: 'stone', repeat: [3, 2] }, 0, 3.4, 0, 5.4, 6.2, 5.4);
    for (let j = 0; j < 8; j++) {
      const th = j * 0.785;
      add(o, CYL, 0x8ea6b2, { kind: 'stone' }, Math.cos(th) * 5.25, 3.4, Math.sin(th) * 5.25, 0.56, 6.3, 0.56, 0, 0, 0, false);
    }
    const dome = new T.SphereGeometry(5.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    add(o, dome, 0x5c848a, { kind: 'bronze' }, 0, 6.3, 0, 1, 1, 1);
    const scope = new T.Group();
    scope.position.set(0, 7.6, 0);
    o.add(scope);
    add(scope, CYL, 0xd8ad62, { kind: 'bronze', glow: 0.2 }, 0, 1.4, 2.2, 0.52, 5.4, 0.52, 1.05, 0, 0, false);
    add(scope, SPH, 0xa8f8ed, { kind: 'crystal', glow: 0.85 }, 0, 2.8, 4.5, 0.45, 0.45, 0.2, 0, 0, 0, false);
    anim.push({ m: scope, k: 'spin' });
    add(dormantGroup, CRYSTAL_CLUSTERS[1], 0xa4dfe7, { kind: 'ice', glow: 0.25 }, 0, 6.2, 3.8, 3.2, 2.6, 3.0, 0, 0, 0, false);
    addGlowHalo(awakeGroup, 0xa8f8ed, 0, 9.6, 0, 5.0, 0.45, glowSprites);
  } else if (i === 3) {
    // 3: Whispering Mire — The Drowned Stair & Sluice Aqueduct
    for (const qx of [-4.2, 4.2]) {
      add(o, BOX, 0x5d7a70, { kind: 'stone', repeat: [2, 3] }, qx, 3.4, 0, 2.2, 6.8, 4.4);
      add(o, BOX, 0x4b635a, { kind: 'stone' }, qx, 7.1, 0, 2.5, 0.6, 4.8);
    }
    add(o, BOX, 0x628075, { kind: 'stone', repeat: [3, 1] }, 0, 6.2, 0, 10.8, 1.8, 3.6);
    add(o, CYL, 0x4f7d76, { kind: 'roof' }, 0, 7.9, 0, 5.2, 1.8, 2.8);
    const wheel = new T.Group();
    wheel.position.set(0, 3.3, 1.6);
    o.add(wheel);
    add(wheel, TORUS, 0x7b5c42, { kind: 'wood' }, 0, 0, 0, 2.45, 2.45, 2.45, 0, 0, 0, false);
    for (let j = 0; j < 8; j++) {
      const th = (j * Math.PI) / 4;
      add(wheel, BOX, 0x634832, { kind: 'wood' }, Math.cos(th) * 1.2, Math.sin(th) * 1.2, 0, 2.4, 0.18, 0.35, 0, 0, th, false);
    }
    add(wheel, TORUS, accent, { kind: 'bronze', glow: 0.3 }, 0, 0, 0.35, 1.25, 1.25, 1.25, 0, 0, 0, false);
    anim.push({ m: wheel, k: 'sail' });
    add(awakeGroup, CRYSTAL_CLUSTERS[0], 0x9ef7ea, { kind: 'ice', glow: 0.65 }, 0, 0.4, 1.8, 2.8, 2.2, 2.2, 0, 0, 0, false);
    addGlowHalo(awakeGroup, 0x7ff6a8, 0, 3.4, 2.0, 4.2, 0.45, glowSprites);
  } else if (i === 4) {
    // 4: Ashen Expanse — The Ember Foundry
    for (const qx of [-4.4, 4.4]) {
      add(o, BOX, c, { kind: 'stone', repeat: [2, 3] }, qx, 4.0, 0, 3.3, 8.0, 5.7);
      add(o, CYL, 0x45353c, { kind: 'steel' }, qx, 9.6, -1, 1.28, 4.2, 1.28);
      add(o, CYL, 0x836252, { kind: 'bronze' }, qx, 11.9, -1, 1.48, 0.46, 1.48, 0, 0, 0, false);
    }
    add(o, BOX, 0x86645e, { kind: 'steel', repeat: [2, 1] }, 0, 6.65, 0, 7.8, 2.4, 5.1);
    add(o, TORUS, accent, { kind: 'bronze', glow: 0.45 }, 0, 3.25, 2.65, 2.35, 2.35, 2.35, 0, 0, 0, false);
    for (let j = 0; j < 7; j++) {
      const q = add(o, BOX, accent, { kind: 'crystal', glow: 1.0 }, -3 + j, 1.19, 2.81, 0.38, 0.77, 0.12, 0, 0, 0, false);
      anim.push({ m: q, k: 'pulse' });
    }
    add(awakeGroup, SPH, 0xff9d4a, { kind: 'crystal', glow: 1.8 }, 0, 3.1, 0.8, 1.1, 1.4, 1.1, 0, 0, 0, false);
    addGlowHalo(awakeGroup, 0xff7140, 0, 3.3, 1.5, 5.4, 0.6, glowSprites);
  } else if (i === 5) {
    // 5: Crystal Deep — The Cathedral Prism (no shadows on subterranean layer 1)
    for (let j = 0; j < 14; j++) {
      const th = j * 2.4, rd = 2.2 + (j % 4) * 1.45;
      add(o, SHARD, j % 2 ? accent : 0x665ad6, { kind: 'crystal', glow: 0.38 }, Math.cos(th) * rd, 0.5 + (j % 3), Math.sin(th) * rd, 0.85 + (j % 3) * 0.25, 3.2 + (j % 5) * 1.1, 0.85, 0.14 * Math.sin(j), th, 0.16, false);
    }
    add(o, TORUS, accent, { kind: 'bronze', glow: 0.35 }, 0, 4.3, 4.5, 2.95, 2.95, 2.95, 0, 0, 0, false);
    const prism = add(o, SHARD, accent, { kind: 'crystal', glow: 0.95 }, 0, 8.8, 0, 2.4, 6.2, 2.4, 0, 0, 0, false);
    anim.push({ m: prism, k: 'spin' });
    for (let j = 0; j < 2; j++) {
      const r = add(o, TORUS, 0x99f0eb, { kind: 'bronze', glow: 0.5 }, 0, 11.4, 0, 3.2 + j * 0.9, 3.2 + j * 0.9, 3.2 + j * 0.9, 0.5 + j * 0.7, 0, 0, false);
      anim.push({ m: r, k: 'spin' });
    }
    addGlowHalo(awakeGroup, 0xb8a8ff, 0, 11.4, 0, 6.5, 0.55, glowSprites);
  } else if (i === 6) {
    // 6: Stormbreak Coast — Breakwater Lighthouse
    add(o, CYL, c, { kind: 'stone', repeat: [3, 6] }, 0, 7.8, 0, 2.55, 15.6, 2.55);
    add(o, CYL, 0x3e514c, { kind: 'steel' }, 0, 13.1, 0, 3.3, 0.56, 3.3);
    add(o, TORUS, 0x2f3b3c, { kind: 'steel' }, 0, 13.7, 0, 3.2, 3.2, 3.2, Math.PI / 2, 0, 0, false);
    add(o, CYL, c, { kind: 'stone' }, 0, 15.65, 0, 3.1, 0.45, 3.1);
    for (let j = 0; j < 8; j++) {
      const ang = j * 0.785;
      add(o, CYL, 0xd4bd9c, { kind: 'bronze' }, Math.cos(ang) * 2.34, 14.35, Math.sin(ang) * 2.34, 0.18, 2.8, 0.18, 0, 0, 0, false);
    }
    add(o, CONE, 0x654f53, { kind: 'bronze' }, 0, 17.0, 0, 3.18, 2.75, 3.18, 0, 0, 0, false);
    add(o, SPH, 0xffebbe, { kind: 'crystal', glow: 1.5 }, 0, 14.32, 0, 0.95, 1.15, 0.95, 0, 0, 0, false);
    addGlowHalo(o, 0xffe4a8, 0, 14.32, 0, 4.8, 0.55, glowSprites);
    const beamGroup = new T.Group();
    beamGroup.position.set(0, 14.35, 0);
    o.add(beamGroup);
    for (const [rad, op, bcol] of [[3.2, 0.24, accent], [5.8, 0.1, 0xffe0a3]]) {
      const ray = new T.Mesh(
        new T.ConeGeometry(rad, 58, 24, 1, true),
        new T.MeshBasicMaterial({ color: bcol, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })
      );
      ray.rotation.x = Math.PI / 2;
      ray.position.z = -28;
      beamGroup.add(ray);
    }
    anim.push({ m: beamGroup, k: 'ray' });
  } else if (i === 7) {
    // 7: Amberwood — Temple of the Unfallen Leaf
    for (let j = 0; j < 4; j++) add(o, BOX, 0x8e674d, { kind: 'stone', repeat: [2, 1] }, 0, 0.54 + j * 0.42, 0, 12 - j * 0.95, 0.58, 11 - j * 1.1);
    for (const qx of [-4, -2, 2, 4]) for (const qz of [-2, 2]) {
      add(o, CYL, 0x6e432c, { kind: 'wood' }, qx, 3.9, qz, 0.44, 5.6, 0.44);
      add(o, BOX, 0x996e52, { kind: 'wood' }, qx, 6.8, qz, 1.1, 0.36, 1.1, 0, 0, 0, false);
    }
    add(o, BOX, 0x7b4c32, { kind: 'wood', repeat: [3, 2] }, 0, 7.1, 0, 10.4, 0.55, 6.5);
    add(o, CONE, 0x9c5534, { kind: 'roof', repeat: [2, 2] }, 0, 8.85, 0, 6.5, 3.0, 4.2, 0, 0.785, 0);
    add(o, CYL, 0x5a3b29, { kind: 'bark' }, 0, 10.4, 0, 0.75, 4.2, 0.75);
    add(o, SPH, 0xe89448, { kind: 'foliage', glow: 0.25 }, 0, 12.6, 0, 3.4, 2.2, 3.4);
    add(o, TORUS, accent, { kind: 'bronze', glow: 0.3 }, 0, 4.6, 2.75, 1.62, 1.62, 1.62, 0, 0, 0, false);
    for (let j = 0; j < 8; j++) {
      const th = j * 0.785;
      const m = add(o, SPH, accent, { kind: 'crystal', glow: 0.75 }, Math.cos(th) * 6.8, 0.78, Math.sin(th) * 6.8, 0.34, 0.44, 0.34, 0, 0, 0, false);
      anim.push({ m, k: 'spin' });
    }
    addGlowHalo(awakeGroup, 0xffa453, 0, 12.6, 0, 5.8, 0.45, glowSprites);
  } else if (i === 8) {
    // 8: Sunken Sands — The Mouth of the Buried City
    for (const qx of [-4.9, 4.9]) {
      for (let q = 0; q < 7; q++) add(o, BOX, c, { kind: 'sandstone', repeat: [2, 1] }, qx, 1 + q * 1.02, 0, 2.5 - q * 0.1, 0.96, 4.5 - q * 0.09);
      add(o, BOX, 0x9f674f, { kind: 'bronze' }, qx, 8.15, 0, 2.4, 0.5, 2.2, 0, 0, 0, false);
    }
    for (let j = 0; j <= 12; j++) {
      const th = (j * Math.PI) / 12;
      add(o, BOX, c, { kind: 'sandstone' }, Math.cos(th) * 4.94, 7.2 + Math.sin(th) * 4.85, 0, 1.72, 1.42, 3.09, 0, 0, th - Math.PI / 2);
    }
    add(o, BOX, 0xc59965, { kind: 'rune', repeat: [3, 2] }, 0, 2.62, -1.3, 8.4, 5.25, 0.45);
    add(o, TORUS, 0xf7dd9c, { kind: 'bronze', glow: 0.35 }, 0, 4.4, 2.0, 1.75, 1.75, 1.75, 0, 0, 0, false);
    add(awakeGroup, BOX, 0x7bd9cd, { kind: 'crystal', glow: 0.9 }, 0, 0.56, 2.2, 4.2, 0.14, 5.2, 0, 0, 0, false);
    addGlowHalo(awakeGroup, 0xf7d48e, 0, 4.4, 2.2, 4.6, 0.45, glowSprites);
  } else if (i === 9) {
    // 9: Astral Reach — The Tenth Horizon (no shadows on sky layer 2)
    for (let j = 0; j < 8; j++) {
      const th = j * 0.785;
      const px = Math.cos(th) * 5.3, pz = Math.sin(th) * 5.3;
      add(o, CYL, 0x8f7eb5, { kind: 'obsidian' }, px, 3.55, pz, 0.55, 6.3, 0.55, 0, 0, 0, false);
      add(o, BOX, accent, { kind: 'bronze', glow: 0.3 }, px, 6.7, pz, 0.84, 0.32, 0.84, 0, 0, 0, false);
    }
    add(o, TORUS, 0xe8c78a, { kind: 'bronze', glow: 0.35 }, 0, 7.05, 0, 5.4, 5.4, 5.4, Math.PI / 2, 0, 0, false);
    const orb = add(o, SPH, 0xf6c9f0, { kind: 'crystal', glow: 1.1 }, 0, 9.4, 0, 1.25, 1.25, 1.25, 0, 0, 0, false);
    anim.push({ m: orb, k: 'spin' });
    addGlowHalo(o, 0xf1bbe7, 0, 9.4, 0, 5.2, 0.45, glowSprites);
    for (let j = 0; j < 3; j++) {
      const m = add(o, TORUS, j === 1 ? 0xffe0a8 : accent, { kind: 'bronze', glow: 0.45 }, 0, 9.4, 0, 3.2 + j * 1.05, 3.2 + j * 1.05, 3.2 + j * 1.05, 0.5 + j * 0.62, 0, 0.6 * j, false);
      anim.push({ m, k: 'spin' });
    }
    for (let j = 0; j < 6; j++) {
      const th = j * 1.047;
      const m = add(o, ROCKS[j % ROCKS.length], 0x736396, { kind: 'obsidian', vertexColors: true }, Math.cos(th) * 15, 5 + (j % 2) * 3, Math.sin(th) * 15, 2.8, 3.6, 2.2, 0, th, 0, false);
      anim.push({ m, k: 'spin' });
    }
  }

  for (const item of anim) {
    item.m.userData[NO_MERGE] = true;
    if (item.m.isGroup) mergeStatic(item.m);
  }
  lightAnchors.push({ x, y: y + (i === 6 ? 14 : 4.2), z: z + 2, color: R[i].light, intensity: 10, distance: 26, l: i === 5 ? 1 : i === 9 ? 2 : 0, i });
  return anim;
}

export function buildLandmarkDetail(g, i, x, z, l) {
  const accent = R[i].accent;
  const rand = rng(5471 + i);

  if (i === 0) {
    for (const [a, b] of [[-21, 8], [-21, 11], [-21, 14], [19, -14], [19, -18], [19, -22]]) {
      const X = x + a, Z = z + b, Y = ground(X, Z);
      add(g, CYL, 0x6d5238, { kind: 'wood' }, X, Y + 0.55, Z, 0.12, 1.1, 0.12, 0, 0, 0, false);
      cutbeam(g, 0x8c7250, { kind: 'wood' }, [X, Y + 0.76, Z], [X, ground(X, Z + 3) + 0.76, Z + 3], 0.12, false);
    }
    const p = new T.Group();
    p.name = 'vale-orchard';
    p.userData.persistent = 7;
    g.add(p);
    for (let j = 0; j < 8; j++) {
      const X = x - 12 + j * 2.9, Z = z + 12 + Math.sin(j) * 1.1, Y = ground(X, Z);
      add(p, CYL, 0x5f4533, { kind: 'bark' }, X, Y + 0.85, Z, 0.22, 1.7, 0.22);
      add(p, SPH, 0xd89648, { kind: 'foliage', glow: 0.2 }, X, Y + 2.15, Z, 1.15, 1.0, 1.15, 0, 0, 0, false);
      add(p, SPH, 0xffd078, { kind: 'crystal', glow: 0.7 }, X + 0.45, Y + 2.0, Z + 0.35, 0.18, 0.18, 0.18, 0, 0, 0, false);
    }
  } else if (i === 2) {
    for (let j = 0; j < 8; j++) {
      add(g, CRYSTAL_CLUSTERS[j % CRYSTAL_CLUSTERS.length], j % 2 ? 0xc4e9e6 : 0x8093bc, { kind: 'ice', glow: 0.2, vertexColors: true }, x + 23 + j * 0.74, ground(x + 23, z - 26) + 0.2 + j * 0.15, z - 26 + Math.sin(j) * 2, 1.1, 3.6 + j * 0.43, 1.1, 0, j * 0.23, -0.16, false);
    }
    addMuseumProp(g, 'telescope', x - 9, ground(x - 9, z + 8), z + 8, 1.2, 0.65, false);
  } else if (i === 3) {
    const ruin = new T.Group();
    ruin.name = 'exposed-mire-stair';
    ruin.userData.persistent = 3;
    g.add(ruin);
    const X = x + 23, Z = z + 3, Y0 = ground(X, Z);
    for (let j = 0; j < 7; j++) add(ruin, BOX, 0x6f8c7a, { kind: 'stone' }, X, Y0 + j * 0.045, Z - j * 1.15, 2.6, 0.25 + j * 0.09, 1.24, 0, 0, 0, false);
    for (const q of [-1, 1]) add(ruin, CYL, 0x5a7763, { kind: 'rune' }, X + q * 1.7, Y0 + 1.4, Z - 7, 0.44, 2.8, 0.44, 0, 0, 0, false);
    add(ruin, TORUS, accent, { kind: 'bronze', glow: 0.45 }, X, Y0 + 2.2, Z - 7, 1.32, 1.32, 1.32, 0, 0, 0, false);
  } else if (i === 4) {
    for (let j = 0; j < 7; j++) {
      const X = x - 18 + j * 5.4, Z = z - 20 + Math.cos(j) * 2, Y = ground(X, Z);
      add(g, CYL, 0x52434d, { kind: 'steel' }, X, Y + 2.1, Z, 0.57, 4.2, 0.57);
      cutbeam(g, 0x8c5f4d, { kind: 'bronze' }, [X, Y + 3.7, Z], [X, Y + 3.7, Z + 6.2], 0.34, false);
    }
  } else if (i === 5) {
    for (let j = 0; j < 7; j++) {
      const a = (j * Math.PI * 2) / 7;
      const X = x + Math.cos(a) * 21, Z = z + Math.sin(a) * 21;
      cutbeam(g, 0x655586, { kind: 'obsidian' }, [X, ground(X, Z, l), Z], [X * 0.75 + Math.cos(a) * 9, 13, Z * 0.75 + Math.sin(a) * 9], 0.62, false);
    }
    for (const sx of [-5.5, 5.5]) {
      const mx = x + sx, mz = z + 11, my = ground(mx, mz, 1);
      add(g, CYL, 0x29233d, { kind: 'obsidian' }, mx, my + 0.5, mz, 0.55, 1.0, 0.55, 0, 0, 0, false);
      add(g, SHARD, accent, { kind: 'crystal', glow: 0.9 }, mx, my + 1.45, mz, 0.36, 1.1, 0.36, 0, sx * 0.1, 0, false);
    }
  } else if (i === 6) {
    const X = x - 19, Z = z + 19, Y = ground(X, Z);
    const hull = new T.Group();
    hull.rotation.set(0, 0.7, 0.16);
    hull.position.set(X, Y, Z);
    g.add(hull);
    for (let j = 0; j < 9; j++) {
      const w = 2.6 * Math.sin((Math.PI * (j + 1)) / 10);
      add(hull, BOX, 0x5a463b, { kind: 'wood' }, 0, 0.29, j - 4, w, 0.36, 1.1);
      for (const q of [-1, 1]) add(hull, BOX, 0x8a6647, { kind: 'wood' }, q * w * 0.43, 0.67, j - 4, 0.14, 0.84, 0.99, 0, 0, q * 0.34, false);
    }
    cutbeam(hull, 0x6d4631, { kind: 'wood' }, [0, 0.2, 0], [1.58, 4.4, -0.54], 0.17, false);
    cutbeam(hull, 0xa48c71, { kind: 'wood' }, [1.64, 3.95, -0.54], [-0.51, 3.03, -0.43], 0.08, false);
    add(hull, BOX, 0xdfd1b4, { kind: 'fabric' }, 0.6, 3.2, -0.5, 1.6, 1.4, 0.08, 0, 0.3, 0.2, false);
  } else if (i === 7) {
    for (let j = 0; j < 17; j++) {
      const a = j * 0.37, q = 12 + Math.sin(j) * 2, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, Y = ground(X, Z);
      add(g, ROCKS[j % ROCKS.length], 0xca9269, { kind: 'stone', vertexColors: true }, X, Y + 0.35, Z, 0.55, 0.72, 0.5, 0, a, rand() * 0.28, false);
    }
  } else if (i === 8) {
    for (let j = 0; j < 9; j++) {
      const X = x - 11 + j * 2.5, Z = z - 11 - j * 0.82;
      add(g, CYL, 0xb88563, { kind: 'sandstone' }, X, ground(X, Z) + 0.88, Z, 0.38, 1.8, 0.38, 0, 0, 0, false);
    }
  } else if (i === 9) {
    for (const [X, Z] of [[-43, 0], [48, 0], [0, 54], [0, -50], [46, -44]]) {
      add(g, TORUS, 0xbfa6e7, { kind: 'bronze', glow: 0.4 }, X, 6 + rand() * 3, Z, 3.7 + rand(), 3.7 + rand(), 3.7 + rand(), 0.3 + rand(), 0, 0, false);
    }
  }
}

// #14 Six bespoke architectural interiors (walking space |X|<16.7, |Z|<21 unobstructed)
export function buildInterior(g, dungeonIndex, lightAnchors, glowSprites) {
  const i = D[dungeonIndex][0];
  const accent = R[i].accent;
  const addI = (parent, geo, c, opts, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
    add(parent, geo, c, opts, x, y, z, sx, sy, sz, rx, ry, rz, false);

  if (dungeonIndex === 0) {
    // 0: Under the Mill — Brick vaults & colossal suspended stone counterweight
    addI(g, BOX, 0x624d46, { kind: 'brick', repeat: [8, 10] }, 0, -0.25, 0, 38, 0.5, 46);
    for (const [x, z, w, d] of [[-18, 0, 1, 45], [18, 0, 1, 45], [0, -22.5, 36, 1], [0, 22.5, 36, 1]]) {
      addI(g, BOX, 0x6e4a3d, { kind: 'brick', repeat: [6, 2] }, x, 3.4, z, w, 6.8, d);
    }
    addI(g, BOX, 0x453530, { kind: 'brick', repeat: [6, 8] }, 0, 7.0, 0, 38, 0.8, 46);
    for (let z = -18; z <= 18; z += 6) {
      for (const sx of [-15.2, 15.2]) {
        addI(g, CYL, 0x5c4136, { kind: 'brick' }, sx, 3.2, z, 0.55, 6.4, 0.55);
        addI(g, SPH, 0xffca78, { kind: 'crystal', glow: 1.1 }, sx + (sx > 0 ? -0.6 : 0.6), 2.5, z, 0.24, 0.32, 0.24);
        addGlowHalo(g, 0xffc670, sx + (sx > 0 ? -0.6 : 0.6), 2.5, z, 2.2, 0.45, glowSprites);
      }
      addI(g, BOX, 0x593d33, { kind: 'brick' }, 0, 6.3, z, 32, 0.6, 0.7);
    }
    addI(g, CONE, 0x7b6a58, { kind: 'stone', repeat: [2, 2] }, 0, 4.9, 1.5, 4.2, 2.8, 4.2, Math.PI);
    addI(g, TORUS, 0xd4a45c, { kind: 'bronze', glow: 0.35 }, 0, 5.2, 1.5, 3.2, 3.2, 3.2, Math.PI / 2);
  } else if (dungeonIndex === 1) {
    // 1: Heartwood Vault — Living root ribs & bronze vault inlay
    addI(g, BOX, 0x3b4438, { kind: 'stone', repeat: [8, 10] }, 0, -0.25, 0, 38, 0.5, 46);
    for (const [x, z, w, d] of [[-18, 0, 1, 45], [18, 0, 1, 45], [0, -22.5, 36, 1], [0, 22.5, 36, 1]]) {
      addI(g, BOX, 0x383128, { kind: 'bark', repeat: [5, 2] }, x, 3.4, z, w, 6.8, d);
    }
    addI(g, BOX, 0x2b3328, { kind: 'bark', repeat: [6, 8] }, 0, 7.0, 0, 38, 0.8, 46);
    for (let z = -18; z <= 18; z += 6) {
      for (const sx of [-14.8, 14.8]) {
        cutbeam(g, 0x4b3b2c, { kind: 'bark' }, [sx, 0, z], [sx * 0.45, 6.5, z], 0.75, false);
        addI(g, SPH, 0x95d99b, { kind: 'crystal', glow: 1.0 }, sx + (sx > 0 ? -0.7 : 0.7), 2.2, z, 0.25, 0.34, 0.25);
        addGlowHalo(g, 0x95d99b, sx + (sx > 0 ? -0.7 : 0.7), 2.2, z, 2.2, 0.45, glowSprites);
      }
    }
    addI(g, CYL, 0xb88c4e, { kind: 'bronze', glow: 0.2 }, 0, 2.8, -21.2, 3.8, 0.45, 3.8, Math.PI / 2);
    addI(g, TORUS, 0x95d99b, { kind: 'bronze', glow: 0.45 }, 0, 2.8, -20.8, 2.8, 2.8, 2.8);
  } else if (dungeonIndex === 2) {
    // 2: Glacial Passage — Translucent faceted ice cavern & hanging crystal icicles
    addI(g, BOX, 0x6f8fa1, { kind: 'ice', repeat: [6, 8] }, 0, -0.25, 0, 38, 0.5, 46);
    for (const [x, z, w, d] of [[-18, 0, 1, 45], [18, 0, 1, 45], [0, -22.5, 36, 1], [0, 22.5, 36, 1]]) {
      addI(g, BOX, 0x7aa4b8, { kind: 'ice', repeat: [5, 2] }, x, 3.4, z, w, 6.8, d);
    }
    addI(g, BOX, 0x5c8094, { kind: 'ice', repeat: [6, 8] }, 0, 7.0, 0, 38, 0.8, 46);
    for (let z = -18; z <= 18; z += 6) {
      for (const sx of [-15, 15]) {
        addI(g, SHARD, 0xa8f8ed, { kind: 'ice', glow: 0.42 }, sx, 0, z, 1.35, 5.8, 1.35);
        addI(g, SHARD, 0xc9f8f4, { kind: 'ice', glow: 0.35 }, sx * 0.65, 6.6, z, 0.7, 2.1, 0.7, Math.PI, 0, 0);
      }
    }
  } else if (dungeonIndex === 3) {
    // 3: Drowned Archive — Stepped archive shelves & flood-height gauge marks
    addI(g, BOX, 0x455954, { kind: 'stone', repeat: [8, 10] }, 0, -0.25, 0, 38, 0.5, 46);
    for (const [x, z, w, d] of [[-18, 0, 1, 45], [18, 0, 1, 45], [0, -22.5, 36, 1], [0, 22.5, 36, 1]]) {
      addI(g, BOX, 0x3b4d4a, { kind: 'stone', repeat: [6, 2] }, x, 3.4, z, w, 6.8, d);
    }
    addI(g, BOX, 0x2d3c3a, { kind: 'stone', repeat: [6, 8] }, 0, 7.0, 0, 38, 0.8, 46);
    for (let z = -18; z <= 18; z += 6) {
      for (const sx of [-14.8, 14.8]) {
        addI(g, CYL, 0x55736c, { kind: 'stone' }, sx, 2.8, z, 0.55, 5.6, 0.55);
        for (let lv = 1; lv <= 3; lv++) addI(g, BOX, 0x7ff6a8, { kind: 'crystal', glow: 0.5 }, sx + (sx > 0 ? -0.58 : 0.58), lv * 1.15, z, 0.14, 0.08, 0.5);
      }
      for (const sx of [-11.5, 11.5]) addI(g, BOX, 0x366d68, { kind: 'crystal', roughness: 0.15 }, sx, 0.04, z, 3.2, 0.08, 5.8);
    }
  } else if (dungeonIndex === 4) {
    // 4: Visitation Sea Cave — Dark coastal basalt cave with painted ship silhouettes overhead
    addI(g, BOX, 0x3a474b, { kind: 'stone', repeat: [8, 10] }, 0, -0.25, 0, 38, 0.5, 46);
    for (const [x, z, w, d] of [[-18, 0, 1, 45], [18, 0, 1, 45], [0, -22.5, 36, 1], [0, 22.5, 36, 1]]) {
      addI(g, BOX, 0x323d42, { kind: 'stone', repeat: [6, 2] }, x, 3.4, z, w, 6.8, d);
    }
    addI(g, BOX, 0x293238, { kind: 'stone', repeat: [6, 8] }, 0, 7.0, 0, 38, 0.8, 46);
    for (let z = -16; z <= 16; z += 8) {
      for (const sx of [-15.2, 15.2]) {
        addI(g, ROCKS[Math.abs(z) % ROCKS.length], 0x3f4c52, { kind: 'stone', vertexColors: true }, sx, 2.2, z, 2.4, 3.4, 2.8);
        addI(g, SPH, 0x8de9e5, { kind: 'crystal', glow: 0.9 }, sx + (sx > 0 ? -2.2 : 2.2), 1.8, z, 0.25, 0.34, 0.25);
      }
      addI(g, BOX, 0xd8a972, { kind: 'fabric', glow: 0.22 }, 0, 6.52, z, 2.6, 0.06, 0.9);
      addI(g, CONE, 0xd8a972, { kind: 'fabric', glow: 0.22 }, 0, 6.45, z - 0.8, 1.3, 0.06, 1.4, -Math.PI / 2);
    }
  } else {
    // 5: City Below the City — Buried two-story sandstone terrace street
    addI(g, BOX, 0x9c7b58, { kind: 'sandstone', repeat: [8, 10] }, 0, -0.25, 0, 38, 0.5, 46);
    for (const [x, z, w, d] of [[-18, 0, 1, 45], [18, 0, 1, 45], [0, -22.5, 36, 1], [0, 22.5, 36, 1]]) {
      addI(g, BOX, 0x8a6a4b, { kind: 'sandstone', repeat: [6, 2] }, x, 3.4, z, w, 6.8, d);
    }
    addI(g, BOX, 0x5c4636, { kind: 'sandstone', repeat: [6, 8] }, 0, 7.0, 0, 38, 0.8, 46);
    for (let z = -16; z <= 16; z += 8) {
      for (const sx of [-15.2, 15.2]) {
        addI(g, BOX, 0x3b2a20, { kind: 'wood' }, sx + (sx > 0 ? -0.4 : 0.4), 1.3, z, 0.3, 2.4, 1.6);
        addI(g, BOX, 0xb87e4c, { kind: 'wood' }, sx + (sx > 0 ? -0.9 : 0.9), 2.8, z, 1.4, 0.16, 2.6);
        addI(g, SPH, 0xf7d48e, { kind: 'crystal', glow: 0.95 }, sx + (sx > 0 ? -1.4 : 1.4), 2.5, z, 0.2, 0.28, 0.2);
      }
    }
  }

  for (let j = 0; j < 7; j++) addI(g, BOX, 0x7d687b, { kind: 'rune' }, 0, 0.03, -18 + j * 6, 4.6, 0.08, 1.8);
  const lIdx = dungeonIndex + 3;
  lightAnchors.push({ x: 0, y: 4.5, z: -12, color: accent, intensity: 14, distance: 28, l: lIdx, i });
  lightAnchors.push({ x: 0, y: 4.5, z: 12, color: 0xffd28a, intensity: 12, distance: 28, l: lIdx, i });
}

// #15 Diegetic world markers & 10 bespoke regional resources
export function buildMarker(g, color, x, y, z, kind = 'record', regionIndex = 0, glowSprites = null) {
  const a = new T.Group();
  a.position.set(x, y, z);
  g.add(a);
  const addM = (parent, geo, c, opts, px = 0, py = 0, pz = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
    add(parent, geo, c, opts, px, py, pz, sx, sy, sz, rx, ry, rz, false);

  if (kind === 'plant') {
    if (regionIndex === 0) {
      addM(a, WHEAT_SHEAF, 0xe4b856, { kind: 'foliage', vertexColors: true }, 0, 0, 0, 1.25, 1.35, 1.25);
    } else if (regionIndex === 1) {
      addM(a, CYL, 0x5c4230, { kind: 'bark' }, 0, 0.38, 0, 0.42, 0.76, 0.42);
      for (let j = 0; j < 4; j++) {
        const th = j * 1.57;
        addM(a, SPH, 0xe8a842, { kind: 'crystal', glow: 0.55 }, Math.cos(th) * 0.38, 0.46 + (j % 2) * 0.14, Math.sin(th) * 0.38, 0.14, 0.22, 0.14);
      }
    } else if (regionIndex === 2) {
      addM(a, CRYSTAL_CLUSTERS[0], 0xa8f8ed, { kind: 'ice', glow: 0.35, vertexColors: true }, 0, 0.05, 0, 0.95, 1.15, 0.95);
    } else if (regionIndex === 3) {
      for (let j = 0; j < 4; j++) {
        const th = j * 1.57, rd = 0.22 + (j % 2) * 0.12;
        addM(a, CYL, 0x456159, { kind: 'foliage' }, Math.cos(th) * rd, 0.25, Math.sin(th) * rd, 0.06, 0.5, 0.06);
        addM(a, CONE, 0x7ff6a8, { kind: 'crystal', glow: 0.85 }, Math.cos(th) * rd, 0.55 + (j % 2) * 0.12, Math.sin(th) * rd, 0.26, 0.22, 0.26);
      }
    } else if (regionIndex === 4) {
      addM(a, ROCKS[1], 0x3b2d30, { kind: 'obsidian', vertexColors: true }, 0, 0.28, 0, 0.65, 0.48, 0.65);
      addM(a, CRYSTAL_CLUSTERS[0], 0xff7842, { kind: 'crystal', glow: 0.95, vertexColors: true }, 0, 0.36, 0, 0.65, 0.72, 0.65);
    } else if (regionIndex === 5) {
      addM(a, CRYSTAL_CLUSTERS[1], 0xb29eff, { kind: 'crystal', glow: 0.65, vertexColors: true }, 0, 0.05, 0, 0.95, 1.25, 0.95);
    } else if (regionIndex === 6) {
      addM(a, ROCKS[2], 0x4d5e5c, { kind: 'stone', vertexColors: true }, 0, 0.18, 0, 0.55, 0.3, 0.55);
      for (let j = 0; j < 5; j++) {
        const th = j * 1.25;
        addM(a, BOX, 0x7bd9d2, { kind: 'foliage', glow: 0.25 }, Math.cos(th) * 0.25, 0.55, Math.sin(th) * 0.25, 0.12, 0.88, 0.04, 0.2, th, 0);
      }
    } else if (regionIndex === 7) {
      addM(a, CYL, 0x5c3e2c, { kind: 'bark' }, 0, 0.28, 0, 0.12, 0.56, 0.12);
      for (let j = 0; j < 5; j++) {
        const th = j * 1.25;
        addM(a, SPH, 0xffa64a, { kind: 'foliage', glow: 0.35 }, Math.cos(th) * 0.28, 0.62, Math.sin(th) * 0.28, 0.24, 0.28, 0.12, 0, th, 0);
      }
    } else if (regionIndex === 8) {
      addM(a, CYL, 0xc77e4e, { kind: 'sandstone' }, 0, 0.42, 0, 0.42, 0.82, 0.42, 0.2, 0.4, 0.15);
      addM(a, TORUS, 0xf7d48e, { kind: 'bronze', glow: 0.4 }, 0, 0.56, 0, 0.34, 0.34, 0.34, Math.PI / 2 + 0.2);
    } else {
      addM(a, TORUS, 0xe8c4ff, { kind: 'bronze', glow: 0.5 }, 0, 0.55, 0, 0.42, 0.42, 0.42, 0.7);
      const gem = addM(a, SHARD, 0xf1bbe7, { kind: 'crystal', glow: 0.9 }, 0, 0.55, 0, 0.32, 0.75, 0.32);
      gem.userData.spin = true;
    }
    return a;
  }

  if (kind === 'portal' || kind === 'sky') {
    addM(a, ARCH_PORTAL_GEO, 0x524c58, { kind: 'rune', repeat: [2, 2] }, 0, 0, 0, 1, 1, 1);
    const vortex = new T.Mesh(new T.PlaneGeometry(2.7, 3.0), makeVortexMat(color));
    vortex.position.set(0, 1.85, 0);
    a.add(vortex);
    const r = addM(a, TORUS, color, { kind: 'bronze', glow: 0.45 }, 0, 2.05, 0, 2.2, 2.2, 2.2);
    if (kind === 'sky') addM(a, TORUS, 0xffe4a8, { kind: 'bronze', glow: 0.65 }, 0, 2.05, 0, 2.7, 2.7, 2.7, 0.35, 0.4);
    r.userData.spin = true;
    addGlowHalo(a, color, 0, 2.0, 0, 4.4, 0.45, glowSprites);
    return a;
  }

  if (kind === 'star') {
    for (const qx of [-1.2, 1.2]) addM(a, SHARD, 0xb8a8ff, { kind: 'crystal', glow: 0.8 }, qx, 0.2, 0, 0.42, 2.4, 0.42);
    const orb = addM(a, SPH, color, { kind: 'crystal', glow: 1.2 }, 0, 1.9, 0, 0.45, 0.58, 0.45);
    orb.userData.spin = true;
    addGlowHalo(a, color, 0, 1.9, 0, 3.2, 0.55, glowSprites);
    return a;
  }

  if (kind === 'site') {
    for (let j = 0; j < 5; j++) {
      addM(a, CYL, 0x7b786a, { kind: 'stone' }, Math.cos(j * 1.26) * 1.45, 0.45, Math.sin(j * 1.26) * 1.45, 0.24, 0.9 + j * 0.14, 0.24);
    }
    addM(a, CYL, 0x5c534a, { kind: 'rune' }, 0, 0.35, 0, 0.44, 0.7, 0.44);
    addM(a, SPH, color, { kind: 'crystal', glow: 0.9 }, 0, 0.85, 0, 0.22, 0.28, 0.22);
    return a;
  }

  if (kind === 'supply') {
    addM(a, CHEST_BASE_GEO, 0x5f4732, { kind: 'wood' }, 0, 0, 0, 1, 1, 1);
    for (const bx of [-0.36, 0.36]) addM(a, BOX, 0xb58a54, { kind: 'bronze' }, bx, 0.3, 0, 0.12, 0.58, 0.82);
    addM(a, BOX, 0xd8ad64, { kind: 'bronze' }, 0, 0.48, 0.41, 0.18, 0.2, 0.06);
    const lidPivot = new T.Group();
    lidPivot.position.set(0, 0.56, -0.38);
    lidPivot.userData[NO_MERGE] = true;
    a.add(lidPivot);
    addM(lidPivot, CHEST_LID_GEO, 0x6f533a, { kind: 'wood' }, 0, 0, 0, 1, 1, 1);
    addM(lidPivot, BOX, color, { kind: 'bronze', glow: 0.25 }, 0, 0.18, 0.38, 1.12, 0.12, 0.14);
    a.userData.chestLid = lidPivot;
    a.userData[NO_MERGE] = true;
    return a;
  }

  if (kind === 'overlook') {
    addM(a, ROCKS[0], 0x6c685e, { kind: 'stone', vertexColors: true }, 0, 0.45, 0, 0.65, 0.55, 0.65);
    addM(a, CYL, 0x54504a, { kind: 'stone' }, 0, 0.9, 0, 0.22, 0.8, 0.22);
    addM(a, CYL, 0xd4a65a, { kind: 'bronze', glow: 0.25 }, 0, 1.35, 0.08, 0.09, 0.72, 0.09, Math.PI / 2.2);
    return a;
  }

  if (kind === 'mechanism') {
    addM(a, CYL, 0x4d494a, { kind: 'rune' }, 0, 0.45, 0, 0.62, 0.9, 0.62);
    for (const qx of [-0.26, 0.26]) addM(a, BOX, 0xd4a862, { kind: 'bronze', glow: 0.25 }, qx, 1.25, 0, 0.1, 0.85, 0.12);
    const gem = addM(a, SHARD, color, { kind: 'crystal', glow: 0.42 }, 0, 1.05, 0, 0.34, 0.72, 0.34);
    gem.userData.spin = true;
    addGlowHalo(a, color, 0, 1.45, 0, 1.9, 0.26, glowSprites);
    return a;
  }

  if (kind === 'secret') {
    addM(a, STELE_GEO, 0x524c58, { kind: 'rune' }, 0, 0, 0, 0.82, 0.82, 0.82);
    const r = addM(a, TORUS, color, { kind: 'bronze', glow: 0.35 }, 0, 0.95, 0, 0.72, 0.72, 0.72);
    r.userData.spin = true;
    const gem = addM(a, SHARD, color, { kind: 'crystal', glow: 0.45 }, 0, 0.72, 0, 0.26, 0.58, 0.26);
    gem.userData.spin = true;
    addGlowHalo(a, color, 0, 0.95, 0, 1.7, 0.26, glowSprites);
    return a;
  }

  addM(a, STELE_GEO, 0x565252, { kind: 'rune' }, 0, 0, 0, 1, 1, 1);
  const gem = addM(a, SHARD, color, { kind: 'crystal', glow: 0.42 }, 0, 1.38, 0, 0.34, 0.68, 0.34);
  gem.userData.spin = true;
  addGlowHalo(a, color, 0, 1.6, 0, 1.5, 0.24, glowSprites);
  return a;
}

// #15 Crossroad wooden & bronze fingerposts adapted from Museum of Me ExteriorWaymarkers
export function buildWaymarkers(g) {
  const specs = [
    {
      x: 4.8,
      z: 9.2,
      blades: [
        ["\u2190 MARA'S VILLAGE", -0.22],
        ['\u2191 FROSTCROWN PASS', 0.18],
        ['\u2192 SUNKEN SANDS', -0.36],
        ['\u2193 WHISPERING MIRE', 0.32],
      ],
    },
    {
      x: riverX(-2) - 10,
      z: -2,
      blades: [
        ['\u2192 SUNKEN SANDS', 1.57],
        ['\u2190 GILDED VALE', -1.57],
      ],
    },
    {
      x: -22,
      z: -72,
      blades: [
        ['\u2196 FROSTCROWN', 0.65],
        ['\u2197 ASHEN EXPANSE', -0.75],
        ['\u2193 GILDED VALE', 3.14],
      ],
    },
    {
      x: 4,
      z: 78,
      blades: [
        ['\u2193 WHISPERING MIRE', 3.14],
        ['\u2199 AMBERWOOD', 2.45],
        ['\u2198 STORMBREAK COAST', -2.35],
      ],
    },
  ];

  const allLabels = [];
  for (const s of specs) for (const [txt] of s.blades) allLabels.push(txt);
  const rows = allLabels.length;

  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  const rowH = cv.height / rows;
  for (let i = 0; i < rows; i++) {
    const y0 = i * rowH;
    ctx.fillStyle = '#5c412b';
    ctx.fillRect(0, y0, cv.width, rowH);
    ctx.strokeStyle = '#c89e5a';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, y0 + 3, cv.width - 8, rowH - 6);
    ctx.fillStyle = '#f8e6be';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(allLabels[i], cv.width / 2, y0 + rowH / 2 + 1);
  }
  const atlasTex = new T.CanvasTexture(cv);
  atlasTex.colorSpace = T.SRGBColorSpace;
  const signMat = new T.MeshLambertMaterial({ map: atlasTex });

  const wmGrp = new T.Group();
  g.add(wmGrp);
  let slot = 0;

  for (const sp of specs) {
    const y = ground(sp.x, sp.z, 0);
    const post = new T.Group();
    post.position.set(sp.x, y, sp.z);
    add(post, CYL, 0x5d412d, { kind: 'wood' }, 0, 1.35, 0, 0.14, 2.7, 0.14, 0, 0, 0, true);
    add(post, CYL, 0x6c685e, { kind: 'stone' }, 0, 0.18, 0, 0.36, 0.36, 0.36, 0, 0, 0, false);
    add(post, CONE, 0xc89e5a, { kind: 'bronze', glow: 0.15 }, 0, 2.82, 0, 0.18, 0.24, 0.18, 0, 0, 0, false);

    for (let k = 0; k < sp.blades.length; k++) {
      const [, rotY] = sp.blades[k];
      const geo = new T.BoxGeometry(1.48, 0.26, 0.06);
      const uv = geo.attributes.uv;
      const vTop = 1 - slot / rows - 0.004;
      const vBot = 1 - (slot + 1) / rows + 0.004;
      for (let vi = 0; vi < uv.count; vi++) {
        if (vi >= 16) {
          uv.setY(vi, uv.getY(vi) > 0.5 ? vTop : vBot);
        } else {
          uv.setXY(vi, 0.02, vTop - 0.005);
        }
      }
      const blade = new T.Mesh(geo, signMat);
      blade.position.set(0, 2.48 - k * 0.31, 0);
      blade.rotation.y = rotY;
      blade.castShadow = false;
      blade.receiveShadow = true;
      post.add(blade);
      slot++;
    }
    wmGrp.add(post);
  }
  mergeStatic(wmGrp);
}
