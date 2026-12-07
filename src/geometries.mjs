import * as T from 'three';
import { contactShadowTex } from './textures.mjs';

export const windUniforms = { uWindTime: { value: 0 }, uWindAmp: { value: 1 } };

export function applyWindShader(material, strength = 0.16) {
  material.customProgramCacheKey = () => `tf-wind-${strength}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.uniforms.uWindAmp = windUniforms.uWindAmp;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uWindTime;\nuniform float uWindAmp;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float tfH = max(0.0, transformed.y);
  vec2 tfSeed = vec2(0.0);
  #ifdef USE_INSTANCING
    tfSeed = instanceMatrix[3].xz;
  #else
    tfSeed = modelMatrix[3].xz;
  #endif
  float tfP = uWindTime * 2.05 + tfSeed.x * 0.29 + tfSeed.y * 0.37 + transformed.x * 0.9;
  float tfS = (sin(tfP) * 0.68 + cos(tfP * 1.57 + 1.1) * 0.32) * uWindAmp * ${strength.toFixed(4)} * min(tfH, 1.4);
  transformed.x += tfS;
  transformed.z += tfS * 0.52;
}`
      );
  };
  return material;
}

export function mergeGeos(geos) {
  const prepped = geos.map((src) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2), 2));
    if (!g.attributes.color) {
      const c = new Float32Array(count * 3);
      c.fill(1);
      g.setAttribute('color', new T.BufferAttribute(c, 3));
    }
    return g;
  });
  let total = 0;
  for (const g of prepped) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  let off = 0;
  for (const g of prepped) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, off * 3);
    norm.set(g.attributes.normal.array, off * 3);
    uv.set(g.attributes.uv.array, off * 2);
    col.set(g.attributes.color.array, off * 3);
    off += n;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(norm, 3));
  out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  return out;
}

function tintGeo(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [r, gr, b] = fn(pos.getX(i), pos.getY(i), pos.getZ(i), norm ? norm.getY(i) : 0.5);
    cols[i * 3] = r; cols[i * 3 + 1] = gr; cols[i * 3 + 2] = b;
  }
  g.setAttribute('color', new T.BufferAttribute(cols, 3));
  return g;
}

// #6 Sculpted stratified rocks (centered around origin, flattened bottom)
function makeRock(seed) {
  const g = new T.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const strata = Math.sin(y * 5.4 + seed * 1.7) * 0.11;
    const ridge = Math.cos(a * 3 + seed * 2.3) * 0.14 + Math.sin(a * 5 - y * 3 + seed) * 0.08;
    const radial = 1 + strata + ridge;
    x *= radial;
    z *= radial * (0.9 + 0.15 * Math.sin(seed * 3.1));
    if (y < -0.3) y = -0.3 + (y + 0.3) * 0.25;
    else y += ridge * 0.25;
    pos.setXYZ(i, x, y, z);
  }
  const nonIdx = g.toNonIndexed();
  g.dispose();
  nonIdx.computeVertexNormals();
  return tintGeo(nonIdx, (_x, y, _z, ny) => {
    const ao = Math.max(0.55, Math.min(1.06, 0.72 + (y + 0.5) * 0.26 + ny * 0.14));
    return [ao, ao, ao * 1.01];
  });
}
export const ROCKS = [makeRock(1.1), makeRock(2.7), makeRock(4.3), makeRock(6.9)];

