import * as T from 'three';
import { R, zone, ground, rng, dist } from './world.mjs';
import { mat } from './textures.mjs';
import {
  ROCKS,
  CRYSTAL_CLUSTERS,
  GRASS_TUFT,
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

export { mat };
export const lightAnchors = [];
export const glowSprites = [];
export const smokeAnchors = [];
export let distantLods = new Map();

const B = new T.BoxGeometry(1, 1, 1);
const C = new T.CylinderGeometry(0.71, 1, 1, 9);
const S = new T.IcosahedronGeometry(1, 0);
const SP = new T.IcosahedronGeometry(1, 1);

export function mesh(g, o, c, x, y, z, sx = 1, sy = 1, sz = 1, angle = 0, glowOrOpts = 0) {
  const m = new T.Mesh(o, mat(c, glowOrOpts));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.y = angle;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

const box = (g, c, x, y, z, w, h, d, a = 0, opts = 0) => mesh(g, B, c, x, y, z, w, h, d, a, opts);
const slab = (g, c, x, y, z, w, h, d, opts = 0) => mesh(g, C, c, x, y, z, w, h, d, 0, opts);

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
  const { glow = 0, kind = 'foliage', wind = 0, vertexColors = false, castShadow = true } = opts;
  const mOpts = { kind, glow, vertexColors, flatShading: kind === 'crystal' || kind === 'ice' || kind === 'foliage' };
  let material = mat(0xffffff, mOpts);
  if (wind > 0) {
    material = material.clone();
    applyWindShader(material, wind);
  }
  const m = new T.InstancedMesh(geo, material, seq.length);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  const q = new T.Object3D();
  const col = new T.Color();
  for (let i = 0; i < seq.length; i++) {
    const [x, y, z, w, h, d, a, c, tilt = 0] = seq[i];
    q.position.set(x, y, z);
    q.scale.set(w, h, d);
    q.rotation.set(0, a, tilt);
    q.updateMatrix();
    m.setMatrixAt(i, q.matrix);
    m.setColorAt(i, col.setHex(c));
  }
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  g.add(m);
  return m;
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
  const count = l === 0 ? 185 : 145;

  for (let k = 0; k < count; k++) {
    const x = x0 + (rand() - 0.5) * (l === 0 ? 144 : 114);
    const z = z0 + (rand() - 0.5) * (l === 0 ? 140 : 110);
    if ((l === 0 && zone(x, z) !== i) || dist(x, z, x0, z0) < 16 || (l === 2 && dist(x, z, 0, 0) > 52)) continue;
    if (l === 1 && (dist(x, z, -12, 29) < 11 || dist(x, z, 12, 29) < 11 || (Math.abs(x) < 7 && z > -18 && z < 34))) continue;
    if (l === 0 && (Math.abs(x - x0) < 2.4 || Math.abs(z - z0) < 3.0)) continue;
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

  // Dense wind-swaying grass tufts & wildflowers
  if (l === 0 && [0, 1, 3, 6, 7, 8].includes(i)) {
    const fine = [];
    const blossoms = [];
    const nFine = i === 0 ? 1500 : 750;
    for (let j = 0; j < nFine; j++) {
      const X = x0 + (rand() - 0.5) * 130;
      const Z = z0 + (rand() - 0.5) * 122;
      const d = dist(X, Z, x0, z0);
      if (d < 8.6 || Math.abs(X - x0) < 2.1 || Math.abs(Z - z0) < 2.1 || zone(X, Z, 0) !== i) continue;
      const Y = ground(X, Z);
      const dim = 0.28 + rand() * 0.54;
      const ang = rand() * 6.28;
      const c = palette[j % 4];
      fine.push([X, Y, Z, 0.54 + rand() * 0.32, dim, 0.54 + rand() * 0.32, ang, c]);
      if (j % 11 === 0) {
        blossoms.push([X, Y + dim * 0.68, Z, 0.11, 0.09, 0.11, ang, i === 3 ? 0x78ecb7 : i === 7 ? 0xef9e50 : 0xf4de9c]);
      }
    }
    if (fine.length) batch(g, GRASS_TUFT, fine, { kind: 'foliage', vertexColors: true, wind: 0.18, castShadow: false });
    if (blossoms.length) batch(g, S, blossoms, { kind: 'foliage', glow: i === 3 ? 0.45 : 0.15, castShadow: false });
  }

  // #8 Vale Sungrain crop rows replacing flat brown boards
  if (i === 0) {
    const wheat = [];
    for (const [cx, cz] of [[-21, -13], [27, 18], [21, -30]]) {
      for (let row = 0; row < 6; row++) {
        const x = cx + row * 1.8;
        for (let seg = 0; seg < 6; seg++) {
          const z = cz + seg * 2.7;
          const gy = ground(x, z);
          box(g, seg % 2 ? 0x6e5b3f : 0x625036, x, gy + 0.06, z, 0.95, 0.18, 2.75, 0, { kind: 'sandstone' });
          for (let sIdx = -1; sIdx <= 1; sIdx++) {
            const wx = x + (rand() - 0.5) * 0.45;
            const wz = z + sIdx * 0.85 + (rand() - 0.5) * 0.35;
            wheat.push([wx, ground(wx, wz) + 0.12, wz, 0.95, 0.95 + rand() * 0.32, 0.95, rand() * 6.28, sIdx === 0 ? 0xdfb958 : 0xcfa442]);
          }
        }
      }
    }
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
        mesh(g, CRYSTAL_CLUSTERS[k % CRYSTAL_CLUSTERS.length], palette[k % 4], X, Y, Z, s * 0.95, s * 2.2, s * 0.95, th, { kind: 'crystal', glow: 0.32, vertexColors: true });
      } else {
        mesh(g, ROCKS[k % ROCKS.length], palette[k % 4], X, Y + s * 0.6, Z, s * 1.1, s * 1.75, s * 0.85, th, { kind: i === 2 ? 'ice' : 'obsidian', vertexColors: true });
      }
    }
  }

  if (trunks.length) batch(g, FLARED_TRUNK, trunks, { kind: 'bark', vertexColors: true });
  if (mangroves.length) batch(g, MANGROVE_ROOTS, mangroves, { kind: 'bark', vertexColors: true });
  if (pines.length) batch(g, PINE_TIER, pines, { kind: 'foliage', vertexColors: true, wind: 0.08 });
  if (canopies.length) batch(g, CANOPY_CLUMP, canopies, { kind: 'foliage', vertexColors: true, wind: 0.09 });
  if (cacti.length) batch(g, CACTUS_GEO, cacti, { kind: 'foliage', vertexColors: true });
  if (rocks.length) batch(g, ROCKS[0], rocks, { kind: i === 2 ? 'ice' : i === 4 ? 'obsidian' : 'stone', vertexColors: true });
  if (crystals.length) batch(g, CRYSTAL_CLUSTERS[0], crystals, { kind: i === 2 ? 'ice' : 'crystal', glow: i === 5 ? 0.55 : i === 4 ? 0.85 : 0.25, vertexColors: true });
  if (grass.length) batch(g, GRASS_TUFT, grass, { kind: 'foliage', vertexColors: true, wind: 0.18, castShadow: false });
}

