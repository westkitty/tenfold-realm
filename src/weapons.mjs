import * as T from 'three';
import { SPELLS } from './world.mjs';
import { mat } from './textures.mjs';
import { makeCrystalShaftGeo } from './geometries.mjs';

function makeSwordBladeGeo(width = 0.068, length = 0.78) {
  // Beveled 4-sided diamond cross-section sword blade tapering to a crisp tip
  const g = new T.ConeGeometry(width, length, 4, 2);
  g.rotateY(Math.PI / 4);
  g.scale(1.15, 1, 0.34);
  return g;
}

export function createViewmodel(camera) {
  const root = new T.Group();
  camera.add(root);

  const rightHand = new T.Group();
  rightHand.position.set(0.37, -0.34, -0.68);
  root.add(rightHand);

  const leftHand = new T.Group();
  leftHand.position.set(-0.44, -0.36, -0.68);
  leftHand.scale.setScalar(0.56);
  root.add(leftHand);

  const addM = (parent, geo, c, opts, px = 0, py = 0, pz = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat(c, opts));
    m.position.set(px, py, pz);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // 1. Ironblade — Beveled steel blade, central fuller, flared bronze crossguard, leather grip & pommel
  const ironblade = new T.Group();
  rightHand.add(ironblade);
  addM(ironblade, makeSwordBladeGeo(0.068, 0.78), 0xa8b4b8, { kind: 'steel', roughness: 0.28, metalness: 0.85 }, 0, 0.22, 0);
  // Central dark fuller rib
  addM(ironblade, new T.BoxGeometry(0.018, 0.48, 0.032), 0x4b5359, { kind: 'steel', roughness: 0.45 }, 0, 0.14, 0);
  // Flared bronze crossguard
  addM(ironblade, new T.BoxGeometry(0.32, 0.045, 0.075), 0xb8894d, { kind: 'bronze' }, 0, -0.17, 0);
  addM(ironblade, new T.ConeGeometry(0.036, 0.08, 6), 0xc99c5e, { kind: 'bronze' }, -0.18, -0.16, 0, 1, 1, 1, 0, 0, Math.PI / 2);
  addM(ironblade, new T.ConeGeometry(0.036, 0.08, 6), 0xc99c5e, { kind: 'bronze' }, 0.18, -0.16, 0, 1, 1, 1, 0, 0, -Math.PI / 2);
  // Leather-wrapped grip + faceted pommel
  addM(ironblade, new T.CylinderGeometry(0.034, 0.031, 0.25, 8), 0x4b3326, { kind: 'wood' }, 0, -0.31, 0);
  addM(ironblade, new T.IcosahedronGeometry(0.056, 0), 0xc49454, { kind: 'bronze' }, 0, -0.46, 0, 1.1, 0.85, 0.9);

  // 2. Forgeblade — Wider dark-iron broadblade with glowing ember veins & horned brass guard
  const forgeblade = new T.Group();
  rightHand.add(forgeblade);
  addM(forgeblade, makeSwordBladeGeo(0.088, 0.84), 0x5c5358, { kind: 'steel', roughness: 0.24, metalness: 0.9 }, 0, 0.24, 0);
  addM(forgeblade, new T.BoxGeometry(0.024, 0.54, 0.038), 0xff7b38, { kind: 'crystal', glow: 1.4 }, 0, 0.14, 0);
  addM(forgeblade, new T.BoxGeometry(0.36, 0.055, 0.085), 0xd49b4e, { kind: 'bronze' }, 0, -0.17, 0);
  addM(forgeblade, new T.CylinderGeometry(0.036, 0.033, 0.26, 8), 0x3b2420, { kind: 'wood' }, 0, -0.32, 0);
  addM(forgeblade, new T.IcosahedronGeometry(0.058, 0), 0xff7538, { kind: 'crystal', glow: 1.1 }, 0, -0.47, 0);

  // 3. Hunting Bow — Laminated recurve limbs, horn tips, taut string & nocked arrow
  const bow = new T.Group();
  rightHand.add(bow);
  const limb = addM(bow, new T.TorusGeometry(0.42, 0.028, 7, 24, Math.PI * 1.24), 0x8e5c34, { kind: 'wood' }, 0, 0, 0, 1, 1, 1, 0, 0, -Math.PI * 0.62);
  limb.rotation.z = -Math.PI * 0.62;
  // Leather grip sleeve
  addM(bow, new T.CylinderGeometry(0.036, 0.036, 0.16, 8), 0x452d20, { kind: 'fabric' }, 0.41, 0, 0);
  // Horn nock tips
  addM(bow, new T.ConeGeometry(0.026, 0.09, 6), 0xdfd0b4, { kind: 'stone' }, -0.17, 0.41, 0, 1, 1, 1, 0, 0, 0.55);
  addM(bow, new T.ConeGeometry(0.026, 0.09, 6), 0xdfd0b4, { kind: 'stone' }, -0.17, -0.41, 0, 1, 1, 1, 0, 0, 2.58);
  const bowString = addM(bow, new T.BoxGeometry(0.008, 0.78, 0.008), 0xf0d6b2, { kind: 'fabric' }, -0.16, 0, 0);
  // Nocked arrow along local forward (-Z / +X tilt)
  const arrow = new T.Group();
  arrow.position.set(0.14, 0.02, -0.02);
  arrow.rotation.set(Math.PI / 2, 0, 0);
  bow.add(arrow);
  addM(arrow, new T.CylinderGeometry(0.01, 0.01, 0.66, 5), 0xa88255, { kind: 'wood' }, 0, 0, 0);
  addM(arrow, new T.ConeGeometry(0.024, 0.09, 4), 0xc5ced2, { kind: 'steel' }, 0, -0.35, 0, 1, 1, 1, Math.PI);
  addM(arrow, new T.BoxGeometry(0.055, 0.11, 0.005), 0xd8624b, { kind: 'fabric' }, 0, 0.27, 0);

  // 4. Left-hand Compact Engraved Bronze Astrolabe Sigil (tucked at lower-left)
  const spellRing = new T.Group();
  leftHand.add(spellRing);
  spellRing.add(
    new T.Mesh(
      new T.TorusGeometry(0.088, 0.009, 7, 26),
      mat(0xc99c58, { kind: 'bronze', glow: 0.25 })
    )
  );
  const innerGimbal = new T.Mesh(
    new T.TorusGeometry(0.062, 0.006, 6, 20),
    mat(0xd8b16e, { kind: 'bronze', glow: 0.2 })
  );
  innerGimbal.rotation.y = Math.PI / 3;
  spellRing.add(innerGimbal);

  const spellCrystal = new T.Mesh(
    makeCrystalShaftGeo(6, 0.62, 0.08),
    new T.MeshLambertMaterial({
      color: 0xff906b,
      emissive: 0xff906b,
      emissiveIntensity: 0.55,
      flatShading: true,
    })
  );
  spellCrystal.scale.set(0.062, 0.088, 0.062);
  spellCrystal.position.set(0, 0, 0);
  leftHand.add(spellCrystal);

  return {
    root,
    rightHand,
    leftHand,
    ironblade,
    forgeblade,
    bow,
    bowString,
    arrow,
    spellRing,
    innerGimbal,
    spellCrystal,
    lastSpell: -1,
    castFlare: 0,
  };
}