// #6 Hexagonal terminated crystal shaft + radial druze clusters
export function makeCrystalShaftGeo(sides = 6, bodyRatio = 0.72, asym = 0.08) {
  const pos = [], uvs = [], cols = [];
  const tipY = 1.0, shoulderY = bodyRatio;
  const ringPts = (y, rad, twist = 0) => {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + twist;
      const r = rad * (1 + asym * Math.sin(i * 2.1 + 0.4));
      pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    return pts;
  };
  const base = ringPts(0, 0.52, 0);
  const shoulder = ringPts(shoulderY, 0.44, 0.08);
  const tip = [asym * 0.25, tipY, -asym * 0.18];

  const pushTri = (a, b, c, ca, cb, cc, va = 0, vb = 0.5, vc = 1) => {
    pos.push(...a, ...b, ...c);
    uvs.push(0, va, 1, vb, 0.5, vc);
    cols.push(...ca, ...cb, ...cc);
  };
  const dark = [0.62, 0.60, 0.74], mid = [0.88, 0.88, 0.96], bright = [0.98, 0.98, 1.02];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    pushTri(base[i], shoulder[i], shoulder[j], dark, mid, mid, 0, bodyRatio, bodyRatio);
    pushTri(base[i], shoulder[j], base[j], dark, mid, dark, 0, bodyRatio, 0);
    pushTri(shoulder[i], tip, shoulder[j], mid, bright, mid, bodyRatio, 1, bodyRatio);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

function makeCrystalCluster(specs) {
  const parts = specs.map(([x, z, rx, rz, sx, sy]) => {
    const g = makeCrystalShaftGeo(6, 0.7, 0.09);
    g.scale(sx, sy, sx);
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, -0.05, z);
    return g;
  });
  return mergeGeos(parts);
}
export const CRYSTAL_CLUSTERS = [
  makeCrystalCluster([[0, 0, 0, 0, 0.6, 1.15], [0.22, 0.12, 0.28, -0.25, 0.42, 0.78], [-0.2, 0.15, 0.22, 0.3, 0.38, 0.7], [0.05, -0.24, -0.32, 0.05, 0.36, 0.62]]),
  makeCrystalCluster([[0, 0, 0.08, -0.06, 0.54, 1.05], [-0.25, -0.1, -0.25, 0.32, 0.44, 0.84], [0.24, -0.14, -0.3, -0.22, 0.35, 0.65], [0.08, 0.26, 0.35, -0.1, 0.32, 0.56], [-0.14, 0.22, 0.26, 0.28, 0.3, 0.5]]),
  makeCrystalCluster([[0, 0, -0.05, 0.04, 0.68, 1.25], [0.28, 0.04, 0.12, -0.36, 0.45, 0.88], [-0.26, 0.08, 0.16, 0.34, 0.42, 0.8], [0, -0.28, -0.38, 0, 0.38, 0.72], [0.16, 0.22, 0.32, -0.22, 0.3, 0.55]]),
];

// #7 Crossed curved multi-blade grass tuft (base y=0, height ~1, upward-biased sunlit normals)
function makeGrassTuft() {
  const blades = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + (i % 2) * 0.32;
    const lean = 0.38 + (i % 3) * 0.12;
    const h = 0.78 + (i % 3) * 0.12;
    const w0 = 0.16, w1 = 0.095;
    const p = [
      -w0, 0, 0,  w0, 0, 0,  w1, h * 0.55, lean * 0.4,
      -w0, 0, 0,  w1, h * 0.55, lean * 0.4, -w1, h * 0.55, lean * 0.4,
      -w1, h * 0.55, lean * 0.4, w1, h * 0.55, lean * 0.4, 0, h, lean,
    ];
    const c = [
      0.84, 0.86, 0.80,  0.84, 0.86, 0.80,  1.02, 1.04, 0.96,
      0.84, 0.86, 0.80,  1.02, 1.04, 0.96,  1.02, 1.04, 0.96,
      1.02, 1.04, 0.96,  1.02, 1.04, 0.96,  1.18, 1.20, 1.08,
    ];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    g.rotateY(a);
    g.translate(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
    blades.push(g);
  }
  const merged = mergeGeos(blades);
  const norm = merged.attributes.normal;
  for (let i = 0; i < norm.count; i++) {
    const nx = norm.getX(i) * 0.28, ny = Math.max(0.82, Math.abs(norm.getY(i)) * 0.4 + 0.78), nz = norm.getZ(i) * 0.28;
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i, nx / len, ny / len, nz / len);
  }
  return merged;
}
export const GRASS_TUFT = makeGrassTuft();

