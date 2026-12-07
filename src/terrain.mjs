import * as T from 'three';
import { R, SURFACE, ground, riverX, riverDist, rng, dist } from './world.mjs';
import { mat } from './textures.mjs';
import { MUSEUM_GEOS } from './museumModels.mjs';
import { mergeStatic } from './mergeStatic.mjs';

export function buildSurfaceTerrain(g) {
  const n = 124;
  const geo = new T.PlaneGeometry(500, 495, n, n);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const cols = new Float32Array(p.count * 3);
  const cTmp = new T.Color();
  const snowCol = new T.Color(0xdbe7ed);
  const pathCol = new T.Color(0x9b8a6b);
  const bankCol = new T.Color(0x4b5c4d);

  const wetBasins = [
    [R[0].x + 31, R[0].z - 22, 11, 17],
    [R[3].x + 24, R[3].z + 3, 18, 20],
    [R[6].x + 57, R[6].z + 9, 42, 53],
  ];

  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const h = ground(x, z, 0);
    p.setY(i, h);

    let rC = 0, gC = 0, bC = 0, wSum = 0;
    for (let k = 0; k < SURFACE.length; k++) {
      const a = R[SURFACE[k]];
      const ds = (x - a.x) ** 2 + (z - a.z) ** 2;
      const w = Math.exp(-ds / 5600);
      cTmp.setHex(a.soil);
      rC += cTmp.r * w;
      gC += cTmp.g * w;
      bC += cTmp.b * w;
      wSum += w;
    }
    cTmp.setRGB(rC / wSum, gC / wSum, bC / wSum);

    // Worn trails near region centers & settlements
    let dAxis = 99;
    for (let k = 0; k < SURFACE.length; k++) {
      const q = R[SURFACE[k]];
      if (dist(x, z, q.x, q.z) < 42) {
        dAxis = Math.min(dAxis, Math.abs(x - q.x), Math.abs(z - q.z));
      }
    }
    if (dAxis < 2.2) cTmp.lerp(pathCol, (1 - dAxis / 2.2) * 0.34);

    // Snowline in Frostcrown and high border peaks
    if (h > 23) {
      const snow = Math.min(1, (h - 23) / 14);
      cTmp.lerp(snowCol, snow * 0.7);
    }

    // Riverbank & pond shoreline moisture
    const rd = z > -180 && z < 190 ? riverDist(x, z) : 99;
    if (rd < 11) cTmp.lerp(bankCol, (1 - rd / 11) * 0.38);

    for (let b = 0; b < wetBasins.length; b++) {
      const [bx, bz, rx, rz] = wetBasins[b];
      const e = ((x - bx) / rx) ** 2 + ((z - bz) / rz) ** 2;
      if (e > 0.65 && e < 1.35) {
        const wet = 1 - Math.abs(e - 1.0) / 0.35;
        cTmp.multiplyScalar(1 - wet * 0.25);
      }
    }

    cols[i * 3] = cTmp.r;
    cols[i * 3 + 1] = cTmp.g;
    cols[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  geo.computeVertexNormals();

  const terrainMat = new T.MeshLambertMaterial({ vertexColors: true });
  terrainMat.customProgramCacheKey = () => 'tf-surface-lambert-v2';
  terrainMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTfWorldPos;\nvarying vec3 vTfWorldNormal;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
{
  vec4 tfWp = modelMatrix * vec4(transformed, 1.0);
  vTfWorldPos = tfWp.xyz;
  vTfWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
}`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTfWorldPos;\nvarying vec3 vTfWorldNormal;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  float tfN1 = sin(vTfWorldPos.x * 0.33) * cos(vTfWorldPos.z * 0.39);
  float tfN2 = sin(vTfWorldPos.x * 1.47 + vTfWorldPos.z * 1.19) * 0.5 + cos(vTfWorldPos.z * 2.23 - vTfWorldPos.x * 1.61) * 0.5;
  float tfSlope = 1.0 - smoothstep(0.56, 0.87, clamp(abs(vTfWorldNormal.y), 0.0, 1.0));
  float tfStrata = sin(vTfWorldPos.y * 2.4 + tfN1 * 1.4) * 0.5 + 0.5;
  vec3 tfCliff = mix(vec3(0.28, 0.27, 0.30), vec3(0.46, 0.43, 0.41), tfStrata);
  diffuseColor.rgb *= (0.95 + 0.06 * tfN1 + 0.04 * tfN2);
  diffuseColor.rgb = mix(diffuseColor.rgb, tfCliff, tfSlope * 0.78);
}`
      );
  };

  const m = new T.Mesh(geo, terrainMat);
  m.receiveShadow = true;
  m.castShadow = false;
  g.add(m);
  return m;
}