export function updateViewmodel(vm, opts, dt, elapsed) {
  const { visible, equipIndex, spellIndex, guard, flash, walkBeat, moving, quiet } = opts;
  vm.root.visible = visible;
  if (!visible) return;

  vm.bow.visible = equipIndex === 1;
  vm.ironblade.visible = equipIndex === 0;
  vm.forgeblade.visible = equipIndex === 2;

  if (vm.lastSpell !== spellIndex) {
    vm.lastSpell = spellIndex;
    vm.castFlare = Math.max(vm.castFlare, 0.72);
    vm.spellCrystal.material.color.set(SPELLS[spellIndex][1]);
    vm.spellCrystal.material.emissive.set(SPELLS[spellIndex][1]);
  }

  const bobX = quiet ? 0 : Math.cos(walkBeat * 1.15) * (moving ? 0.014 : 0.002);
  const bobY = quiet ? 0 : Math.abs(Math.sin(walkBeat * 1.15)) * (moving ? 0.018 : 0.004) + Math.sin(elapsed * 1.8) * 0.004;

  // Right-hand weapon pose (diagonal slash / bow draw recoil / shield guard)
  const swing = flash > 0 ? Math.sin((flash / 0.38) * Math.PI) : 0;
  if (equipIndex === 1) {
    vm.rightHand.position.set((guard ? 0.24 : 0.36) + bobX, -0.30 + bobY, -0.66 + swing * 0.06);
    vm.rightHand.rotation.set(0.06 - swing * 0.18, 0.24, -0.18 + (guard ? 0.35 : 0));
    vm.arrow.position.z = -0.02 + swing * 0.14;
    vm.bowString.position.x = -0.16 + swing * 0.04;
  } else {
    vm.rightHand.position.set((guard ? 0.24 : 0.38) + bobX - swing * 0.14, -0.29 + bobY + swing * 0.12, -0.68 - swing * 0.12);
    vm.rightHand.rotation.set(-0.14 + swing * 1.05, 0.14 - swing * 0.45, -0.34 - swing * 0.72 + (guard ? 0.58 : 0));
  }

  // Left-hand astrolabe sigil hidden when idle (prevents HUD overlap), lifts cleanly on cast/switch
  vm.castFlare = Math.max(0, vm.castFlare - dt * 2.5);
  const flare = vm.castFlare;
  vm.leftHand.visible = flare > 0.015;
  vm.leftHand.position.set(-0.38 + flare * 0.04 - bobX * 0.4, -0.34 + flare * 0.17 + bobY * 0.6, -0.68 - flare * 0.06);
  vm.leftHand.scale.setScalar(0.48 + flare * 0.24);
  vm.spellRing.rotation.z = quiet ? 0.2 : elapsed * (0.75 + flare * 4.5);
  vm.spellRing.rotation.x = 0.35 + Math.sin(elapsed * 1.3) * 0.12;
  vm.innerGimbal.rotation.x = quiet ? 0.4 : elapsed * (1.1 + flare * 3.8);
  vm.spellCrystal.rotation.y = quiet ? 0 : elapsed * (1.4 + flare * 6.5);
  vm.spellCrystal.material.emissiveIntensity = 0.48 + flare * 0.95;
}
