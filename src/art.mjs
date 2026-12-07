import * as T from 'three';
import { R, zone, ground, riverDist, rng, dist } from './world.mjs';
import { mat } from './textures.mjs';
import {
  ROCKS,
  CRYSTAL_CLUSTERS,
  GRASS_TUFT,
  FERN_CLUMP,
  WHEAT_SHEAF,
  PINE_TIER,
  CANOPY_CLUMP,
  FLARED_TRUNK,
  MANGROVE_ROOTS,
  CACTUS_GEO,
  applyWindShader,
} from './geometries.mjs';
import { buildSurfaceTerrain, buildHorizon, buildDistantLODs, createWater } from './terrain.mjs';
import { buildNPC, buildEnemy } from './creatures.mjs';
import { buildVillage, buildLandmark, buildLandmarkDetail, buildInterior, buildMarker, addGlowHalo } from './landmarks.mjs';
import { buildMist } from './vfx.mjs';
import { MUSEUM_GEOS } from './museumModels.mjs';
import { mergeStatic } from './mergeStatic.mjs';

export { mat };
export const lightAnchors = [];
export const glowSprites = [];
export const smokeAnchors = [];
export let distantLods = new Map();

const B = new T.BoxGeometry(1, 1, 1);
const C = new T.CylinderGeometry(0.71, 1, 1, 9);
const S = new T.IcosahedronGeometry(1, 0);
const STALACTITE = new T.ConeGeometry(0.65, 3.6, 6);
STALACTITE.rotateX(Math.PI);
STALACTITE.translate(0, -1.8, 0);
const INV_CRYSTAL_GEO = CRYSTAL_CLUSTERS[0].clone();
INV_CRYSTAL_GEO.rotateX(Math.PI);

const MUSEUM_INST_MAT = new T.MeshLambertMaterial({ vertexColors: true });
const LAMBERT_KINDS = new Set(['wood', 'stone', 'sandstone', 'fabric', 'roof', 'bark', 'foliage', 'brick']);
const _q = new T.Object3D();
const _col = new T.Color();