// Prehistoric arching fern clump raided from Museum of Me w02Flora.ts
function makeFernFrond(segments = 4) {
  const pos = [], col = [];
  const base = new T.Color(0x3a6c34), tip = new T.Color(0x94d16f), tmp = new T.Color();
  const spine = (s) => [s, Math.sin(s * Math.PI * 0.85) * 0.34 - s * s * 0.38, 0];
  const push = (v, t) => { pos.push(v[0], v[1], v[2]); tmp.copy(base).lerp(tip, t); col.push(tmp.r, tmp.g, tmp.b); };
  for (let i = 0; i < segments; i++) {
    const s0 = i / segments, s1 = (i + 1) / segments;
    const a = spine(s0), b = spine(s1);
    const width = 0.22 * Math.sin(Math.PI * Math.min(1, s0 * 1.15 + 0.08));
    for (const side of [-1, 1]) {
      const leaf = [(s0 + s1) * 0.5 + 0.04, a[1] - 0.02, side * width];
      push(a, s0); push(b, s1); push(leaf, s0 + 0.1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function makeFernClump() {
  const fronds = [];
  for (let i = 0; i < 5; i++) {
    const f = makeFernFrond(4);
    f.rotateZ(0.28 + (i % 2) * 0.14);
    f.rotateY((i / 5) * Math.PI * 2);
    f.translate(0, 0.06, 0);
    fronds.push(f);
  }
  const merged = mergeGeos(fronds);
  const norm = merged.attributes.normal;
  for (let i = 0; i < norm.count; i++) {
    const nx = norm.getX(i) * 0.25, ny = Math.max(0.86, Math.abs(norm.getY(i)) * 0.35 + 0.80), nz = norm.getZ(i) * 0.25;
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i, nx / len, ny / len, nz / len);
  }
  return merged;
}
export const FERN_CLUMP = makeFernClump();

// #7 Golden Sungrain wheat sheaf (base y=0, height ~1.05)
function makeWheatSheaf() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const stem = new T.CylinderGeometry(0.02, 0.032, 0.72, 4);
    stem.translate(0, 0.36, 0);
    const ear = new T.ConeGeometry(0.065, 0.34, 5);
    ear.translate(0, 0.82, 0.04);
    ear.rotateX(0.24);
    const stalk = mergeGeos([
      tintGeo(stem, (_x, y) => [0.58 + y * 0.4, 0.54 + y * 0.38, 0.45 + y * 0.3]),
      tintGeo(ear, (_x, y) => [0.95 + (y - 0.7) * 0.3, 0.92 + (y - 0.7) * 0.3, 0.72]),
    ]);
    stalk.rotateZ((i % 2 === 0 ? 1 : -1) * 0.08);
    stalk.rotateY(a);
    stalk.translate(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
    parts.push(stalk);
  }
  return mergeGeos(parts);
}
export const WHEAT_SHEAF = makeWheatSheaf();

// #7 Serrated drooping pine bough tier
function makePineTier() {
  const g = new T.ConeGeometry(1.0, 1.0, 14, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const a = Math.atan2(z, x);
      const lobe = 1 + 0.24 * Math.cos(a * 7) + 0.08 * Math.sin(a * 3);
      x *= lobe; z *= lobe;
      if (y < -0.25) y -= 0.12 * Math.max(0, Math.cos(a * 7));
    }
    pos.setXYZ(i, x, y, z);
  }
  const nonIdx = g.toNonIndexed();
  g.dispose();
  nonIdx.computeVertexNormals();
  return tintGeo(nonIdx, (_x, y, _z, ny) => {
    const ao = Math.max(0.54, Math.min(1.08, 0.72 + (y + 0.5) * 0.28 + ny * 0.12));
    return [ao, ao * 1.02, ao];
  });
}
export const PINE_TIER = makePineTier();

// #7 Organic multi-lobe broadleaf canopy clump
function makeCanopyClump() {
  const lobes = [
    [0, 0.15, 0, 0.68],
    [0.44, -0.04, 0.18, 0.5],
    [-0.42, 0.02, 0.22, 0.48],
    [0.12, 0.06, -0.45, 0.49],
    [-0.14, 0.36, -0.1, 0.46],
  ];
  const parts = lobes.map(([x, y, z, r], idx) => {
    const g = new T.IcosahedronGeometry(r, 1);
    g.scale(1.08, 0.78, 1.02);
    g.rotateY(idx * 1.1);
    g.translate(x, y, z);
    return tintGeo(g, (_vx, vy) => {
      const ao = Math.max(0.56, Math.min(1.08, 0.8 + vy * 0.35));
      return [ao, ao, ao];
    });
  });
  return mergeGeos(parts);
}
export const CANOPY_CLUMP = makeCanopyClump();

// #7 Flared buttressed trunk (spanning y = -0.5..0.5)
function makeFlaredTrunk() {
  const g = new T.CylinderGeometry(0.62, 1.0, 1.0, 8, 3);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    if (y < -0.15) {
      const flare = 1 + (1 - (y + 0.5) / 0.35) * (0.45 + 0.32 * Math.cos(a * 4));
      x *= flare; z *= flare;
    }
    x += Math.sin((y + 0.5) * 3.1) * 0.06;
    pos.setXYZ(i, x, y, z);
  }
  const nonIdx = g.toNonIndexed();
  g.dispose();
  nonIdx.computeVertexNormals();
  return tintGeo(nonIdx, (_x, y) => {
    const ao = 0.8 + (y + 0.5) * 0.2;
    return [ao, ao, ao];
  });
}
export const FLARED_TRUNK = makeFlaredTrunk();

