import * as T from 'three';
import { R } from './world.mjs';
import { mat } from './textures.mjs';
import { makeCrystalShaftGeo, makeContactShadow } from './geometries.mjs';

const BOX = new T.BoxGeometry(1, 1, 1);
const CYL = new T.CylinderGeometry(0.72, 1, 1, 8);
const SPH = new T.IcosahedronGeometry(1, 1);
const CONE = new T.ConeGeometry(1, 1, 8);
const TORUS = new T.TorusGeometry(1, 0.08, 7, 28);
const SHARD = makeCrystalShaftGeo(6, 0.68, 0.08);

function addPart(parent, geo, c, opts, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  const k = opts?.kind;
  const lambert = opts?.lambert ?? (k === 'fabric' || k === 'wood' || k === 'stone' || k === 'sandstone');
  const m = new T.Mesh(geo, mat(c, { ...opts, lambert }));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const SKIN_TONES = [0xd29c72, 0x9d6856, 0xe2bc95, 0xa87950];

// #11 Expressive occupation NPCs
export function buildNPC(g, x, y, z, i) {
  const a = new T.Group();
  a.position.set(x, y, z);
  a.scale.setScalar(0.82);
  a.userData.noMerge = true;
  g.add(a);
  a.add(makeContactShadow(0.68, 0.45));

  const accent = R[i].accent;
  const tunics = [0x9c6848, 0x3b6852, 0x45608a, 0x3b6e66, 0x5c3638, 0x4e437a, 0x2f4d66, 0xa65a38, 0xc29258, 0x5c4f8e];
  const aprons = [0xe4d5b7, 0x6f533c, 0xcbd9de, 0x2c4b47, 0x3d2824, 0x7a6eb8, 0xc5aa76, 0xd8a862, 0x8f4738, 0xbab0ea];
  const cloth = tunics[i % 10];
  const trim = aprons[i % 10];
  const skin = SKIN_TONES[i % 4];

  // Legs
  const legs = [-0.16, 0.16].map((qx) => {
    const leg = new T.Group();
    leg.position.set(qx, 0.74, 0);
    addPart(leg, CYL, 0x353740, { kind: 'fabric' }, 0, -0.34, 0, 0.16, 0.68, 0.17);
    addPart(leg, BOX, 0x262123, { kind: 'wood' }, 0, -0.68, 0.06, 0.22, 0.14, 0.34);
    a.add(leg);
    return leg;
  });

  // Torso + belt + coat/apron + cloak
  const torso = new T.Group();
  torso.position.set(0, 1.12, 0);
  a.add(torso);
  addPart(torso, CYL, cloth, { kind: 'fabric' }, 0, 0, 0, 0.36, 0.74, 0.25);
  addPart(torso, BOX, trim, { kind: 'fabric' }, 0, -0.1, 0.14, 0.42, 0.54, 0.14);
  addPart(torso, BOX, 0x3b2c25, { kind: 'wood' }, 0, -0.16, 0, 0.66, 0.1, 0.46);
  // Cloak / shoulders
  addPart(torso, BOX, cloth, { kind: 'fabric' }, 0, 0.04, -0.18, 0.62, 0.72, 0.12, 0.12, 0, 0);
  addPart(torso, BOX, trim, { kind: 'fabric' }, 0, 0.33, 0, 0.74, 0.12, 0.42);

  // Head + eyes + occupation headwear
  const head = new T.Group();
  head.position.set(0, 1.76, 0);
  a.add(head);
  addPart(head, SPH, skin, { kind: 'fabric', roughness: 0.76 }, 0, 0, 0, 0.23, 0.27, 0.23);
  for (const qx of [-0.078, 0.078]) {
    addPart(head, BOX, 0x241d1e, { kind: 'obsidian' }, qx, 0.03, 0.2, 0.045, 0.035, 0.04);
  }

  // Distinct headwear per NPC
  if (i === 0) {
    // Mara: warm miller headscarf + bun
    addPart(head, SPH, 0xead8b5, { kind: 'fabric' }, 0, 0.14, -0.02, 0.25, 0.16, 0.25);
    addPart(head, SPH, 0x5c4232, { kind: 'fabric' }, 0, 0.1, -0.22, 0.1, 0.1, 0.1);
  } else if (i === 1 || i === 2) {
    // Halen / Iona: pointed hood & fur collar
    addPart(head, CONE, cloth, { kind: 'fabric' }, 0, 0.24, -0.03, 0.3, 0.38, 0.3, -0.22, 0, 0);
    if (i === 2) addPart(head, CYL, 0xe8eff2, { kind: 'fabric' }, 0, -0.18, 0, 0.29, 0.14, 0.29);
  } else if (i === 3 || i === 7) {
    // Nemi / Yara: wide woven reed/straw brimmed hat
    addPart(head, CYL, i === 7 ? 0xd9b36c : 0x586958, { kind: 'fabric' }, 0, 0.16, 0, 0.56, 0.05, 0.56);
    addPart(head, CONE, i === 7 ? 0xc6964e : 0x455645, { kind: 'fabric' }, 0, 0.32, 0, 0.3, 0.28, 0.3);
  } else if (i === 4) {
    // Borun: bald/brow + brass smelter goggles
    addPart(head, BOX, 0x4d352d, { kind: 'wood' }, 0, 0.12, 0.01, 0.48, 0.08, 0.46);
    for (const qx of [-0.09, 0.09]) addPart(head, CYL, 0xd8a862, { kind: 'bronze', glow: 0.2 }, qx, 0.13, 0.22, 0.07, 0.06, 0.07, Math.PI / 2);
  } else if (i === 5 || i === 9) {
    // Serit / Pell: crystalline or astrolabe collar crown
    addPart(head, TORUS, accent, { kind: 'bronze', glow: 0.35 }, 0, 0.22, 0, 0.32, 0.32, 0.32, Math.PI / 2 - 0.2);
  } else if (i === 6) {
    // Captain Rhea: tricorne hat
    addPart(head, CYL, 0x263442, { kind: 'fabric' }, 0, 0.2, 0, 0.44, 0.14, 0.42);
    addPart(head, BOX, 0xd4b272, { kind: 'bronze' }, 0, 0.22, 0.22, 0.36, 0.04, 0.06);
  } else if (i === 8) {
    // Azim: draped desert turban + tail
    addPart(head, SPH, 0xe8d5b0, { kind: 'fabric' }, 0, 0.15, 0, 0.3, 0.2, 0.3);
    addPart(head, BOX, 0xc77e4c, { kind: 'fabric' }, 0.16, -0.02, -0.1, 0.1, 0.32, 0.14);
  }

  // Arms + Job Prop
  const arms = [-0.42, 0.42].map((qx, idx) => {
    const arm = new T.Group();
    arm.position.set(qx, 1.38, 0);
    addPart(arm, CYL, cloth, { kind: 'fabric' }, 0, -0.24, 0, 0.12, 0.48, 0.12);
    addPart(arm, SPH, skin, { kind: 'fabric' }, 0, -0.5, 0.02, 0.08, 0.09, 0.08);
    if (idx === 1) {
      if (i === 0 || i === 5 || i === 8 || i === 9) {
        // Ledger / Scroll / Slate
        addPart(arm, BOX, i === 9 ? 0x3b3552 : 0x8f6642, { kind: 'wood' }, 0, -0.46, 0.22, 0.24, 0.06, 0.32, 0.4);
        addPart(arm, BOX, 0xf2e4c4, { kind: 'fabric', glow: i === 9 ? 0.35 : 0 }, 0, -0.44, 0.22, 0.2, 0.03, 0.26, 0.4);
      } else if (i === 2 || i === 6) {
        // Brass spyglass
        addPart(arm, CYL, 0xd2a45c, { kind: 'bronze' }, 0, -0.48, 0.25, 0.055, 0.44, 0.055, Math.PI / 2.2);
      } else if (i === 3) {
        // Glowing marsh lantern
        addPart(arm, CYL, 0x3c4a46, { kind: 'bronze' }, 0, -0.62, 0.22, 0.12, 0.2, 0.12);
        addPart(arm, SPH, 0x9bffc2, { kind: 'crystal', glow: 1.1 }, 0, -0.62, 0.22, 0.08, 0.1, 0.08);
      } else if (i === 1 || i === 4 || i === 7) {
        // Carver mallet / Smith hammer / Garden shears
        addPart(arm, CYL, 0x5d4332, { kind: 'wood' }, 0, -0.46, 0.2, 0.035, 0.48, 0.035, Math.PI / 2.4);
        addPart(arm, BOX, i === 4 ? 0x625e68 : 0xb88b58, { kind: 'steel' }, 0, -0.38, 0.4, 0.18, 0.12, 0.12);
      }
    }
    a.add(arm);
    return arm;
  });

  a.userData.parts = { legs, arms, head, torso };
  a.userData.prevPos = [x, z];
  return a;
}

export function animateNPC(o, dt, elapsed, px, pz) {
  const m = o.mesh;
  if (!m) return;
  const [ox, oz] = m.userData.prevPos || [o.x, o.z];
  const vx = o.x - ox;
  const vz = o.z - oz;
  m.userData.prevPos = [o.x, o.z];

  const speed = Math.hypot(vx, vz) / Math.max(dt, 0.001);
  const dPlayer = Math.hypot(px - o.x, pz - o.z);
  let targetYaw = m.rotation.y;
  if (dPlayer < 7.5) {
    targetYaw = Math.atan2(px - o.x, pz - o.z);
  } else if (speed > 0.05) {
    targetYaw = Math.atan2(vx, vz);
  }
  // Shortest-angle lerp
  const diff = Math.atan2(Math.sin(targetYaw - m.rotation.y), Math.cos(targetYaw - m.rotation.y));
  m.rotation.y += diff * Math.min(1, dt * 6);

  const p = m.userData.parts;
  if (!p) return;
  const stride = Math.min(1, speed * 0.45);
  const swing = Math.sin(elapsed * 4.2 + o.i) * 0.34 * stride;
  p.legs[0].rotation.x = swing;
  p.legs[1].rotation.x = -swing;
  p.arms[0].rotation.x = -swing * 0.7;
  p.arms[1].rotation.x = swing * 0.45 - (dPlayer < 7.5 ? 0.25 : 0);
  p.head.rotation.y = dPlayer < 12 && dPlayer >= 7.5 ? Math.sin(elapsed * 0.8 + o.i) * 0.22 : 0;
  p.torso.position.y = 1.12 + Math.abs(Math.sin(elapsed * 4.2 + o.i)) * 0.03 * stride;
}

export function buildAmbientVillager(g, x, y, z, i, seed = 0) {
  const a = new T.Group();
  a.position.set(x, y, z);
  a.rotation.y = (seed * 2.13 + i * 0.7) % (Math.PI * 2);
  a.scale.setScalar(0.82);
  g.add(a);

  const tunics = [0x8e6146, 0x3b6852, 0x45608a, 0x4d6b5e, 0x5c3638, 0x4e437a, 0x35536c, 0x9c5a38, 0xb8894e, 0x5c4f8e];
  const aprons = [0xdfd0b4, 0xcab596, 0xbdcbd0, 0x8fa698, 0xa86b58, 0xb8afdf, 0xd4be92, 0xe3b875, 0x9e5241, 0xc8bfec];
  const cloth = tunics[(i + seed) % tunics.length];
  const trim = aprons[(i + seed * 3) % aprons.length];
  const skin = SKIN_TONES[(i + seed) % SKIN_TONES.length];

  const put = (geo, c, kind, sx, sy, sz, px, py, pz, rx = 0, ry = 0, rz = 0, shadow = false) => {
    const m = new T.Mesh(geo, mat(c, { kind, lambert: true }));
    m.position.set(px, py, pz);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = shadow;
    m.receiveShadow = true;
    a.add(m);
  };

  put(CYL, 0x353740, 'fabric', 0.16, 0.7, 0.17, -0.15, 0.35, 0);
  put(CYL, 0x353740, 'fabric', 0.16, 0.7, 0.17, 0.15, 0.35, 0);
  put(CYL, cloth, 'fabric', 0.35, 0.74, 0.25, 0, 1.1, 0, 0, 0, 0, true);
  put(BOX, trim, 'fabric', 0.4, 0.52, 0.12, 0, 1.0, 0.14);
  put(SPH, skin, 'fabric', 0.22, 0.26, 0.22, 0, 1.74, 0);
  if (seed % 3 === 0) {
    put(CYL, trim, 'fabric', 0.52, 0.05, 0.52, 0, 1.9, 0);
    put(CONE, cloth, 'fabric', 0.28, 0.24, 0.28, 0, 2.04, 0);
  } else if (seed % 3 === 1) {
    put(SPH, trim, 'fabric', 0.24, 0.16, 0.24, 0, 1.88, -0.02);
  }
  put(CYL, cloth, 'fabric', 0.12, 0.48, 0.12, -0.4, 1.18, 0, 0, 0, 0.12);
  put(CYL, cloth, 'fabric', 0.12, 0.48, 0.12, 0.4, 1.18, 0, 0.35, 0, -0.12);
  if (seed % 4 === 0) {
    put(BOX, 0x8f6642, 'wood', 0.26, 0.22, 0.26, 0.34, 0.96, 0.24);
  } else if (seed % 4 === 1) {
    put(CYL, 0x7a5436, 'wood', 0.035, 0.95, 0.035, 0.42, 0.92, 0.15, 0.15);
  }
  return a;
}

// #10 Bespoke Bosses & Regional Creature Archetypes
export function buildEnemy(g, x, y, z, i, isBoss = false) {
  const a = new T.Group();
  a.position.set(x, y, z);
  a.userData.noMerge = true;
  g.add(a);
  a.add(makeContactShadow(isBoss ? 1.45 : 0.75, isBoss ? 0.62 : 0.48));

  const accent = R[i].accent;
  let parts = null;

  if (isBoss && i === 4) {
    // Foundry Warden: Iron-basalt furnace automaton with molten chest grate & giant forge hammer
    const legs = [-0.38, 0.38].map((qx) => {
      const leg = new T.Group(); leg.position.set(qx, 1.05, 0);
      addPart(leg, CYL, 0x3b3136, { kind: 'steel' }, 0, -0.5, 0, 0.32, 1.0, 0.36);
      addPart(leg, BOX, 0x2a2227, { kind: 'stone' }, 0, -0.98, 0.1, 0.42, 0.22, 0.56);
      a.add(leg); return leg;
    });
    const torso = new T.Group(); torso.position.set(0, 1.78, 0); a.add(torso);
    addPart(torso, BOX, 0x43353a, { kind: 'steel' }, 0, 0, 0, 1.38, 1.32, 0.96);
    // Glowing molten furnace core behind vertical grate bars
    addPart(torso, SPH, 0xff7030, { kind: 'crystal', glow: 1.6 }, 0, 0.04, 0.36, 0.36, 0.38, 0.22);
    for (const bx of [-0.22, 0, 0.22]) addPart(torso, BOX, 0x292124, { kind: 'steel' }, bx, 0.04, 0.5, 0.07, 0.72, 0.08);
    // Pauldrons & vents
    for (const q of [-1, 1]) {
      addPart(torso, SPH, 0x5c423f, { kind: 'bronze' }, q * 0.88, 0.46, 0, 0.46, 0.38, 0.46);
      addPart(torso, CYL, 0x382b2d, { kind: 'steel' }, q * 0.68, 0.82, -0.15, 0.16, 0.45, 0.16, 0, 0, q * -0.2);
    }
    const head = new T.Group(); head.position.set(0, 2.75, 0); a.add(head);
    addPart(head, CYL, 0x3e3236, { kind: 'steel' }, 0, 0, 0, 0.34, 0.44, 0.34);
    addPart(head, BOX, 0xff9d42, { kind: 'crystal', glow: 1.5 }, 0, 0.04, 0.28, 0.36, 0.09, 0.08);
    for (const q of [-1, 1]) addPart(head, CONE, 0x705849, { kind: 'bronze' }, q * 0.34, 0.26, 0, 0.12, 0.48, 0.12, 0, 0, q * -0.42);
    const arms = [-0.95, 0.95].map((qx, idx) => {
      const arm = new T.Group(); arm.position.set(qx, 2.15, 0);
      addPart(arm, CYL, 0x4b3b3d, { kind: 'steel' }, 0, -0.5, 0, 0.24, 0.95, 0.24);
      if (idx === 1) {
        addPart(arm, CYL, 0x5c3f2e, { kind: 'wood' }, 0, -0.92, 0.48, 0.07, 1.55, 0.07, Math.PI / 2);
        addPart(arm, BOX, 0x50454a, { kind: 'steel' }, 0, -0.92, 1.15, 0.46, 0.56, 0.46);
        addPart(arm, BOX, 0xff7538, { kind: 'crystal', glow: 1.4 }, 0, -0.92, 1.15, 0.5, 0.2, 0.24);
      }
      a.add(arm); return arm;
    });
    parts = { archetype: 'warden', legs, arms, head, torso };
  } else if (isBoss && i === 5) {
    // Harmonic Bailiff: Levitating crystalline tuning-fork archon with orbiting shard paddles
    const body = new T.Group(); body.position.set(0, 1.75, 0); a.add(body);
    addPart(body, SHARD, 0x8d7eff, { kind: 'crystal', glow: 0.75 }, 0, -0.45, 0, 0.72, 1.85, 0.72);
    // Twin vertical tuning-fork prongs
    for (const q of [-1, 1]) {
      addPart(body, BOX, 0xd8c3ff, { kind: 'bronze', glow: 0.25 }, q * 0.72, 0.45, 0, 0.14, 1.75, 0.16, 0, 0, q * -0.08);
      addPart(body, SHARD, 0x79d8d0, { kind: 'crystal', glow: 0.9 }, q * 0.78, 1.38, 0, 0.18, 0.45, 0.18);
    }
    const halo = addPart(body, TORUS, 0xdcc4ff, { kind: 'bronze', glow: 0.5 }, 0, 1.15, 0, 0.85, 0.85, 0.85, Math.PI / 2.6, 0, 0);
    const orbit = new T.Group(); body.add(orbit);
    for (let k = 0; k < 4; k++) {
      const th = (k * Math.PI) / 2;
      addPart(orbit, SHARD, k % 2 ? 0x79d8d0 : 0xad9cff, { kind: 'crystal', glow: 0.8 }, Math.cos(th) * 1.25, -0.25, Math.sin(th) * 1.25, 0.24, 0.72, 0.24, 0.2, th, 0);
    }
    const arms = [-0.7, 0.7].map((qx) => {
      const arm = new T.Group(); arm.position.set(qx, 0.35, 0);
      addPart(arm, SHARD, 0x9b8cf0, { kind: 'crystal', glow: 0.6 }, 0, -0.2, 0.2, 0.2, 0.6, 0.2, 0.9);
      body.add(arm); return arm;
    });
    parts = { archetype: 'bailiff', body, halo, orbit, arms, legs: [] };
  } else if (isBoss && i === 8) {
    // Dune Regent: Tall sandstone-and-bronze colossus with broad shield & curved khopesh
    const legs = [-0.32, 0.32].map((qx) => {
      const leg = new T.Group(); leg.position.set(qx, 0.98, 0);
      addPart(leg, CYL, 0x614b3e, { kind: 'sandstone' }, 0, -0.48, 0, 0.26, 0.96, 0.28);
      addPart(leg, BOX, 0xa87e4c, { kind: 'bronze' }, 0, -0.92, 0.08, 0.32, 0.16, 0.44);
      a.add(leg); return leg;
    });
    const torso = new T.Group(); torso.position.set(0, 1.65, 0); a.add(torso);
    addPart(torso, CYL, 0xc79963, { kind: 'sandstone' }, 0, 0, 0, 0.76, 1.25, 0.46);
    addPart(torso, BOX, 0xd8a85c, { kind: 'bronze' }, 0, 0.25, 0, 1.22, 0.32, 0.56);
    addPart(torso, BOX, 0x9c4635, { kind: 'fabric' }, 0, -0.1, -0.26, 0.9, 1.35, 0.12, 0.1);
    const head = new T.Group(); head.position.set(0, 2.55, 0); a.add(head);
    addPart(head, CYL, 0xd9ad62, { kind: 'bronze' }, 0, 0.08, 0, 0.34, 0.55, 0.34);
    addPart(head, BOX, 0x73f5e0, { kind: 'crystal', glow: 1.4 }, 0, 0.04, 0.26, 0.3, 0.07, 0.08);
    addPart(head, BOX, 0xe8c57c, { kind: 'bronze' }, 0, 0.46, 0, 0.62, 0.16, 0.18);
    const arms = [-0.74, 0.74].map((qx, idx) => {
      const arm = new T.Group(); arm.position.set(qx, 2.02, 0);
      addPart(arm, CYL, 0xb88b55, { kind: 'bronze' }, 0, -0.42, 0, 0.2, 0.84, 0.2);
      if (idx === 0) {
        // Broad bronze shield on left arm
        addPart(arm, BOX, 0xcaa05c, { kind: 'bronze' }, -0.14, -0.52, 0.32, 0.14, 1.42, 0.96);
        addPart(arm, SPH, 0x79e6d8, { kind: 'crystal', glow: 0.9 }, -0.22, -0.52, 0.32, 0.1, 0.28, 0.28);
      } else {
        // Curved khopesh
        addPart(arm, BOX, 0xe3cf9e, { kind: 'steel' }, 0, -0.78, 0.42, 0.07, 0.16, 1.05, -0.22);
        addPart(arm, BOX, 0xe3cf9e, { kind: 'steel' }, 0, -0.72, 0.95, 0.07, 0.34, 0.42, 0.4);
      }
      a.add(arm); return arm;
    });
    parts = { archetype: 'regent', legs, arms, head, torso };
  } else if (isBoss && i === 9) {
    // Keeper of the First Chord: Towering celestial astrolabe-mantled guardian
    const body = new T.Group(); body.position.set(0, 1.9, 0); a.add(body);
    addPart(body, CYL, 0x2b2442, { kind: 'obsidian' }, 0, -0.2, 0, 0.72, 1.85, 0.56);
    addPart(body, SPH, 0xf7d0ff, { kind: 'crystal', glow: 1.4 }, 0, 0.15, 0.18, 0.34, 0.42, 0.34);
    for (const bx of [-0.22, -0.08, 0.08, 0.22]) {
      addPart(body, CYL, 0xf2d39c, { kind: 'bronze', glow: 0.7 }, bx, 0.15, 0.42, 0.025, 0.92, 0.025);
    }
    const rings = [0, 1, 2].map((k) =>
      addPart(body, TORUS, k === 1 ? 0xf1bbe7 : 0xe3bf82, { kind: 'bronze', glow: 0.6 }, 0, 0.35, 0, 1.15 + k * 0.3, 1.15 + k * 0.3, 1.15 + k * 0.3, 0.5 + k * 0.6, k * 0.8, 0)
    );
    const head = new T.Group(); head.position.set(0, 1.15, 0); body.add(head);
    addPart(head, SHARD, 0x352c54, { kind: 'obsidian' }, 0, -0.2, 0, 0.48, 0.88, 0.48);
    addPart(head, SPH, 0xffe4b8, { kind: 'crystal', glow: 1.5 }, 0, 0.12, 0.22, 0.14, 0.09, 0.09);
    const arms = [-0.88, 0.88].map((qx) => {
      const arm = new T.Group(); arm.position.set(qx, 0.5, 0);
      addPart(arm, BOX, 0xd8b97c, { kind: 'bronze', glow: 0.3 }, 0, -0.45, 0.2, 0.12, 1.35, 0.12, 0.3);
      addPart(arm, SPH, 0xf1bbe7, { kind: 'crystal', glow: 1.2 }, 0, 0.22, 0.42, 0.14, 0.14, 0.14);
      body.add(arm); return arm;
    });
    parts = { archetype: 'keeper', body, rings, arms, head, legs: [] };
  } else if (i === 1) {
    // Barkbound Sentinel: gnarled mossy treant
    const legs = [-0.24, 0.24].map((qx) => {
      const leg = new T.Group(); leg.position.set(qx, 0.85, 0);
      addPart(leg, CYL, 0x4b3b2c, { kind: 'bark' }, 0, -0.42, 0, 0.2, 0.85, 0.22);
      a.add(leg); return leg;
    });
    const torso = new T.Group(); torso.position.set(0, 1.35, 0); a.add(torso);
    addPart(torso, CYL, 0x544233, { kind: 'bark' }, 0, 0, 0, 0.48, 1.1, 0.42);
    addPart(torso, SPH, 0x3f6e4b, { kind: 'foliage' }, 0, 0.55, -0.05, 0.58, 0.45, 0.54);
    addPart(torso, SPH, 0x95d99b, { kind: 'crystal', glow: 1.2 }, 0, 0.12, 0.34, 0.14, 0.16, 0.12);
    const head = new T.Group(); head.position.set(0, 2.08, 0.08); a.add(head);
    addPart(head, CYL, 0x4a392b, { kind: 'bark' }, 0, 0, 0, 0.28, 0.42, 0.28);
    for (const qx of [-0.09, 0.09]) addPart(head, SPH, 0xc8ff8c, { kind: 'crystal', glow: 1.4 }, qx, 0.04, 0.22, 0.045, 0.035, 0.04);
    const arms = [-0.56, 0.56].map((qx, idx) => {
      const arm = new T.Group(); arm.position.set(qx, 1.62, 0);
      addPart(arm, CYL, 0x524030, { kind: 'bark' }, 0, -0.35, 0, 0.15, 0.78, 0.15);
      if (idx === 1) addPart(arm, CYL, 0x3b6346, { kind: 'bark' }, 0, -0.68, 0.2, 0.22, 0.5, 0.22, 0.8);
      a.add(arm); return arm;
    });
    parts = { archetype: 'humanoid', legs, arms, head, torso };
  } else if (i === 2) {
    // Rime Ram: quadruped frost beast with spiral ice horns
    const torso = new T.Group(); torso.position.set(0, 0.95, 0); a.add(torso);
    addPart(torso, BOX, 0xa8c2cf, { kind: 'fabric' }, 0, 0, 0, 0.76, 0.68, 1.38);
    addPart(torso, SPH, 0xdbe9ef, { kind: 'ice' }, 0, 0.18, 0.36, 0.48, 0.44, 0.52);
    const head = new T.Group(); head.position.set(0, 1.24, 0.84); a.add(head);
    addPart(head, BOX, 0x8ea9ba, { kind: 'stone' }, 0, 0, 0.14, 0.38, 0.34, 0.5);
    for (const qx of [-0.12, 0.12]) addPart(head, SPH, 0x7ff5ff, { kind: 'crystal', glow: 1.4 }, qx, 0.06, 0.34, 0.045, 0.04, 0.04);
    for (const q of [-1, 1]) {
      addPart(head, TORUS, 0x9ae8f5, { kind: 'ice', glow: 0.35 }, q * 0.28, 0.22, -0.05, 0.26, 0.26, 0.26, 0.2, q * 0.45, 0);
    }
    const legCoords = [[-0.28, 0.68, 0.45], [0.28, 0.68, 0.45], [-0.28, 0.68, -0.45], [0.28, 0.68, -0.45]];
    const legs = legCoords.map(([lx, ly, lz]) => {
      const leg = new T.Group(); leg.position.set(lx, ly, lz);
      addPart(leg, CYL, 0x6f8fa3, { kind: 'stone' }, 0, -0.34, 0, 0.14, 0.68, 0.14);
      a.add(leg); return leg;
    });
    parts = { archetype: 'quad', legs, head, torso, arms: [] };
  } else if (i === 3 || i === 6) {
    // Fen Lantern / Brine Wisp: floating lantern-cage / sea-glass spirit
    const body = new T.Group(); body.position.set(0, 1.48, 0); a.add(body);
    addPart(body, SPH, accent, { kind: 'crystal', glow: 1.3 }, 0, 0, 0, 0.32, 0.42, 0.32);
    const ring1 = addPart(body, TORUS, i === 3 ? 0x3b4d44 : 0x4b7478, { kind: 'bronze' }, 0, 0, 0, 0.52, 0.52, 0.52, 0.4, 0, 0);
    const ring2 = addPart(body, TORUS, i === 3 ? 0x527a66 : 0x8de9e5, { kind: 'bronze', glow: 0.3 }, 0, 0, 0, 0.68, 0.68, 0.68, -0.6, 0.7, 0);
    for (let k = 0; k < 4; k++) {
      const th = (k * Math.PI) / 2;
      addPart(body, CONE, i === 3 ? 0x2f5e4d : 0x3f6f72, { kind: 'foliage' }, Math.cos(th) * 0.25, -0.58, Math.sin(th) * 0.25, 0.09, 0.58, 0.09, Math.PI, 0, 0);
    }
    parts = { archetype: 'wisp', body, ring1, ring2, arms: [], legs: [] };
  } else if (i === 7) {
    // Orchard Custodian: autumn-cloaked lantern guardian with bronze halberd
    const legs = [-0.18, 0.18].map((qx) => {
      const leg = new T.Group(); leg.position.set(qx, 0.76, 0);
      addPart(leg, CYL, 0x3e322e, { kind: 'wood' }, 0, -0.38, 0, 0.16, 0.76, 0.16);
      a.add(leg); return leg;
    });
    const torso = new T.Group(); torso.position.set(0, 1.24, 0); a.add(torso);
    addPart(torso, CONE, 0x9c482c, { kind: 'fabric' }, 0, -0.05, 0, 0.58, 1.12, 0.54);
    addPart(torso, BOX, 0xd49652, { kind: 'bronze' }, 0, 0.38, 0, 0.8, 0.16, 0.42);
    const head = new T.Group(); head.position.set(0, 1.98, 0); a.add(head);
    addPart(head, CYL, 0x4f3d36, { kind: 'bronze' }, 0, 0.04, 0, 0.24, 0.38, 0.24);
    addPart(head, SPH, 0xffc068, { kind: 'crystal', glow: 1.4 }, 0, 0.02, 0.08, 0.16, 0.2, 0.16);
    const arms = [-0.46, 0.46].map((qx, idx) => {
      const arm = new T.Group(); arm.position.set(qx, 1.52, 0);
      addPart(arm, CYL, 0x803e28, { kind: 'fabric' }, 0, -0.28, 0, 0.13, 0.56, 0.13);
      if (idx === 1) {
        addPart(arm, CYL, 0x5c3c28, { kind: 'wood' }, 0, -0.3, 0.3, 0.04, 1.6, 0.04, 0.25);
        addPart(arm, BOX, 0xd8a85e, { kind: 'bronze' }, 0, 0.45, 0.5, 0.05, 0.42, 0.24);
      }
      a.add(arm); return arm;
    });
    parts = { archetype: 'humanoid', legs, arms, head, torso };
  } else if (i === 4) {
    // Cinderling: cracked volcanic magma imp
    const legs = [-0.17, 0.17].map((qx) => {
      const leg = new T.Group(); leg.position.set(qx, 0.62, 0);
      addPart(leg, CYL, 0x3a2a2d, { kind: 'obsidian' }, 0, -0.31, 0, 0.15, 0.62, 0.16);
      a.add(leg); return leg;
    });
    const torso = new T.Group(); torso.position.set(0, 1.0, 0); a.add(torso);
    addPart(torso, SPH, 0x3b2a2d, { kind: 'obsidian' }, 0, 0, 0, 0.42, 0.46, 0.34);
    addPart(torso, SPH, 0xff6b35, { kind: 'crystal', glow: 1.5 }, 0, 0.04, 0.22, 0.2, 0.22, 0.15);
    const head = new T.Group(); head.position.set(0, 1.55, 0.06); a.add(head);
    addPart(head, SPH, 0x3b2a2d, { kind: 'obsidian' }, 0, 0, 0, 0.25, 0.24, 0.25);
    for (const qx of [-0.08, 0.08]) addPart(head, SPH, 0xffae4a, { kind: 'crystal', glow: 1.5 }, qx, 0.03, 0.2, 0.04, 0.035, 0.04);
    const arms = [-0.42, 0.42].map((qx) => {
      const arm = new T.Group(); arm.position.set(qx, 1.24, 0);
      addPart(arm, CYL, 0x453134, { kind: 'obsidian' }, 0, -0.24, 0, 0.12, 0.5, 0.12);
      addPart(arm, SPH, 0xff7038, { kind: 'crystal', glow: 1.1 }, 0, -0.5, 0.04, 0.11, 0.11, 0.11);
      a.add(arm); return arm;
    });
    parts = { archetype: 'humanoid', legs, arms, head, torso };
  } else {
    // Silt Archer (Sunken Sands): hooded desert archer
    const legs = [-0.17, 0.17].map((qx) => {
      const leg = new T.Group(); leg.position.set(qx, 0.75, 0);
      addPart(leg, CYL, 0x4f3e32, { kind: 'fabric' }, 0, -0.37, 0, 0.15, 0.75, 0.16);
      a.add(leg); return leg;
    });
    const torso = new T.Group(); torso.position.set(0, 1.16, 0); a.add(torso);
    addPart(torso, CYL, 0xc79258, { kind: 'fabric' }, 0, 0, 0, 0.38, 0.78, 0.26);
    addPart(torso, BOX, 0x873c32, { kind: 'fabric' }, 0, 0.22, 0, 0.66, 0.2, 0.42);
    const head = new T.Group(); head.position.set(0, 1.8, 0); a.add(head);
    addPart(head, CONE, 0xb8844c, { kind: 'fabric' }, 0, 0.1, -0.02, 0.34, 0.52, 0.34, -0.2);
    for (const qx of [-0.075, 0.075]) addPart(head, SPH, 0xffd584, { kind: 'crystal', glow: 1.4 }, qx, 0.02, 0.21, 0.036, 0.028, 0.03);
    const arms = [-0.42, 0.42].map((qx, idx) => {
      const arm = new T.Group(); arm.position.set(qx, 1.4, 0);
      addPart(arm, CYL, 0xb8844c, { kind: 'fabric' }, 0, -0.24, 0, 0.12, 0.48, 0.12);
      if (idx === 0) addPart(arm, TORUS, 0x7d4c2c, { kind: 'wood' }, 0, -0.32, 0.34, 0.34, 0.34, 0.34, 0, Math.PI / 2, 0);
      a.add(arm); return arm;
    });
    parts = { archetype: 'humanoid', legs, arms, head, torso };
  }

  a.userData.parts = parts;
  return a;
}

export function animateEnemy(o, elapsed, px, pz) {
  const m = o.mesh;
  m.rotation.y = Math.atan2(px - o.x, pz - o.z);
  const p = m.userData.parts;
  if (!p) return;
  const windPose = o.wind > 0;
  const t = elapsed;

  if (p.archetype === 'bailiff') {
    p.body.position.y = 1.75 + Math.sin(t * 2.2) * 0.18;
    p.halo.rotation.z = t * 1.1;
    p.orbit.rotation.y = t * (windPose ? 3.2 : 1.3);
    p.arms[0].rotation.x = windPose ? -1.1 : -0.3 + Math.sin(t * 2.4) * 0.2;
    p.arms[1].rotation.x = windPose ? -1.1 : -0.3 - Math.sin(t * 2.4) * 0.2;
  } else if (p.archetype === 'keeper') {
    p.body.position.y = 1.9 + Math.sin(t * 1.9) * 0.16;
    p.rings[0].rotation.y = t * 0.8;
    p.rings[1].rotation.x = t * 1.1;
    p.rings[2].rotation.z = -t * 0.9;
    p.arms[0].rotation.x = windPose ? -1.25 : -0.25 + Math.sin(t * 2) * 0.2;
    p.arms[1].rotation.x = windPose ? -1.25 : -0.25 - Math.sin(t * 2) * 0.2;
  } else if (p.archetype === 'wisp') {
    p.body.position.y = 1.48 + Math.sin(t * 3.1 + o.i) * 0.22;
    p.ring1.rotation.y = t * 1.8;
    p.ring2.rotation.x = -t * 1.4;
    p.ring2.rotation.z = t * 0.9;
  } else if (p.archetype === 'quad') {
    const trot = Math.sin(t * 7.2) * 0.32;
    p.legs[0].rotation.x = trot;
    p.legs[3].rotation.x = trot;
    p.legs[1].rotation.x = -trot;
    p.legs[2].rotation.x = -trot;
    p.head.rotation.x = windPose ? 0.38 : Math.sin(t * 2.2) * 0.08;
  } else {
    // warden, regent, humanoid
    if (p.arms && p.arms.length >= 2) {
      p.arms[1].rotation.x = windPose ? -1.25 : -0.28 + Math.sin(t * 3.1) * 0.2;
      p.arms[0].rotation.x = windPose && p.archetype === 'regent' ? -0.65 : -0.18 - Math.sin(t * 3.1) * 0.15;
    }
    if (p.legs && p.legs.length >= 2) {
      const stride = windPose ? 0 : Math.sin(t * 6.0) * 0.22;
      p.legs[0].rotation.x = stride;
      p.legs[1].rotation.x = -stride;
    }
  }
}