export function landscape(g, l) {
  if (l === 0) {
    buildSurfaceTerrain(g);
    buildHorizon(g);
    buildMist(g);
    distantLods = buildDistantLODs(g);
  } else if (l === 1) {
    // Crystal Deep subterranean cavern
    const geo = new T.PlaneGeometry(135, 135, 48, 48);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i), l));
    geo.computeVertexNormals();
    const fl = new T.Mesh(geo, mat(0x363154, { kind: 'obsidian', repeat: [14, 14] }));
    fl.receiveShadow = true;
    g.add(fl);
    const rand = rng(740);
    for (let j = 0; j < 36; j++) {
      const a = j * 0.174, d = 62 + rand() * 10;
      const rx = Math.cos(a) * d, rz = Math.sin(a) * d;
      mesh(g, ROCKS[j % ROCKS.length], 0x29233d, rx, 7, rz, 7 + rand() * 3, 28 + rand() * 12, 10, a, { kind: 'obsidian', vertexColors: true });
      mesh(g, ROCKS[(j + 1) % ROCKS.length], 0x363052, rx * 0.78, 26 + rand() * 4, rz * 0.78, 17, 7, 15, a, { kind: 'obsidian', vertexColors: true });
      if (j % 4 === 0) {
        mesh(g, CRYSTAL_CLUSTERS[j % CRYSTAL_CLUSTERS.length], j % 8 === 0 ? 0x79d8d0 : 0xa77ef0, rx * 0.84, 0.2, rz * 0.84, 3.2, 7.5, 3.2, a, { kind: 'crystal', glow: 0.65, vertexColors: true });
        addGlowHalo(g, 0x9c91ff, rx * 0.84, 4.5, rz * 0.84, 6.0, 0.35, glowSprites);
      }
    }
    lightAnchors.push({ x: -16, y: 5, z: 24, color: 0x79d8d0, intensity: 14, distance: 34, l: 1, i: 5 });
    lightAnchors.push({ x: 16, y: 5, z: 24, color: 0xad9cff, intensity: 14, distance: 34, l: 1, i: 5 });
  } else if (l === 2) {
    // Astral Reach floating islands & celestial stone spans
    for (const [x, z, w] of [[0, 0, 34], [48, 0, 18], [-43, 0, 18], [0, 54, 15], [0, -50, 11], [46, -44, 11]]) {
      slab(g, 0x625383, x, -0.55, z, w, 1, w * 0.88, { kind: 'stone', repeat: [Math.round(w / 4), Math.round(w / 4)] });
      const m = mesh(g, ROCKS[0], 0x36304f, x, -7.5, z, w * 0.75, 11, w * 0.7, 0, { kind: 'obsidian', vertexColors: true });
      m.rotation.x = Math.PI;
    }
    for (const [x, z, w, d] of [[35, 0, 25, 4], [-33, 0, 25, 4], [0, 38, 4, 31], [0, -36, 4, 20]]) {
      box(g, 0x8e7ca8, x, -0.08, z, w, 0.52, d, 0, { kind: 'stone', repeat: [Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(d / 3))] });
      if (w > d) {
        for (const qz of [-1.88, 1.88]) box(g, 0xe8c4ff, x, 0.24, z + qz, w, 0.1, 0.16, 0, { kind: 'bronze', glow: 0.35 });
      } else {
        for (const qx of [-1.88, 1.88]) box(g, 0xe8c4ff, x + qx, 0.24, z, 0.16, 0.1, d, 0, { kind: 'bronze', glow: 0.35 });
      }
    }
    const rand = rng(1131);
    for (let j = 0; j < 65; j++) {
      const a = rand() * 6.28, b = rand() * 6.28, rad = 92 + rand() * 68;
      mesh(g, CRYSTAL_CLUSTERS[j % CRYSTAL_CLUSTERS.length], j % 4 === 0 ? 0xffcfab : 0xa9a0ff, Math.cos(a) * rad, Math.sin(b) * 70, Math.sin(a) * rad, 0.42 + rand() * 0.65, 0.75, 0.42, a, { kind: 'crystal', glow: 0.9, vertexColors: true });
    }
  } else {
    buildInterior(g, l - 3, lightAnchors, glowSprites);
  }
}