// #7 Mangrove arched prop roots (base y=0..1)
function makeMangroveRoots() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const upper = new T.CylinderGeometry(0.08, 0.1, 0.65, 5);
    upper.rotateZ(0.68);
    upper.translate(0.24, 0.68, 0);
    const lower = new T.CylinderGeometry(0.09, 0.06, 0.62, 5);
    lower.rotateZ(-0.18);
    lower.translate(0.52, 0.28, 0);
    const leg = mergeGeos([upper, lower]);
    leg.rotateY(a);
    parts.push(leg);
  }
  return tintGeo(mergeGeos(parts), (_x, y) => [0.6 + y * 0.35, 0.62 + y * 0.35, 0.58 + y * 0.35]);
}
export const MANGROVE_ROOTS = makeMangroveRoots();

// #7 Desert cactus (base y=0..1)
function makeCactus() {
  const trunk = new T.CylinderGeometry(0.16, 0.19, 1.0, 8);
  trunk.translate(0, 0.5, 0);
  const arm1 = new T.CylinderGeometry(0.11, 0.12, 0.38, 7);
  arm1.translate(0.25, 0.62, 0);
  const arm1b = new T.CylinderGeometry(0.11, 0.11, 0.24, 7);
  arm1b.rotateZ(Math.PI / 2);
  arm1b.translate(0.14, 0.45, 0);
  const arm2 = new T.CylinderGeometry(0.1, 0.11, 0.3, 7);
  arm2.translate(-0.22, 0.72, 0.04);
  const arm2b = new T.CylinderGeometry(0.1, 0.1, 0.2, 7);
  arm2b.rotateZ(Math.PI / 2);
  arm2b.translate(-0.12, 0.58, 0.04);
  return tintGeo(mergeGeos([trunk, arm1, arm1b, arm2, arm2b]), (x, y, z) => {
    const a = Math.atan2(z, x);
    const rib = 0.85 + 0.15 * Math.cos(a * 8);
    return [rib * (0.8 + y * 0.2), rib * (0.85 + y * 0.2), rib * 0.8];
  });
}
export const CACTUS_GEO = makeCactus();