// Continuous Atlas River ribbon + 3 stone-and-timber arched crossing bridges
export function buildRiver(g) {
  const segs = 90;
  const cols = 4;
  const pos = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const z = -175 + (i / segs) * 360;
    const cx = riverX(z);
    const bed = ground(cx, z, 0);
    const bankMin = Math.min(ground(cx - 8.5, z, 0), ground(cx + 8.5, z, 0));
    const wy = Math.min(bed + 1.45, bankMin - 0.25);
    const halfW = 6.8 + Math.sin(z * 0.06) * 1.1;

    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      const side = (u * 2 - 1);
      pos.push(cx + side * halfW, wy, z);
      uvs.push(Math.abs(side), i * 0.22);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + 1;
      const c = a + (cols + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const uniforms = {
    phase: { value: 0 },
    tint: { value: new T.Color(0x4b938d) },
    uSkyTop: waterSkyUniforms.uSkyTop,
    uSkyLow: waterSkyUniforms.uSkyLow,
    uSunDir: waterSkyUniforms.uSunDir,
  };
  const riverMat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vLoc;varying vec2 vEdge;varying vec3 vWorldPos;
void main(){
  vLoc=position.xz*0.035;vEdge=uv;
  vec4 wp=modelMatrix*vec4(position,1.);
  vWorldPos=wp.xyz;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`,
    fragmentShader: `varying vec2 vLoc;varying vec2 vEdge;varying vec3 vWorldPos;
uniform float phase;uniform vec3 tint,uSkyTop,uSkyLow,uSunDir;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float waveH(vec2 p){
  float w1=vnoise(p*8.+vec2(0.,-phase*.52));
  float w2=vnoise(p*16.-vec2(phase*.2,phase*.8));
  return w1*.6+w2*.4;
}
void main(){
  float h0=waveH(vLoc);
  vec3 N=normalize(vec3((h0-.5)*.28,1.0,(waveH(vLoc+vec2(0.,.03))-h0)*1.6));
  vec3 V=normalize(cameraPosition-vWorldPos);
  float fresnel=0.06+0.94*pow(1.-clamp(dot(N,V),0.,1.),3.4);
  vec3 skyRef=mix(uSkyLow,uSkyTop,clamp(reflect(-V,N).y*.85+.25,0.,1.));
  vec3 col=mix(mix(tint*.48,tint*1.16,h0*.62+.22),skyRef,fresnel*.38);
  vec3 H=normalize(normalize(uSunDir)+V);
  col+=vec3(1.,.92,.74)*pow(max(dot(N,H),0.),48.)*.75;
  float foam=smoothstep(.72,.94,vEdge.x)*(0.5+0.5*sin(vEdge.y*12.-phase*3.2));
  col=mix(col,vec3(.88,.93,.92),foam*.52);
  float alpha=0.88*(1.-smoothstep(.82,1.,vEdge.x));
  gl_FragColor=vec4(col,clamp(alpha,0.,0.94));
}`,
  });
  const m = new T.Mesh(geo, riverMat);
  m.frustumCulled = false;
  g.add(m);

  // 3 Stone & timber arched footbridges over the river gorge (merged into 2 draw calls)
  const deckGeo = new T.BoxGeometry(1, 0.35, 3.6);
  const pierGeo = new T.BoxGeometry(1.4, 4.2, 3.8);
  const railGeo = new T.BoxGeometry(1, 0.14, 0.14);
  const postGeo = new T.BoxGeometry(0.18, 1.0, 0.18);
  const woodMat = mat(0x6d4b34, { kind: 'wood', lambert: true });
  const stoneMat = mat(0x6f6c64, { kind: 'stone', lambert: true });
  const bridgesGrp = new T.Group();
  g.add(bridgesGrp);

  for (const bz of [-72, -2, 92]) {
    const cx = riverX(bz);
    const by = Math.max(ground(cx - 8, bz, 0), ground(cx + 8, bz, 0)) + 0.15;
    const br = new T.Group();
    br.position.set(cx, by, bz);
    for (let s = -4; s <= 4; s++) {
      const archY = Math.cos((s / 4) * (Math.PI * 0.45)) * 1.1 - 0.35;
      const d = new T.Mesh(deckGeo, woodMat);
      d.position.set(s * 2.1, archY, 0);
      d.scale.x = 2.2;
      d.rotation.z = -Math.sin((s / 4) * 1.2) * 0.15;
      d.castShadow = true;
      d.receiveShadow = true;
      br.add(d);
      for (const qz of [-1.65, 1.65]) {
        const post = new T.Mesh(postGeo, woodMat);
        post.position.set(s * 2.1, archY + 0.55, qz);
        br.add(post);
      }
    }
    for (const qz of [-1.65, 1.65]) {
      const rail = new T.Mesh(railGeo, woodMat);
      rail.position.set(0, 1.15, qz);
      rail.scale.x = 17.5;
      br.add(rail);
    }
    for (const px of [-7.5, 7.5]) {
      const pier = new T.Mesh(pierGeo, stoneMat);
      pier.position.set(px, -1.9, 0);
      pier.castShadow = true;
      br.add(pier);
    }
    bridgesGrp.add(br);
  }
  mergeStatic(bridgesGrp);
  return m;
}

// #16 Continuous sculpted horizon mountain ring + southeast ocean plane
export function buildHorizon(g) {
  const segs = 96;
  const rings = 3;
  const pos = [];
  const cols = [];
  const indices = [];
  const rand = rng(1441);
  const cTmp = new T.Color();
  const cSlate = new T.Color(0x556470);
  const cSnow = new T.Color(0xcbdbe4);
  const cAsh = new T.Color(0x3a2b32);
  const cSand = new T.Color(0x9a7d5c);

  const coastAngle = Math.atan2(R[6].z, R[6].x);
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const baseRad = 244 + t * 52;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const dCoast = Math.abs(angleDiff(a, coastAngle));
      const bayMask = Math.min(1, Math.max(0, (dCoast - 0.32) / 0.38));
      const ridge =
        (22 +
          Math.sin(a * 7 + 0.4) * 12 +
          Math.cos(a * 13 - 1.1) * 8 +
          Math.sin(a * 23 + 2.0) * 5 +
          (rand() - 0.5) * 6) *
        bayMask;
      const y = r === 0 ? -4 : r === 1 ? 8 + ridge * 0.55 : r === 2 ? 16 + ridge : 2 + ridge * 0.25;
      const rad = baseRad + (r === 2 ? Math.sin(a * 11) * 8 : 0);
      pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);

      cTmp.copy(cSlate);
      if (zSnow(a, y)) cTmp.lerp(cSnow, Math.min(1, Math.max(0, (y - 16) / 18)) * 0.8);
      else if (Math.cos(a) > 0.25 && Math.sin(a) < -0.25) cTmp.lerp(cAsh, 0.65);
      else if (Math.cos(a) > 0.45 && Math.abs(Math.sin(a)) < 0.5) cTmp.lerp(cSand, 0.52);
      if (r === 0) cTmp.multiplyScalar(0.75);
      cols.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }
  function zSnow(a, y) { return Math.sin(a) < -0.2 && Math.cos(a) < 0.25 && y > 16; }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const s2 = (s + 1) % segs;
      const a = r * segs + s, b = r * segs + s2, c = (r + 1) * segs + s, d = (r + 1) * segs + s2;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  g.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

  // Distant sunlit ocean fan beyond Stormbreak Coast
  const sea = new T.Mesh(
    new T.CircleGeometry(195, 28, -0.35, 1.55),
    mat(0x3a6e82, { kind: 'crystal', roughness: 0.25, metalness: 0.15, flatShading: false })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(175, 2.5, 145);
  g.add(sea);
}

// #16 Shared distant monument silhouettes + skyline treelines so vistas never look barren
export function buildDistantLODs(g) {
  const lods = new Map();
  const cyl = new T.CylinderGeometry(0.7, 1, 1, 7);
  const box = new T.BoxGeometry(1, 1, 1);
  const cone = new T.ConeGeometry(1, 1, 7);
  const domeGeo = new T.SphereGeometry(4.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const orbGeo = new T.IcosahedronGeometry(1, 0);

  for (const i of SURFACE) {
    const grp = new T.Group();
    const x = R[i].x, z = R[i].z, y = ground(x, z, 0);
    grp.position.set(x, y, z);
    const col = [0xbaa877, 0x3b5c47, 0xbcd4d8, 0x628075, 0x5c4146, 0, 0xd8c6a8, 0xb87542, 0xd2a167][i];
    const add = (geo, c, px, py, pz, sx, sy, sz, glow = 0) => {
      const m = new T.Mesh(geo, mat(c, { kind: 'stone', glow, noTex: true, lambert: glow === 0 }));
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      grp.add(m);
    };
    if (i === 0) {
      add(cyl, col, 0, 5.2, 0, 2.0, 10.4, 2.0);
      add(cone, 0x845743, 0, 11.4, 0, 2.5, 2.8, 2.5);
    } else if (i === 1) {
      add(cyl, 0x514435, 0, 10, 1, 3.0, 20, 3.0);
      add(orbGeo, 0x375640, 0, 22, 1, 9, 5, 9);
    } else if (i === 2) {
      add(cyl, col, 0, 4.5, 0, 5.0, 9, 5.0);
      add(domeGeo, 0x9fc2c9, 0, 9, 0, 1, 1, 1);
    } else if (i === 3) {
      add(box, col, 0, 3.5, 0, 10, 7, 5);
      add(cone, 0x4f7d76, 0, 8.2, 0, 5.5, 2.6, 3.6);
    } else if (i === 4) {
      add(box, col, -4.4, 4.5, 0, 3.3, 9, 5.5);
      add(box, col, 4.4, 4.5, 0, 3.3, 9, 5.5);
      add(box, 0x86645e, 0, 6.8, 0, 7.6, 2.4, 5);
    } else if (i === 6) {
      add(cyl, col, 0, 8, 0, 2.5, 16, 2.5);
      add(orbGeo, 0xffebbe, 0, 15.2, 0, 1.2, 1.2, 1.2, 0.9);
      add(cone, 0x654f53, 0, 17.5, 0, 3.2, 2.7, 3.2);
    } else if (i === 7) {
      add(box, 0x8e553c, 0, 4, 0, 9.5, 7, 6);
      add(orbGeo, 0xe89448, 0, 10, 0, 4.5, 3.8, 4.5);
    } else if (i === 8) {
      add(box, col, -4.9, 4.5, 0, 2.5, 9, 4.5);
      add(box, col, 4.9, 4.5, 0, 2.5, 9, 4.5);
      add(box, col, 0, 10, 0, 11, 2.2, 3.4);
    }
    g.add(grp);
    lods.set(i, grp);
  }

  // Instanced distant forest treeline along mountain flanks (always visible, 2 draw calls total)
  const rand = rng(4207);
  const pineGeo = MUSEUM_GEOS.tree_pine;
  const decGeo = MUSEUM_GEOS.tree_deciduous;
  const pineMats = [], decMats = [];
  const q = new T.Object3D(), col = new T.Color();
  for (const i of SURFACE) {
    if (i === 4 || i === 8) continue;
    const isDecid = i === 7;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + rand() * 0.25;
      const rad = 62 + rand() * 34;
      const tx = R[i].x + Math.cos(a) * rad, tz = R[i].z + Math.sin(a) * rad;
      if (riverDist(tx, tz) < 12) continue;
      const ty = Math.min(ground(tx, tz, 0), ground(tx + 2.2, tz, 0), ground(tx - 2.2, tz, 0), ground(tx, tz + 2.2, 0), ground(tx, tz - 2.2, 0));
      const sc = 1.45 + rand() * 0.85;
      const hex = isDecid ? 0xd97a3a : i === 0 ? 0x628549 : i === 2 ? 0x8da6b4 : 0x365b43;
      (isDecid ? decMats : pineMats).push([tx, ty - 0.3, tz, sc, a, hex]);
    }
  }
  const makeBatch = (geo, list) => {
    if (!list.length) return;
    const im = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ vertexColors: true }), list.length);
    for (let i = 0; i < list.length; i++) {
      const [tx, ty, tz, sc, a, hex] = list[i];
      q.position.set(tx, ty, tz);
      q.scale.setScalar(sc);
      q.rotation.set(0, a, 0);
      q.updateMatrix();
      im.setMatrixAt(i, q.matrix);
      im.setColorAt(i, col.setHex(hex));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    g.add(im);
  };
  makeBatch(pineGeo, pineMats);
  makeBatch(decGeo, decMats);
  return lods;
}

function makeBasinGeo(seed = 1) {
  const rings = 10, segs = 48;
  const pos = [], uvs = [], indices = [];
  pos.push(0, 0, 0);
  uvs.push(0, 0);

  for (let r = 1; r <= rings; r++) {
    const rt = r / rings;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const wobble = 1 + (0.075 * Math.sin(a * 3 + seed) + 0.045 * Math.cos(a * 5 - seed * 1.7)) * Math.pow(rt, 0.7);
      const rad = rt * wobble;
      pos.push(Math.cos(a) * rad, Math.sin(a) * rad, 0);
      uvs.push(rt, a / (Math.PI * 2));
    }
  }
  for (let s = 0; s < segs; s++) {
    const s2 = (s + 1) % segs;
    indices.push(0, 1 + s, 1 + s2);
  }
  for (let r = 1; r < rings; r++) {
    const r0 = 1 + (r - 1) * segs;
    const r1 = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const s2 = (s + 1) % segs;
      indices.push(r0 + s, r1 + s, r1 + s2, r0 + s, r1 + s2, r0 + s2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const waterSkyUniforms = {
  uSkyTop: { value: new T.Color(0x526886) },
  uSkyLow: { value: new T.Color(0xe2b980) },
  uSunDir: { value: new T.Vector3(-0.62, 0.45, -0.64) },
};

export function createWater(g, c, x, y, z, wx, wz, isLava = false) {
  const geo = makeBasinGeo(x * 0.13 + z * 0.07);
  if (isLava) {
    const uniforms = { phase: { value: 0 }, tint: { value: new T.Color(c) } };
    const m = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 vLoc;varying vec2 vEdge;void main(){vLoc=position.xy;vEdge=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 vLoc;varying vec2 vEdge;uniform float phase;uniform vec3 tint;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return vnoise(p)*.55+vnoise(p*2.13+3.1)*.30+vnoise(p*4.4+7.2)*.15;}
void main(){
  vec2 q=vLoc*7.5;
  float flow=fbm(q+vec2(phase*.12,-phase*.09));
  float crack=fbm(q*1.65+vec2(flow*2.1,-phase*.14));
  float vein=smoothstep(.47,.66,crack);
  float hot=smoothstep(.63,.86,crack);
  vec3 crust=vec3(0.14,0.09,0.11);
  vec3 magma=mix(tint,vec3(1.0,0.78,0.28),hot);
  vec3 col=mix(crust,magma,vein);
  float rim=smoothstep(.82,1.,vEdge.x);
  col=mix(col,vec3(0.22,0.14,0.14),rim*.65);
  gl_FragColor=vec4(col,1.-smoothstep(.92,1.,vEdge.x));
}`,
      })
    );
    m.position.set(x, y, z);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(wx, wz, 1);
    g.add(m);
    return m;
  }

  const uniforms = {
    phase: { value: 0 },
    tint: { value: new T.Color(c) },
    uSkyTop: waterSkyUniforms.uSkyTop,
    uSkyLow: waterSkyUniforms.uSkyLow,
    uSunDir: waterSkyUniforms.uSunDir,
  };
  const m = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vLoc;varying vec2 vEdge;varying vec3 vWorldPos;
