import * as T from 'three';
import { R, center, ground, riverX, rng } from './world.mjs';
import { MUSEUM_GEOS } from './museumModels.mjs';

const DUMMY = new T.Object3D();
const COL_TMP = new T.Color();
const NO_MERGE = 'noMerge';

function makeWingGeo(span, chord, sweep = 0.08) {
  const g = new T.BufferGeometry();
  const v = new Float32Array([
    0, 0, chord * 0.45,
    span, span * 0.42, -chord * sweep,
    0, 0, -chord * 0.55,
    0, 0, chord * 0.45,
    0, 0, -chord * 0.55,
    -span, span * 0.42, -chord * sweep,
  ]);
  g.setAttribute('position', new T.BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

function makeFishGeo() {
  const g = new T.BufferGeometry();
  const v = new Float32Array([
    // diamond body + tail fin (Z forward = +)
    0, 0, 0.24,  -0.065, 0.045, 0.02,  0.065, 0.045, 0.02,
    0, 0, 0.24,  0.065, -0.045, 0.02, -0.065, -0.045, 0.02,
    -0.065, 0.045, 0.02, 0, 0, -0.18, 0.065, 0.045, 0.02,
    0.065, -0.045, 0.02, 0, 0, -0.18, -0.065, -0.045, 0.02,
    0, 0, -0.16,  0, 0.085, -0.32,  0, -0.085, -0.32,
  ]);
  g.setAttribute('position', new T.BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

function buildSeaTurtleRig() {
  const grp = new T.Group();
  const shellMat = new T.MeshLambertMaterial({ color: 0x3b6e52 });
  const bellyMat = new T.MeshLambertMaterial({ color: 0xc2b27c });
  const skinMat = new T.MeshLambertMaterial({ color: 0x4b8764 });

  const carapace = new T.Mesh(new T.SphereGeometry(0.62, 10, 8), shellMat);
  carapace.scale.set(0.95, 0.42, 1.25);
  carapace.position.y = 0.08;
  const rim = new T.Mesh(new T.CylinderGeometry(0.6, 0.62, 0.14, 10), bellyMat);
  rim.scale.set(0.95, 1, 1.25);
  rim.position.y = -0.02;

  const head = new T.Mesh(new T.SphereGeometry(0.22, 8, 6), skinMat);
  head.scale.set(0.85, 0.78, 1.2);
  head.position.set(0, 0.04, 0.84);

  const flipGeo = new T.BoxGeometry(0.75, 0.07, 0.28);
  flipGeo.translate(0.36, 0, 0);
  const fL = new T.Mesh(flipGeo, skinMat);
  fL.position.set(0.42, -0.02, 0.34);
  const fR = new T.Mesh(flipGeo, skinMat);
  fR.scale.x = -1;
  fR.position.set(-0.42, -0.02, 0.34);

  const rearGeo = new T.BoxGeometry(0.4, 0.06, 0.2);
  const rL = new T.Mesh(rearGeo, skinMat);
  rL.position.set(0.34, -0.04, -0.58);
  rL.rotation.y = -0.45;
  const rR = new T.Mesh(rearGeo, skinMat);
  rR.position.set(-0.34, -0.04, -0.58);
  rR.rotation.y = 0.45;

  grp.add(carapace, rim, head, fL, fR, rL, rR);
  grp.userData[NO_MERGE] = true;
  return { grp, head, fL, fR };
}

function buildMantaRayRig(bodyHex = 0x264366, glowHex = 0x73e8ff) {
  const grp = new T.Group();
  const bodyMat = new T.MeshLambertMaterial({ color: bodyHex });
  const glowMat = new T.MeshBasicMaterial({ color: glowHex, side: T.DoubleSide });

  const core = new T.Mesh(new T.SphereGeometry(0.7, 10, 8), bodyMat);
  core.scale.set(1.15, 0.26, 1.75);

  const wingGeo = new T.ConeGeometry(1.15, 2.35, 4);
  wingGeo.rotateZ(-Math.PI / 2);
  wingGeo.scale(1, 0.09, 0.72);
  wingGeo.translate(1.15, 0, 0);

  const wL = new T.Mesh(wingGeo, bodyMat);
  wL.position.set(0.42, 0, -0.05);
  const wR = new T.Mesh(wingGeo, bodyMat);
  wR.scale.x = -1;
  wR.position.set(-0.42, 0, -0.05);

  const stripGeo = new T.BoxGeometry(1.6, 0.04, 0.14);
  stripGeo.translate(0.95, 0.06, -0.05);
  const sL = new T.Mesh(stripGeo, glowMat);
  wL.add(sL);
  const sR = new T.Mesh(stripGeo, glowMat);
  wR.add(sR);

  const tail = new T.Mesh(new T.CylinderGeometry(0.05, 0.01, 2.1, 5), glowMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0, -1.95);

  grp.add(core, wL, wR, tail);
  grp.userData[NO_MERGE] = true;
  return { grp, wL, wR, tail };
}

function buildBaleenWhaleRig(bodyHex = 0x274059, bellyHex = 0x8ea9c4, astralGlow = false) {
  const grp = new T.Group();
  const topMat = astralGlow
    ? new T.MeshBasicMaterial({ color: bodyHex })
    : new T.MeshLambertMaterial({ color: bodyHex });
  const bellyMat = astralGlow
    ? new T.MeshBasicMaterial({ color: bellyHex })
    : new T.MeshLambertMaterial({ color: bellyHex });

  const body = new T.Mesh(new T.SphereGeometry(1.15, 12, 9), topMat);
  body.scale.set(0.95, 0.85, 3.15);
  const belly = new T.Mesh(new T.SphereGeometry(1.02, 10, 7), bellyMat);
  belly.scale.set(0.86, 0.65, 2.8);
  belly.position.y = -0.28;

  const tailPivot = new T.Group();
  tailPivot.position.set(0, 0, -2.9);
  const peduncle = new T.Mesh(new T.CylinderGeometry(0.48, 0.24, 1.85, 8), topMat);
  peduncle.rotation.x = Math.PI / 2;
  peduncle.position.z = -0.9;
  const flukeGeo = new T.BoxGeometry(2.8, 0.12, 0.72);
  const fluke = new T.Mesh(flukeGeo, topMat);
  fluke.position.z = -1.8;
  tailPivot.add(peduncle, fluke);

  const finGeo = new T.BoxGeometry(1.9, 0.1, 0.55);
  finGeo.translate(0.95, 0, 0);
  const pL = new T.Mesh(finGeo, bellyMat);
  pL.position.set(0.82, -0.32, 0.65);
  pL.rotation.set(0, -0.35, -0.18);
  const pR = new T.Mesh(finGeo, bellyMat);
  pR.scale.x = -1;
  pR.position.set(-0.82, -0.32, 0.65);
  pR.rotation.set(0, 0.35, 0.18);

  grp.add(body, belly, tailPivot, pL, pR);
  grp.userData[NO_MERGE] = true;
  return { grp, tailPivot, pL, pR };
}

export class WildlifeSystem {
  constructor(scene) {
    this.layers = [new T.Group(), new T.Group(), new T.Group()];
    for (const lg of this.layers) {
      lg.userData[NO_MERGE] = true;
      scene.add(lg);
    }
    const rand = rng(9123);

    // 1. Instanced Butterflies (110 across Vale, Elderwood, Amberwood)
    this.butterflies = [];
    const bfCols = [0xffc857, 0xff8a7a, 0x9be7ff, 0xf2b5ff, 0xfaf089];
    const bfGeo = makeWingGeo(0.24, 0.18, 0.1);
    this.bfMesh = new T.InstancedMesh(
      bfGeo,
      new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
      110
    );
    this.bfMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.bfMesh.frustumCulled = false;
    this.bfMesh.userData[NO_MERGE] = true;
    const bfRegions = [0, 1, 7];
    for (let k = 0; k < 110; k++) {
      const reg = bfRegions[k % bfRegions.length];
      const [cx, cz] = center(reg);
      const ang = rand() * Math.PI * 2;
      const rad = 6 + rand() * 34;
      const hx = cx + Math.cos(ang) * rad;
      const hz = cz + Math.sin(ang) * rad;
      const hy = ground(hx, hz, 0) + 1.1 + rand() * 1.4;
      this.butterflies.push({
        hx, hy, hz,
        x: hx, y: hy, z: hz,
        phase: rand() * Math.PI * 2,
        speed: 0.9 + rand() * 0.6,
        flee: 0,
        fleeVx: 0,
        fleeVz: 0,
      });
      COL_TMP.setHex(bfCols[k % bfCols.length]);
      this.bfMesh.setColorAt(k, COL_TMP);
    }
    if (this.bfMesh.instanceColor) this.bfMesh.instanceColor.needsUpdate = true;
    this.layers[0].add(this.bfMesh);

    // 2. Instanced Soaring Birds (64 across surface sky regions)
    this.birds = [];
    const birdGeo = makeWingGeo(0.55, 0.24, 0.18);
    this.birdMesh = new T.InstancedMesh(
      birdGeo,
      new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
      64
    );
    this.birdMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.birdMesh.frustumCulled = false;
    this.birdMesh.userData[NO_MERGE] = true;
    const birdRegions = [0, 2, 6, 8];
    for (let k = 0; k < 64; k++) {
      const reg = birdRegions[k % birdRegions.length];
      const [cx, cz] = center(reg);
      const h0 = ground(cx, cz, 0);
      this.birds.push({
        cx: cx + (rand() - 0.5) * 28,
        cy: Math.max(h0 + 13, 14) + rand() * 14,
        cz: cz + (rand() - 0.5) * 28,
        rad: 15 + rand() * 24,
        rate: 0.22 + rand() * 0.24,
        phase: rand() * Math.PI * 2,
        scale: 0.78 + rand() * 0.45,
      });
      const col = reg === 6 ? 0xf2f6f9 : reg === 2 ? 0x627386 : 0x3b3332;
      COL_TMP.setHex(col);
      this.birdMesh.setColorAt(k, COL_TMP);
    }
    if (this.birdMesh.instanceColor) this.birdMesh.instanceColor.needsUpdate = true;
    this.layers[0].add(this.birdMesh);

    // 3. Instanced Fish Schools (80 across Vale pond, Atlas river, Mire, Coast bay)
    this.fish = [];
    const fishGeo = makeFishGeo();
    this.fishMesh = new T.InstancedMesh(
      fishGeo,
      new T.MeshLambertMaterial({ color: 0xffffff }),
      80
    );
    this.fishMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.fishMesh.frustumCulled = false;
    this.fishMesh.userData[NO_MERGE] = true;
    const [cx0, cz0] = center(0);
    const [cx3, cz3] = center(3);
    const [cx6, cz6] = center(6);
    const riverWy = (z) => {
      const rx = riverX(z);
      const bed = ground(rx, z, 0);
      const bankMin = Math.min(ground(rx - 8.5, z, 0), ground(rx + 8.5, z, 0));
      return Math.min(bed + 1.45, bankMin - 0.25);
    };
    const fishAnchors = [
      { x: cx0 + 31, z: cz0 - 22, r: 6.5, wy: ground(cx0 + 31, cz0 - 22, 0) + 0.34 }, // Vale pond
      { x: cx3 + 24, z: cz3 + 3, r: 10.5, wy: ground(cx3 + 24, cz3 + 3, 0) + 0.34 },  // Mire lagoon
      { x: cx6 + 57, z: cz6 + 9, r: 22.0, wy: ground(cx6 + 57, cz6 + 9, 0) + 0.34 },  // Coast bay
      { x: riverX(-45), z: -45, r: 2.6, wy: riverWy(-45) },
      { x: riverX(0), z: 0, r: 2.6, wy: riverWy(0) },
      { x: riverX(45), z: 45, r: 2.6, wy: riverWy(45) },
      { x: riverX(75), z: 75, r: 2.6, wy: riverWy(75) },
    ];
    const fishCols = [0xf29f4b, 0xe8d08e, 0x6eb5d8, 0x87c9a8, 0xffb36b];
    for (let k = 0; k < 80; k++) {
      const a = fishAnchors[k % fishAnchors.length];
      const rad = 1.1 + rand() * a.r;
      const spd = 0.55 + rand() * 0.75;
      this.fish.push({
        cx: a.x,
        cz: a.z,
        wy: a.wy,
        rad,
        spd,
        phase: rand() * Math.PI * 2,
        scale: 0.75 + rand() * 0.55,
      });
      COL_TMP.setHex(fishCols[k % fishCols.length]);
      this.fishMesh.setColorAt(k, COL_TMP);
    }
    if (this.fishMesh.instanceColor) this.fishMesh.instanceColor.needsUpdate = true;
    this.layers[0].add(this.fishMesh);

    // 4. GPU Fireflies (220 pulsing points across Vale, Elderwood, Mire, Ashfall, Amberwood)
    const ffCount = 220;
    const ffPos = new Float32Array(ffCount * 3);
    const ffPhase = new Float32Array(ffCount);
    const ffCol = new Float32Array(ffCount * 3);
    const ffRegions = [0, 1, 3, 4, 7];
    for (let k = 0; k < ffCount; k++) {
      const reg = ffRegions[k % ffRegions.length];
      const [cx, cz] = center(reg);
      const x = cx + (rand() - 0.5) * 78;
      const z = cz + (rand() - 0.5) * 78;
      ffPos[k * 3] = x;
      ffPos[k * 3 + 1] = ground(x, z, 0) + 0.65 + rand() * 2.8;
      ffPos[k * 3 + 2] = z;
      ffPhase[k] = rand() * 6.283;
      const hex = reg === 4 ? 0xff8b45 : reg === 3 ? 0x88ffd0 : reg === 7 ? 0xffbf5e : 0xd8ff78;
      COL_TMP.setHex(hex);
      ffCol[k * 3] = COL_TMP.r;
      ffCol[k * 3 + 1] = COL_TMP.g;
      ffCol[k * 3 + 2] = COL_TMP.b;
    }
    const ffGeo = new T.BufferGeometry();
    ffGeo.setAttribute('position', new T.BufferAttribute(ffPos, 3));
    ffGeo.setAttribute('aPhase', new T.BufferAttribute(ffPhase, 1));
    ffGeo.setAttribute('color', new T.BufferAttribute(ffCol, 3));
    this.fireflyUniforms = {
      uTime: { value: 0 },
      uStrength: { value: 0.7 },
    };
    const ffMat = new T.ShaderMaterial({
      uniforms: this.fireflyUniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
uniform float uTime, uStrength;
attribute float aPhase;
attribute vec3 color;
varying vec3 vColor;
varying float vPulse;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.7 + aPhase) * 0.55;
  p.y += sin(uTime * 1.15 + aPhase * 1.3) * 0.35;
  p.z += cos(uTime * 0.65 + aPhase) * 0.55;
  float blink = pow(max(0.0, sin(uTime * 1.9 + aPhase * 2.1)), 3.0);
  vColor = color;
  vPulse = (0.18 + 0.82 * blink) * uStrength;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(240.0 / max(1.0, -mv.z), 2.5, 15.0) * (0.65 + 0.5 * blink);
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: `
varying vec3 vColor;
varying float vPulse;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.05, d) * vPulse;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
}`,
    });
    const fireflies = new T.Points(ffGeo, ffMat);
    fireflies.frustumCulled = false;
    fireflies.userData[NO_MERGE] = true;
    this.layers[0].add(fireflies);

    // 5. Shooting stars (3 surface sky streaks + 3 Astral sky streaks)
    this.shooters = [];
    const streakGeo = new T.PlaneGeometry(0.18, 9.5);
    const streakMat0 = new T.MeshBasicMaterial({ color: 0xfff5d0, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    const streakMat2 = new T.MeshBasicMaterial({ color: 0xe6c8ff, transparent: true, opacity: 0.88, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    for (let k = 0; k < 6; k++) {
      const layerIdx = k < 3 ? 0 : 2;
      const mesh = new T.Mesh(streakGeo, layerIdx === 0 ? streakMat0 : streakMat2);
      mesh.rotation.z = 0.72 + (k % 3) * 0.25;
      mesh.rotation.x = 0.3;
      mesh.userData[NO_MERGE] = true;
      this.layers[layerIdx].add(mesh);
      this.shooters.push({ mesh, layerIdx, period: 7.5 + k * 2.1, offset: k * 2.7, az: k * 1.15 });
    }

    // 6. Articulated OpenLife Marine & Celestial Creatures (Sea Turtle, 2 Mantas, 2 Whales)
    // Surface Sea Turtle in Stormbreak Coast Cove
    const coastWaterY = ground(cx6 + 57, cz6 + 9, 0) + 0.34;
    this.turtle = buildSeaTurtleRig();
    this.turtle.cx = cx6 + 44;
    this.turtle.cz = cz6 + 12;
    this.turtle.cy = ground(cx6 + 57, cz6 + 9, 0) + 0.18;
    this.layers[0].add(this.turtle.grp);

    // Surface Coastal Baleen Whale offshore SE of Stormbreak Coast
    this.coastWhale = buildBaleenWhaleRig(0x28435a, 0x8ea9c4, false);
    this.coastWhale.grp.scale.setScalar(2.4);
    this.coastWhale.cx = cx6 + 70;
    this.coastWhale.cz = cz6 + 26;
    this.coastWhale.cy = coastWaterY - 0.29;
    this.layers[0].add(this.coastWhale.grp);

    // Crystal Deep (layer 1) Manta Ray gliding overhead
    const [cx5, cz5] = center(5);
    this.deepManta = buildMantaRayRig(0x203558, 0x6ef0ff);
    this.deepManta.grp.scale.setScalar(1.35);
    this.deepManta.cx = cx5;
    this.deepManta.cz = cz5;
    this.deepManta.cy = ground(cx5, cz5, 1) + 12.5;
    this.layers[1].add(this.deepManta.grp);

    // Astral Reach (layer 2) Manta Ray & Celestial Baleen Whale
    const [cx9, cz9] = center(9);
    this.astralManta = buildMantaRayRig(0x41296b, 0xff9ee8);
    this.astralManta.grp.scale.setScalar(1.65);
    this.astralManta.cx = cx9;
    this.astralManta.cz = cz9;
    this.astralManta.cy = ground(cx9, cz9, 2) + 14;
    this.layers[2].add(this.astralManta.grp);

    this.astralWhale = buildBaleenWhaleRig(0x463078, 0xc3a6ff, true);
    this.astralWhale.grp.scale.setScalar(2.8);
    this.astralWhale.cx = cx9;
    this.astralWhale.cz = cz9;
    this.astralWhale.cy = ground(cx9, cz9, 2) + 21;
    this.layers[2].add(this.astralWhale.grp);

    // 7. Museum of Me Raided Land Animals (Horses, Dogs, Cats)
    this.landAnimals = [];
    const animalMat = new T.MeshLambertMaterial({ vertexColors: true });
    const [cx7, cz7] = center(7);
    const [cx8, cz8] = center(8);
    const placements = [
      // Grazing/trotting Horses in Vale pastures & Amberwood
      { kind: 'horse', x: cx0 - 11, z: cz0 + 8, s: 1.42, rad: 3.6, spd: 0.42 },
      { kind: 'horse', x: cx0 - 22, z: cz0 - 10, s: 1.38, rad: 3.8, spd: 0.36 },
      { kind: 'horse', x: cx0 + 21, z: cz0 - 12, s: 1.45, rad: 4.2, spd: 0.48 },
      { kind: 'horse', x: cx7 - 16, z: cz7 + 14, s: 1.42, rad: 4.2, spd: 0.40 },
      // Village Dogs in Vale, Coast & Sands
      { kind: 'dog', x: cx0 + 11, z: cz0 + 10, s: 1.12, rad: 2.6, spd: 0.85 },
      { kind: 'dog', x: cx6 - 24, z: cz6 + 29, s: 1.12, rad: 2.8, spd: 0.90 },
      { kind: 'dog', x: cx8 - 25, z: cz8 + 26, s: 1.08, rad: 2.6, spd: 0.80 },
      // Village Cats in Vale, Coast & Sands
      { kind: 'cat', x: cx0 - 25, z: cz0 + 25, s: 0.92, rad: 2.1, spd: 0.65 },
      { kind: 'cat', x: cx6 - 32, z: cz6 + 24, s: 0.92, rad: 1.8, spd: 0.60 },
      { kind: 'cat', x: cx8 - 31, z: cz8 + 29, s: 0.92, rad: 2.2, spd: 0.68 },
    ];
    for (let k = 0; k < placements.length; k++) {
      const p = placements[k];
      const geo = MUSEUM_GEOS[p.kind];
      if (!geo) continue;
      const mesh = new T.Mesh(geo, animalMat);
      mesh.scale.setScalar(p.s);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData[NO_MERGE] = true;
      this.layers[0].add(mesh);
      this.landAnimals.push({
        mesh,
        kind: p.kind,
        cx: p.x,
        cz: p.z,
        s: p.s,
        rad: p.rad,
        spd: p.spd,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  update(layer, elapsed, dt, playerPos, quiet, skyState = 0.5) {
    for (let l = 0; l < 3; l++) {
      this.layers[l].visible = l === layer && !quiet;
    }
    if (quiet || layer > 2) return;

    const px = playerPos.x, pz = playerPos.z;

    if (layer === 0) {
      // Update Butterflies with player-startle scatter
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        const dx = b.x - px, dz = b.z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 < 16 && b.flee <= 0.1) {
          const inv = 1 / Math.max(0.4, Math.sqrt(d2));
          b.flee = 1.6;
          b.fleeVx = dx * inv * 3.8;
          b.fleeVz = dz * inv * 3.8;
        }
        if (b.flee > 0) {
          b.flee = Math.max(0, b.flee - dt);
          b.x += b.fleeVx * dt;
          b.z += b.fleeVz * dt;
          b.y = b.hy + Math.sin(elapsed * 5 + b.phase) * 0.4 + b.flee * 0.8;
        } else {
          const a = elapsed * b.speed + b.phase;
          const tx = b.hx + Math.sin(a) * 2.1;
          const tz = b.hz + Math.cos(a * 0.8) * 2.1;
          b.x += (tx - b.x) * Math.min(1, dt * 2.5);
          b.z += (tz - b.z) * Math.min(1, dt * 2.5);
          b.y = b.hy + Math.sin(elapsed * 2.8 + b.phase) * 0.35;
        }
        const flap = Math.sin(elapsed * 16 + b.phase) * 1.15;
        DUMMY.position.set(b.x, b.y, b.z);
        DUMMY.rotation.set(0, elapsed * 1.5 + b.phase, 0);
        DUMMY.scale.set(0.85, Math.abs(flap) < 0.08 ? 0.08 : flap, 0.85);
        DUMMY.updateMatrix();
        this.bfMesh.setMatrixAt(i, DUMMY.matrix);
      }
      this.bfMesh.instanceMatrix.needsUpdate = true;

      // Update Soaring Birds
      for (let i = 0; i < this.birds.length; i++) {
        const br = this.birds[i];
        const a = elapsed * br.rate + br.phase;
        const nx = br.cx + Math.cos(a) * br.rad;
        const nz = br.cz + Math.sin(a) * br.rad;
        const ny = br.cy + Math.sin(elapsed * 0.7 + br.phase) * 1.3;
        const glideCycle = Math.sin(elapsed * 0.65 + br.phase);
        const flap = glideCycle > 0.15 ? 0.25 : Math.sin(elapsed * 8.2 + br.phase) * 1.05;
        DUMMY.position.set(nx, ny, nz);
        DUMMY.rotation.set(0.08, -a, Math.sin(elapsed * 0.9 + br.phase) * 0.18);
        DUMMY.scale.set(br.scale, br.scale * (Math.abs(flap) < 0.08 ? 0.08 : flap), br.scale);
        DUMMY.updateMatrix();
        this.birdMesh.setMatrixAt(i, DUMMY.matrix);
      }
      this.birdMesh.instanceMatrix.needsUpdate = true;

      // Update Burst-Coast Fish
      for (let i = 0; i < this.fish.length; i++) {
        const f = this.fish[i];
        const a = elapsed * f.spd + f.phase + Math.sin(elapsed * 2.2 + f.phase) * 0.18;
        const fx = f.cx + Math.cos(a) * f.rad;
        const fz = f.cz + Math.sin(a) * f.rad;
        const fy = f.wy - 0.16 + Math.sin(elapsed * 2.5 + f.phase) * 0.05;
        DUMMY.position.set(fx, fy, fz);
        DUMMY.rotation.set(0, -a, Math.sin(elapsed * 9 + f.phase) * 0.08);
        DUMMY.scale.setScalar(f.scale);
        DUMMY.updateMatrix();
        this.fishMesh.setMatrixAt(i, DUMMY.matrix);
      }
      this.fishMesh.instanceMatrix.needsUpdate = true;

      // Update Fireflies
      this.fireflyUniforms.uTime.value = elapsed;
      this.fireflyUniforms.uStrength.value = 0.42 + (1 - Math.abs(skyState - 0.5) * 1.2) * 0.55;

      // Sea Turtle in Coast cove
      const ta = elapsed * 0.26;
      const tx = this.turtle.cx + Math.cos(ta) * 8.5;
      const tz = this.turtle.cz + Math.sin(ta) * 6.5;
      this.turtle.grp.position.set(tx, this.turtle.cy + Math.sin(elapsed * 1.2) * 0.08, tz);
      this.turtle.grp.rotation.y = -ta;
      this.turtle.fL.rotation.z = Math.sin(elapsed * 2.8) * 0.42;
      this.turtle.fR.rotation.z = -Math.sin(elapsed * 2.8) * 0.42;
      this.turtle.head.rotation.x = Math.sin(elapsed * 1.6) * 0.12;

      // Coastal Baleen Whale
      const wa = elapsed * 0.095;
      const wx = this.coastWhale.cx + Math.cos(wa) * 26;
      const wz = this.coastWhale.cz + Math.sin(wa) * 22;
      this.coastWhale.grp.position.set(wx, this.coastWhale.cy + Math.sin(elapsed * 0.42) * 0.85, wz);
      this.coastWhale.grp.rotation.y = -wa;
      this.coastWhale.tailPivot.rotation.x = Math.sin(elapsed * 1.45) * 0.28;
      this.coastWhale.pL.rotation.z = -0.18 + Math.sin(elapsed * 1.1) * 0.12;
      this.coastWhale.pR.rotation.z = 0.18 - Math.sin(elapsed * 1.1) * 0.12;

      // Land Animals (Horses, Dogs, Cats)
      for (let i = 0; i < this.landAnimals.length; i++) {
        const la = this.landAnimals[i];
        const dx = la.cx - px, dz = la.cz - pz;
        if (dx * dx + dz * dz > 14400) continue; // skip far animations (>120m)
        const a = elapsed * la.spd + la.phase;
        const ax = la.cx + Math.cos(a) * la.rad;
        const az = la.cz + Math.sin(a * 0.7) * la.rad;
        const ay = ground(ax, az, 0);
        const hop = Math.abs(Math.sin(elapsed * (la.kind === 'horse' ? 4.2 : 6.4) + la.phase)) * (la.kind === 'horse' ? 0.08 : 0.06);
        la.mesh.position.set(ax, ay + hop, az);
        const vx = -Math.sin(a) * la.spd;
        const vz = Math.cos(a * 0.7) * 0.7 * la.spd;
        la.mesh.rotation.y = Math.atan2(vx, vz);
      }
    } else if (layer === 1) {
      const ma = elapsed * 0.22;
      this.deepManta.grp.position.set(
        this.deepManta.cx + Math.cos(ma) * 19,
        this.deepManta.cy + Math.sin(elapsed * 0.8) * 1.6,
        this.deepManta.cz + Math.sin(ma) * 19
      );
      this.deepManta.grp.rotation.y = -ma;
      const mf = Math.sin(elapsed * 2.1) * 0.34;
      this.deepManta.wL.rotation.z = mf;
      this.deepManta.wR.rotation.z = -mf;
      this.deepManta.tail.rotation.y = Math.sin(elapsed * 2.1 - 0.8) * 0.22;
    } else if (layer === 2) {
      const ma = elapsed * 0.28;
      this.astralManta.grp.position.set(
        this.astralManta.cx + Math.cos(ma) * 26,
        this.astralManta.cy + Math.sin(elapsed * 0.9) * 2.2,
        this.astralManta.cz + Math.sin(ma) * 26
      );
      this.astralManta.grp.rotation.y = -ma;
      const mf = Math.sin(elapsed * 2.4) * 0.38;
      this.astralManta.wL.rotation.z = mf;
      this.astralManta.wR.rotation.z = -mf;

      const wa = elapsed * 0.11;
      this.astralWhale.grp.position.set(
        this.astralWhale.cx + Math.cos(wa) * 38,
        this.astralWhale.cy + Math.sin(elapsed * 0.55) * 3.2,
        this.astralWhale.cz + Math.sin(wa) * 38
      );
      this.astralWhale.grp.rotation.y = -wa;
      this.astralWhale.tailPivot.rotation.x = Math.sin(elapsed * 1.35) * 0.3;
    }

    // Shooting stars (surface twilight/night or Astral layer 2)
    for (let i = 0; i < this.shooters.length; i++) {
      const s = this.shooters[i];
      if (s.layerIdx !== layer) continue;
      const tMod = ((elapsed + s.offset) % s.period) / 1.15;
      if (tMod < 1.0 && (layer === 2 || skyState < 0.72)) {
        s.mesh.visible = true;
        const p = tMod;
        s.mesh.position.set(
          px + Math.cos(s.az) * 145 - p * 38,
          playerPos.y + 82 - p * 26,
          pz + Math.sin(s.az) * 145 + p * 22
        );
        s.mesh.lookAt(px, playerPos.y + 50, pz);
        s.mesh.rotateZ(0.85);
        s.mesh.material.opacity = Math.sin(p * Math.PI) * 0.85;
      } else {
        s.mesh.visible = false;
      }
    }
  }
}