// #15 Shared diegetic prop geometries
function makeStele() {
  const plinth = new T.BoxGeometry(0.86, 0.24, 0.64); plinth.translate(0, 0.12, 0);
  const shaft = new T.CylinderGeometry(0.26, 0.34, 1.18, 6); shaft.scale(1, 1, 0.58); shaft.translate(0, 0.82, 0);
  const cap = new T.ConeGeometry(0.27, 0.26, 6); cap.scale(1, 1, 0.58); cap.translate(0, 1.54, 0);
  return mergeGeos([plinth, shaft, cap]);
}
export const STELE_GEO = makeStele();

function makeArchPortal() {
  const base = new T.BoxGeometry(4.4, 0.28, 1.7); base.translate(0, 0.14, 0);
  const l1 = new T.BoxGeometry(0.65, 2.7, 0.75); l1.translate(-1.65, 1.48, 0);
  const r1 = new T.BoxGeometry(0.65, 2.7, 0.75); r1.translate(1.65, 1.48, 0);
  const cL = new T.BoxGeometry(0.82, 0.28, 0.9); cL.translate(-1.65, 2.88, 0);
  const cR = new T.BoxGeometry(0.82, 0.28, 0.9); cR.translate(1.65, 2.88, 0);
  const archL = new T.BoxGeometry(1.5, 0.56, 0.72); archL.rotateZ(0.45); archL.translate(-0.92, 3.32, 0);
  const archR = new T.BoxGeometry(1.5, 0.56, 0.72); archR.rotateZ(-0.45); archR.translate(0.92, 3.32, 0);
  const key = new T.BoxGeometry(0.64, 0.72, 0.84); key.translate(0, 3.62, 0);
  return mergeGeos([base, l1, r1, cL, cR, archL, archR, key]);
}
export const ARCH_PORTAL_GEO = makeArchPortal();

export const CHEST_BASE_GEO = (() => {
  const body = new T.BoxGeometry(1.06, 0.56, 0.76); body.translate(0, 0.28, 0);
  return body;
})();

export const CHEST_LID_GEO = (() => {
  const lid = new T.CylinderGeometry(0.38, 0.38, 1.08, 8, 1, false, 0, Math.PI);
  lid.rotateZ(Math.PI / 2);
  lid.rotateX(Math.PI / 2);
  lid.translate(0, 0, 0.38);
  return lid;
})();

export const vortexUniforms = { uTime: { value: 0 } };
export function makeVortexMat(color) {
  return new T.ShaderMaterial({
    uniforms: { uTime: vortexUniforms.uTime, uColor: { value: new T.Color(color) } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform float uTime;uniform vec3 uColor;
void main(){
  float r=length(vUv);
  if(r>1.)discard;
  float a=atan(vUv.y,vUv.x);
  float swirl=sin(a*5.-r*11.+uTime*2.8)*.5+.5;
  float core=smoothstep(1.,0.05,r);
  float ring=smoothstep(0.55,0.85,r)*smoothstep(1.,0.85,r);
  vec3 col=mix(uColor,vec3(1.,.96,.85),core*.55+swirl*.28);
  float alpha=core*(.35+swirl*.45)+ring*.65;
  gl_FragColor=vec4(col,alpha*.88);
}`,
  });
}

const CONTACT_SHADOW_GEO = new T.PlaneGeometry(1, 1);
const CONTACT_SHADOW_MATS = new Map();
export function makeContactShadow(radius = 1, opacity = 0.52) {
  let mat = CONTACT_SHADOW_MATS.get(opacity);
  if (!mat) {
    mat = new T.MeshBasicMaterial({
      map: contactShadowTex(),
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    CONTACT_SHADOW_MATS.set(opacity, mat);
  }
  const m = new T.Mesh(CONTACT_SHADOW_GEO, mat);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(radius * 2, radius * 2, 1);
  m.position.y = 0.04;
  return m;
}