export function mesh(g, o, c, x, y, z, sx = 1, sy = 1, sz = 1, angle = 0, glowOrOpts = 0, castShadow = true) {
  let finalOpts = glowOrOpts;
  if (glowOrOpts && typeof glowOrOpts === 'object' && LAMBERT_KINDS.has(glowOrOpts.kind) && !glowOrOpts.glow && glowOrOpts.lambert === undefined) {
    finalOpts = { ...glowOrOpts, lambert: true };
  }
  const m = new T.Mesh(o, mat(c, finalOpts));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.y = angle;
  m.castShadow = castShadow;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

const box = (g, c, x, y, z, w, h, d, a = 0, opts = 0, shadow = true) => mesh(g, B, c, x, y, z, w, h, d, a, opts, shadow);
const slab = (g, c, x, y, z, w, h, d, opts = 0, shadow = true) => mesh(g, C, c, x, y, z, w, h, d, 0, opts, shadow);

export function water(g, c, x, y, z, wx, wz, isLava = false) {
  return createWater(g, c, x, y, z, wx, wz, isLava);
}

export function marker(g, color, x, y, z, kind = 'record', regionIndex = 0) {
  return buildMarker(g, color, x, y, z, kind, regionIndex, glowSprites);
}

export function figure(g, x, y, z, color, spec = 0, isEnemy = false, isBoss = false) {
  return isEnemy ? buildEnemy(g, x, y, z, spec, isBoss) : buildNPC(g, x, y, z, spec);
}

export function landmark(g, i, x, y, z) {
  return buildLandmark(g, i, x, y, z, lightAnchors, glowSprites);
}

export function landmarksDetail(g, i, x, z, l) {
  return buildLandmarkDetail(g, i, x, z, l);
}

export function village(g, i, x, z, collision) {
  return buildVillage(g, i, x, z, collision, lightAnchors, glowSprites, smokeAnchors);
}

const palettes = {
  stalk: [0xa88b46, 0xc2a44e, 0xd8b957, 0x7d7843],
  pine: [0x203e3a, 0x315848, 0x38664a, 0x58845a],
  ice: [0x9ab5c4, 0xe0e8db, 0x6f96b9, 0xb5d8ed],
  mangrove: [0x38664b, 0x2c5050, 0x377d62, 0x85a578],
  basalt: [0x382d39, 0x4f3a45, 0x523648, 0x2e273d],
  crystal: [0x7765c4, 0x6455b5, 0xa77ef0, 0x79d8d0],
  coast: [0x3b6463, 0x63897f, 0x788979, 0x8a9b85],
  amber: [0xb34133, 0xdb6034, 0xe9a959, 0xfbc064],
  dune: [0x9c795c, 0xd1a873, 0xe5bc82, 0x756d54],
  astral: [0x6c63ae, 0xa78adc, 0x8674ac, 0x7174ab],
};

function batch(g, geo, seq, opts = {}) {
  const { glow = 0, kind = 'foliage', wind = 0, vertexColors = false, castShadow = true, useMuseumMat = false, doubleSide = false } = opts;
  const needDouble = doubleSide || geo === FERN_CLUMP || geo === GRASS_TUFT;
  let material;
  if (useMuseumMat) {
    material = MUSEUM_INST_MAT;
    if (wind > 0 || needDouble) {
      material = material.clone();
      if (needDouble) material.side = T.DoubleSide;
      if (wind > 0) applyWindShader(material, wind);
    }
  } else {
    const lambert = kind !== 'crystal' && kind !== 'ice' && kind !== 'obsidian';
    const noTex = kind === 'foliage' || kind === 'stone' || kind === 'bark';
    const mOpts = { kind, glow, vertexColors, flatShading: kind === 'crystal' || kind === 'ice' || kind === 'foliage', lambert, noTex };
    material = mat(0xffffff, mOpts);
    if (wind > 0 || needDouble) {
      material = material.clone();
      if (needDouble) material.side = T.DoubleSide;
      if (wind > 0) applyWindShader(material, wind);
    }
  }
  const m = new T.InstancedMesh(geo, material, seq.length);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  for (let i = 0; i < seq.length; i++) {
    const [x, y, z, w, h, d, a, c, tilt = 0] = seq[i];
    _q.position.set(x, y, z);
    _q.scale.set(w, h, d);
    _q.rotation.set(0, a, tilt);
    _q.updateMatrix();
    m.setMatrixAt(i, _q.matrix);
    m.setColorAt(i, _col.setHex(c));
  }
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  g.add(m);
  return m;
}

function inPondOrHazard(i, x, z, x0, z0) {
  if (i === 0 && ((x - (x0 + 31)) / 11) ** 2 + ((z - (z0 - 22)) / 17) ** 2 < 1.08) return true;
  if (i === 3 && ((x - (x0 + 24)) / 18) ** 2 + ((z - (z0 + 3)) / 20) ** 2 < 1.05) return true;
  if (i === 4 && ((x - (x0 + 28)) / 17) ** 2 + ((z - (z0 - 18)) / 11) ** 2 < 1.08) return true;
  if (i === 6 && ((x - (x0 + 57)) / 42) ** 2 + ((z - (z0 + 9)) / 52) ** 2 < 1.04) return true;
  return false;
}

export function flora(g, i, x0, z0, l) {
  const rand = rng(i * 971 + 901);
  const r = R[i];
  const palette = palettes[r.grove];
  const rocks = [];
  const pines = [];
  const trunks = [];
  const canopies = [];
  const mangroves = [];
  const cacti = [];
  const crystals = [];
  const grass = [];
  const surfShadow = l === 0;
  const count = l === 0 ? 185 : 135;

  for (let k = 0; k < count; k++) {
    const x = x0 + (rand() - 0.5) * (l === 0 ? 148 : 114);
    const z = z0 + (rand() - 0.5) * (l === 0 ? 144 : 110);
    if ((l === 0 && zone(x, z) !== i) || dist(x, z, x0, z0) < 9.0 || (l === 2 && dist(x, z, 0, 0) > 52)) continue;
    if (l === 1 && (dist(x, z, -12, 29) < 11 || dist(x, z, 12, 29) < 11 || (Math.abs(x) < 7 && z > -18 && z < 34))) continue;
    if (l === 0) {
      if (riverDist(x, z) < 9.5 || inPondOrHazard(i, x, z, x0, z0)) continue;
      if (i === 0 && dist(x, z, 5, 18) < 4.8) continue;
      if ([0, 6, 8].includes(i) && dist(x, z, x0 - 29, z0 + 27) < 18) continue;
      if (Math.abs(x - x0) < 1.8 || Math.abs(z - z0) < 2.2) continue;
    }
    const y = ground(x, z, l);
    const a = rand() * 6.28;
    const c = palette[k % 4];
    const t = 0.58 + rand() * 1.25;

    if ([1, 7].includes(i) || (i === 3 && k % 3 === 0) || (i === 6 && k % 4 === 0)) {
      const h = (i === 1 ? 8.6 : i === 7 ? 5.6 : 3.5) * t;
      trunks.push([x, y + h * 0.41, z, t * 0.25, h * 0.84, t * 0.25, a, 0x5c473c]);
      if (i === 3) mangroves.push([x, y, z, t * 0.8, h * 0.36, t * 0.8, a, 0x4b3c30]);
      if (i === 1 || i === 6) {
        for (let p = 0; p < 3; p++) {
          pines.push([x, y + h * (0.55 + p * 0.23), z, t * (2.35 - p * 0.38), h * 0.48, t * (2.35 - p * 0.38), a + p * 0.7, c]);
        }
      } else {
        for (let p = 0; p < 2; p++) {
          canopies.push([
            x + Math.cos(a + p * 2.1) * t * 0.55,
            y + h * (0.82 + p * 0.14),
            z + Math.sin(a + p * 2.1) * t * 0.55,
            2.15 * t,
            1.75 * t,
            1.95 * t,
            a + p,
            palette[(k + p) % 4],
          ]);
        }
      }
    } else if ([2, 4, 5, 9].includes(i)) {
      const h = (i === 5 ? 3.8 : i === 4 ? 3.1 : 1.9) * t;
      rocks.push([x, y + h * 0.42, z, t * 1.15, h * 0.75, t * 1.1, a, c, 0.08 * ((k % 3) - 1)]);
      if (k % 3 === 0 && (i === 5 || i === 2)) {
        crystals.push([x + 0.75, y, z + 0.3, t * 0.95, h * 1.15, t * 0.95, a, r.accent, 0.14]);
      } else if (k % 4 === 0 && i === 4) {
        crystals.push([x + 0.65, y, z + 0.25, t * 0.85, h * 0.85, t * 0.85, a, 0xff7038, 0.18]);
      }
    } else if (i === 8 && k % 6 === 0) {
      cacti.push([x, y, z, 1.35 * t, 2.3 * t, 1.35 * t, a, 0x568263]);
    } else {
      const f = i === 0 ? 0.58 : 0.78;
      grass.push([x, y, z, (i === 8 ? 0.72 : 0.62) * t, f * t, (i === 8 ? 0.72 : 0.62) * t, a, c, 0.1]);
      if (k % 6 === 0) rocks.push([x, y + 0.25, z, 1.15 * t, 0.52 * t, 0.82 * t, a, c]);
    }
  }

  // Dense wind-swaying grass tufts & wildflowers (foreground-biased, trimmed distant budget)
  if (l === 0 && [0, 1, 3, 6, 7, 8].includes(i)) {
    const fine = [];
    const blossoms = [];
    const nFine = i === 0 ? 2200 : 1200;
    for (let j = 0; j < nFine; j++) {
      const angR = rand() * 6.283;
      const rad = 4.6 + Math.pow(rand(), 0.78) * 56;
      const X = x0 + Math.cos(angR) * rad;
      const Z = z0 + Math.sin(angR) * rad;
      if (Math.abs(X - x0) < 1.45 || Math.abs(Z - z0) < 1.45 || zone(X, Z, 0) !== i) continue;
      if (riverDist(X, Z) < 7.8 || inPondOrHazard(i, X, Z, x0, z0)) continue;
      if ([0, 6, 8].includes(i) && dist(X, Z, x0 - 29, z0 + 27) < 11.5) continue;
      const Y = ground(X, Z);
      const dim = 0.28 + rand() * 0.54;
      const ang = rand() * 6.28;
      const c = palette[j % 4];
      fine.push([X, Y, Z, 0.54 + rand() * 0.32, dim, 0.54 + rand() * 0.32, ang, c]);
      if (j % 9 === 0) {
        blossoms.push([X, Y + dim * 0.68, Z, 0.11, 0.09, 0.11, ang, i === 3 ? 0x78ecb7 : i === 7 ? 0xef9e50 : 0xf4de9c]);
      }
    }
    if (fine.length) batch(g, GRASS_TUFT, fine, { kind: 'foliage', vertexColors: true, wind: 0.18, castShadow: false, doubleSide: true });
    if (blossoms.length) batch(g, S, blossoms, { kind: 'foliage', glow: i === 3 ? 0.45 : 0.15, castShadow: false });
  }

  // Lush FERN_CLUMP woodland understory (DoubleSide + upward normals)
  if (l === 0 && [0, 1, 3, 7].includes(i)) {
    const ferns = [];
    const nFerns = i === 1 ? 240 : i === 3 ? 190 : i === 7 ? 140 : 100;
    const fernCols = [0x6b9a52, 0x558446, 0x7ca85c];
    for (let j = 0; j < nFerns; j++) {
      const angR = rand() * 6.283;
      const rad = (i === 0 ? 18 : 6.5) + rand() * 48;
      const X = x0 + Math.cos(angR) * rad;
      const Z = z0 + Math.sin(angR) * rad;
      if (Math.abs(X - x0) < 1.8 || Math.abs(Z - z0) < 1.8 || zone(X, Z, 0) !== i) continue;
      if (riverDist(X, Z) < 8.2 || inPondOrHazard(i, X, Z, x0, z0)) continue;
      const sScale = 0.72 + rand() * 0.65;
      ferns.push([X, ground(X, Z), Z, sScale, sScale * (0.85 + rand() * 0.3), sScale, rand() * 6.28, fernCols[j % 3]]);
    }
    if (ferns.length) batch(g, FERN_CLUMP, ferns, { kind: 'foliage', vertexColors: true, wind: 0.14, castShadow: false, doubleSide: true });
  }

  // Raided Museum of Me instanced shrubs, flower beds, rock clusters & trees (natural biome tinting)
  if (l === 0 || l === 1) {
    const mShrubs = [];
    const mFlowers = [];
    const mRocks = [];
    const mDecTrees = [];
    const mPineTrees = [];

    const placeValid = (radMin, radMax, isTree = false) => {
      const a = rand() * 6.283;
      const rr = radMin + rand() * (radMax - radMin);
      const X = x0 + Math.cos(a) * rr, Z = z0 + Math.sin(a) * rr;
      if (l === 0) {
        if (zone(X, Z) !== i || riverDist(X, Z) < (isTree ? 10 : 8.5) || inPondOrHazard(i, X, Z, x0, z0)) return null;
        if (Math.abs(X - x0) < 2.2 || Math.abs(Z - z0) < 2.2) return null;
        if (i === 0 && dist(X, Z, 5, 18) < (isTree ? 9 : 4.5)) return null;
        if ([0, 6, 8].includes(i) && dist(X, Z, x0 - 29, z0 + 27) < (isTree ? 22 : 13)) return null;
      } else {
        if (dist(X, Z, -12, 29) < 11 || dist(X, Z, 12, 29) < 11 || (Math.abs(X) < 7 && Z > -18 && Z < 34)) return null;
      }
      return [X, ground(X, Z, l), Z];
    };

    const shrubPal = {
      0: [0x638240, 0x76944b, 0x527036],
      1: [0x365c3e, 0x45704a, 0x2c4e34],
      3: [0x3b6852, 0x4b785f],
      6: [0x4c6e60, 0x5d7c6a],
      7: [0xc46b32, 0xd88842, 0xa8522d],
    }[i] || [0x527036];

    if (l === 0 && [0, 1, 3, 6, 7].includes(i)) {
      for (let k = 0; k < 26; k++) {
        const pt = placeValid(8, 58, false);
        if (!pt) continue;
        const sc = 0.72 + rand() * 0.52;
        mShrubs.push([pt[0], pt[1] - 0.08, pt[2], sc, sc * 0.68, sc, rand() * 6.28, shrubPal[k % shrubPal.length]]);
      }
    }
    if (l === 0 && [0, 1, 6, 7].includes(i)) {
      const nf = i === 0 ? 34 : 24;
      for (let k = 0; k < nf; k++) {
        const pt = placeValid(6, 54, false);
        if (!pt) continue;
        const sc = 1.05 + rand() * 0.55;
        mFlowers.push([pt[0], pt[1], pt[2], sc, sc, sc, rand() * 6.28, 0xffffff]);
      }
    }
    const rockHex = { 0: 0x7d786d, 2: 0x96aab8, 4: 0x4d4148, 5: 0x4e4475, 6: 0x646e6c, 8: 0xb49066 }[i] || 0x7d786d;
    if ([0, 2, 4, 5, 6, 8].includes(i)) {
      for (let k = 0; k < 16; k++) {
        const pt = placeValid(10, 56, false);
        if (!pt) continue;
        const sc = 0.85 + rand() * 0.85;
        mRocks.push([pt[0], pt[1] - 0.06, pt[2], sc, sc * (0.78 + rand() * 0.35), sc, rand() * 6.28, rockHex]);
      }
    }
    if (l === 0 && (i === 0 || i === 7)) {
      const nt = i === 0 ? 14 : 18;
      const dCols = i === 7 ? [0xe0843c, 0xc85f32] : [0x92a85c, 0x7d984e];
      for (let k = 0; k < nt; k++) {
        const pt = placeValid(i === 0 ? 16 : 14, 62, true);
        if (!pt) continue;
        const sc = 1.45 + rand() * 0.75;
        const ty = Math.min(pt[1], ground(pt[0] + 2, pt[2], 0), ground(pt[0] - 2, pt[2], 0), ground(pt[0], pt[2] + 2, 0), ground(pt[0], pt[2] - 2, 0)) - 0.25;
        mDecTrees.push([pt[0], ty, pt[2], sc, sc * (0.95 + rand() * 0.22), sc, rand() * 6.28, dCols[k % 2]]);
      }
    }
    if (l === 0 && [1, 2, 6].includes(i)) {
      const nt = i === 1 ? 20 : 16;
      for (let k = 0; k < nt; k++) {
        const pt = placeValid(13, 62, true);
        if (!pt || (i === 2 && pt[1] > 42)) continue;
        const sc = 1.35 + rand() * 0.75;
        const ty = Math.min(pt[1], ground(pt[0] + 2, pt[2], 0), ground(pt[0] - 2, pt[2], 0), ground(pt[0], pt[2] + 2, 0), ground(pt[0], pt[2] - 2, 0)) - 0.25;
        mPineTrees.push([pt[0], ty, pt[2], sc, sc * (0.95 + rand() * 0.22), sc, rand() * 6.28, i === 2 ? 0xaec6d4 : 0xd2e3d0]);
      }
    }

    if (mShrubs.length) batch(g, MUSEUM_GEOS.shrub, mShrubs, { useMuseumMat: true, wind: 0.06, castShadow: false });
    if (mFlowers.length) batch(g, MUSEUM_GEOS.flower_bed, mFlowers, { useMuseumMat: true, wind: 0.14, castShadow: false });
    if (mRocks.length) batch(g, MUSEUM_GEOS.rock_cluster, mRocks, { useMuseumMat: true, castShadow: false });
    if (mDecTrees.length) batch(g, MUSEUM_GEOS.tree_deciduous, mDecTrees, { useMuseumMat: true, castShadow: true });
    if (mPineTrees.length) batch(g, MUSEUM_GEOS.tree_pine, mPineTrees, { useMuseumMat: true, castShadow: true });
  }

  // #8 Vale Sungrain crop rows (merged into 1 InstancedMesh of furrows + 1 InstancedMesh of wheat)
  if (i === 0) {
    const wheat = [];
    const furrows = [];
    for (const [cx, cz] of [[-21, -13], [27, 18], [21, -30]]) {
      for (let row = 0; row < 6; row++) {
        const x = cx + row * 1.8;
        for (let seg = 0; seg < 6; seg++) {
          const z = cz + seg * 2.7;
          const gy = ground(x, z);
          furrows.push([x, gy + 0.06, z, 0.95, 0.18, 2.75, 0, seg % 2 ? 0x6e5b3f : 0x625036]);
          for (let sIdx = -1; sIdx <= 1; sIdx++) {
            const wx = x + (rand() - 0.5) * 0.45;
            const wz = z + sIdx * 0.85 + (rand() - 0.5) * 0.35;
            wheat.push([wx, ground(wx, wz) + 0.12, wz, 0.95, 0.95 + rand() * 0.32, 0.95, rand() * 6.28, sIdx === 0 ? 0xdfb958 : 0xcfa442]);
          }
        }
      }
    }
    if (furrows.length) batch(g, B, furrows, { kind: 'sandstone', castShadow: false });
    if (wheat.length) batch(g, WHEAT_SHEAF, wheat, { kind: 'foliage', vertexColors: true, wind: 0.19, castShadow: false });
  }

  // Monumental rocks / crystal spires in Frostcrown, Crystal Deep & Astral Reach
  if (i === 2 || i === 5 || i === 9) {
    for (let k = 0; k < 13; k++) {
      const th = k * 2.399;
      const j = (i === 2 ? 27 : 24) + (k % 4) * 5;
      const X = x0 + Math.cos(th) * j, Z = z0 + Math.sin(th) * j;
      if (i === 9 && dist(X, Z, 0, 0) > 33) continue;
      if (i === 5 && (dist(X, Z, -12, 29) < 10 || dist(X, Z, 12, 29) < 10 || Math.abs(X) < 6)) continue;
      const Y = ground(X, Z, l);
      const s = 1.8 + rand() * 3.1;
      if (i === 5) {
        mesh(g, CRYSTAL_CLUSTERS[k % CRYSTAL_CLUSTERS.length], palette[k % 4], X, Y, Z, s * 0.95, s * 2.2, s * 0.95, th, { kind: 'crystal', glow: 0.32, vertexColors: true }, false);
      } else {
        mesh(g, ROCKS[k % ROCKS.length], palette[k % 4], X, Y + s * 0.6, Z, s * 1.1, s * 1.75, s * 0.85, th, { kind: i === 2 ? 'ice' : 'obsidian', vertexColors: true }, surfShadow);
      }
    }
  }

  if (trunks.length) batch(g, FLARED_TRUNK, trunks, { kind: 'bark', vertexColors: true, castShadow: surfShadow });
  if (mangroves.length) batch(g, MANGROVE_ROOTS, mangroves, { kind: 'bark', vertexColors: true, castShadow: surfShadow });
  if (pines.length) batch(g, PINE_TIER, pines, { kind: 'foliage', vertexColors: true, wind: 0.08, castShadow: surfShadow });
  if (canopies.length) batch(g, CANOPY_CLUMP, canopies, { kind: 'foliage', vertexColors: true, wind: 0.09, castShadow: surfShadow });
  if (cacti.length) batch(g, CACTUS_GEO, cacti, { kind: 'foliage', vertexColors: true, castShadow: surfShadow });
  if (rocks.length) batch(g, ROCKS[0], rocks, { kind: i === 2 ? 'ice' : i === 4 ? 'obsidian' : 'stone', vertexColors: true, castShadow: surfShadow });
  if (crystals.length) batch(g, CRYSTAL_CLUSTERS[0], crystals, { kind: i === 2 ? 'ice' : 'crystal', glow: i === 5 ? 0.55 : i === 4 ? 0.85 : 0.25, vertexColors: true, castShadow: surfShadow });
  if (grass.length) batch(g, GRASS_TUFT, grass, { kind: 'foliage', vertexColors: true, wind: 0.18, castShadow: false });
}

export function landscape(g, l) {
  if (l === 0) {
    buildSurfaceTerrain(g);
    buildHorizon(g);
    buildMist(g);
    distantLods = buildDistantLODs(g);
  } else if (l === 1) {
    // Crystal Deep subterranean vaulted cavern
    const cavern = new T.Group();
    g.add(cavern);
    const geo = new T.PlaneGeometry(135, 135, 48, 48);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i), l));
    geo.computeVertexNormals();
    const fl = new T.Mesh(geo, mat(0x363154, { kind: 'obsidian', repeat: [14, 14], lambert: true }));
    fl.receiveShadow = false;
    cavern.add(fl);

    // Overhead vaulted obsidian ceiling dome
    const domeGeo = new T.SphereGeometry(74, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const domeMat = new T.MeshLambertMaterial({ color: 0x201c3a, side: T.BackSide, flatShading: true });
    const dome = new T.Mesh(domeGeo, domeMat);
    dome.position.y = 2;
    dome.scale.set(1.05, 0.52, 1.05);
    cavern.add(dome);

    const rand = rng(740);
    for (let j = 0; j < 36; j++) {
      const a = j * 0.174, d = 62 + rand() * 10;
      const rx = Math.cos(a) * d, rz = Math.sin(a) * d;
      mesh(cavern, ROCKS[j % ROCKS.length], 0x29233d, rx, 7, rz, 7 + rand() * 3, 28 + rand() * 12, 10, a, { kind: 'obsidian', vertexColors: true }, false);
      mesh(cavern, ROCKS[(j + 1) % ROCKS.length], 0x363052, rx * 0.78, 26 + rand() * 4, rz * 0.78, 17, 7, 15, a, { kind: 'obsidian', vertexColors: true }, false);
      if (j % 4 === 0) {
        mesh(cavern, CRYSTAL_CLUSTERS[j % CRYSTAL_CLUSTERS.length], j % 8 === 0 ? 0x79d8d0 : 0xa77ef0, rx * 0.84, 0.2, rz * 0.84, 3.2, 7.5, 3.2, a, { kind: 'crystal', glow: 0.65, vertexColors: true }, false);
        addGlowHalo(g, 0x9c91ff, rx * 0.84, 4.5, rz * 0.84, 6.0, 0.35, glowSprites);
      }
    }

    // 48 instanced ceiling stalactites & 36 hanging crystal clusters
    const stalactites = [];
    const ceilCrystals = [];
    for (let j = 0; j < 48; j++) {
      const a = j * 2.399 + rand() * 0.3;
      const rDist = 12 + rand() * 46;
      const rx = Math.cos(a) * rDist, rz = Math.sin(a) * rDist;
      const domeY = 2 + 0.52 * Math.sqrt(Math.max(4, 74 * 74 - rx * rx - rz * rz));
      stalactites.push([rx, domeY + 0.6, rz, 1.1 + rand() * 1.3, 0.8 + rand() * 0.9, 1.1 + rand() * 1.3, a, j % 2 ? 0x2c274a : 0x352f59]);
      if (j < 36) {
        const cr = 14 + rand() * 42;
        const cx = Math.cos(a + 0.5) * cr, cz = Math.sin(a + 0.5) * cr;
        const cDomeY = 2 + 0.52 * Math.sqrt(Math.max(4, 74 * 74 - cx * cx - cz * cz));
        const cs = 1.1 + rand() * 1.1;
        ceilCrystals.push([cx, cDomeY + 0.3, cz, cs, cs * 1.6, cs, a, j % 3 === 0 ? 0x79d8d0 : 0xa77ef0]);
      }
    }
    batch(cavern, STALACTITE, stalactites, { kind: 'stone', castShadow: false });
    batch(cavern, INV_CRYSTAL_GEO, ceilCrystals, { kind: 'crystal', glow: 0.75, vertexColors: true, castShadow: false });
    mergeStatic(cavern);

    lightAnchors.push({ x: -16, y: 5, z: 24, color: 0x79d8d0, intensity: 14, distance: 34, l: 1, i: 5 });
    lightAnchors.push({ x: 16, y: 5, z: 24, color: 0xad9cff, intensity: 14, distance: 34, l: 1, i: 5 });
  } else if (l === 2) {
    // Astral Reach floating islands, bridge stanchions & batched outer crystal field
    const astral = new T.Group();
    g.add(astral);
    for (const [x, z, w] of [[0, 0, 34], [48, 0, 18], [-43, 0, 18], [0, 54, 15], [0, -50, 11], [46, -44, 11]]) {
      slab(astral, 0x625383, x, -0.55, z, w, 1, w * 0.88, { kind: 'stone', repeat: [Math.round(w / 4), Math.round(w / 4)] }, false);
      const m = mesh(astral, ROCKS[0], 0x36304f, x, -7.5, z, w * 0.75, 11, w * 0.7, 0, { kind: 'obsidian', vertexColors: true }, false);
      m.rotation.x = Math.PI;
    }
    const bridgePosts = [];
    const bridgeShards = [];
    for (const [x, z, w, d] of [[35, 0, 25, 4], [-33, 0, 25, 4], [0, 38, 4, 31], [0, -36, 4, 20]]) {
      box(astral, 0x8e7ca8, x, -0.08, z, w, 0.52, d, 0, { kind: 'stone', repeat: [Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(d / 3))] }, false);
      if (w > d) {
        for (const qz of [-1.88, 1.88]) {
          box(astral, 0xe8c4ff, x, 0.24, z + qz, w, 0.1, 0.16, 0, { kind: 'bronze', glow: 0.35 }, false);
          for (let px = x - w * 0.42; px <= x + w * 0.42; px += 5.5) {
            bridgePosts.push([px, 0.9, z + qz, 0.22, 1.4, 0.22, 0, 0x9b86c4]);
            bridgeShards.push([px, 1.65, z + qz, 0.28, 0.58, 0.28, px, 0xf1bbe7]);
          }
        }
      } else {
        for (const qx of [-1.88, 1.88]) {
          box(astral, 0xe8c4ff, x + qx, 0.24, z, 0.16, 0.1, d, 0, { kind: 'bronze', glow: 0.35 }, false);
          for (let pz = z - d * 0.42; pz <= z + d * 0.42; pz += 5.5) {
            bridgePosts.push([x + qx, 0.9, pz, 0.22, 1.4, 0.22, 0, 0x9b86c4]);
            bridgeShards.push([x + qx, 1.65, pz, 0.28, 0.58, 0.28, pz, 0xf1bbe7]);
          }
        }
      }
    }
    const rand = rng(1131);
    for (let j = 0; j < 24; j++) {
      const a = rand() * 6.28, rad = 22 + rand() * 34;
      bridgeShards.push([Math.cos(a) * rad, 1.5 + rand() * 8.5, Math.sin(a) * rad, 0.42, 0.95, 0.42, a, j % 2 ? 0xf1bbe7 : 0xb2a6ff]);
    }
    if (bridgePosts.length) batch(astral, C, bridgePosts, { kind: 'stone', castShadow: false });
    if (bridgeShards.length) batch(astral, CRYSTAL_CLUSTERS[0], bridgeShards, { kind: 'crystal', glow: 0.85, vertexColors: true, castShadow: false });

    const outerCrystals = [];
    for (let j = 0; j < 65; j++) {
      const a = rand() * 6.28, b = rand() * 6.28, rad = 92 + rand() * 68;
      const sc = 0.42 + rand() * 0.65;
      outerCrystals.push([Math.cos(a) * rad, Math.sin(b) * 70, Math.sin(a) * rad, sc, 0.75, sc, a, j % 4 === 0 ? 0xffcfab : 0xa9a0ff]);
    }
    batch(astral, CRYSTAL_CLUSTERS[0], outerCrystals, { kind: 'crystal', glow: 0.9, vertexColors: true, castShadow: false });
    mergeStatic(astral);
  } else {
    buildInterior(g, l - 3, lightAnchors, glowSprites);
  }
}