void main(){
  vLoc=position.xy;vEdge=uv;
  vec4 wp=modelMatrix*vec4(position,1.);
  vWorldPos=wp.xyz;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`,
      fragmentShader: `varying vec2 vLoc;varying vec2 vEdge;varying vec3 vWorldPos;
uniform float phase;uniform vec3 tint,uSkyTop,uSkyLow,uSunDir;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float waveH(vec2 p){
  float w1=vnoise(p*11.+vec2(phase*.42,-phase*.31));
  float w2=vnoise(p*21.-vec2(phase*.55,phase*.37));
  float w3=sin(p.x*26.+p.y*13.+phase*1.1+w1*2.4)*.5+.5;
  return w1*.45+w2*.35+w3*.20;
}
void main(){
  float eps=.018;
  float h0=waveH(vLoc);
  float hx=waveH(vLoc+vec2(eps,0.));
  float hz=waveH(vLoc+vec2(0.,eps));
  vec3 N=normalize(vec3((h0-hx)*1.3,1.0,(h0-hz)*1.3));
  vec3 V=normalize(cameraPosition-vWorldPos);
  float fresnel=0.06+0.94*pow(1.-clamp(dot(N,V),0.,1.),3.6);
  vec3 skyRef=mix(uSkyLow,uSkyTop,clamp(reflect(-V,N).y*.85+.25,0.,1.));
  vec3 deepCol=mix(tint*.48,tint*1.16,h0*.62+.22);
  float caust=smoothstep(.64,.92,h0)*(1.-vEdge.x*.5);
  deepCol+=vec3(.10,.20,.18)*caust;
  vec3 col=mix(deepCol,skyRef,fresnel*.40);
  vec3 H=normalize(normalize(uSunDir)+V);
  float spec=pow(max(dot(N,H),0.),56.);
  col+=vec3(1.,.92,.74)*spec*.85;
  float foam=smoothstep(.76,.92,vEdge.x)*(0.55+0.45*sin(vEdge.x*42.-phase*2.6+h0*4.));
  col=mix(col,vec3(.88,.93,.92),foam*.52);
  float alpha=(0.86+fresnel*.12)*(1.-smoothstep(.82,1.,vEdge.x));
  gl_FragColor=vec4(col,clamp(alpha,0.,0.96));
}`,
    })
  );
  m.position.set(x, y, z);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(wx, wz, 1);
  g.add(m);
  return m;
}
