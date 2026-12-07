import * as T from 'three';
import { R, SURFACE, ground, rng, dist } from './world.mjs';
import { mat } from './textures.mjs';

export function buildSurfaceTerrain(g) {
  const n = 156;
  const geo = new T.PlaneGeometry(500, 495, n, n);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const cols = new Float32Array(p.count * 3);
  const cTmp = new T.Color();
  const snowCol = new T.Color(0xdbe7ed);
  const pathCol = new T.Color(0x9b8a6b);

  // Ponds for subtle shoreline moisture tinting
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

    // Smooth Gaussian biome color blending matching ground() weights
    let rC = 0, gC = 0, bC = 0, wSum = 0;
    for (const j of SURFACE) {
      const a = R[j];
      const ds = (x - a.x) ** 2 + (z - a.z) ** 2;
      const w = Math.exp(-ds / 5900);
      cTmp.setHex(a.soil);
      rC += cTmp.r * w;
      gC += cTmp.g * w;
      bC += cTmp.b * w;
      wSum += w;
    }
    cTmp.setRGB(rC / wSum, gC / wSum, bC / wSum);

    // Worn paths radiating softly near regional centers / settlements
    const dAxis = Math.min(
      ...SURFACE.map((j) => {
        const q = R[j];
        const dc = dist(x, z, q.x, q.z);
        return dc < 36 ? Math.min(Math.abs(x - q.x), Math.abs(z - q.z)) : 99;
      })
    );
    if (dAxis < 2.1) {
      const blend = (1 - dAxis / 2.1) * 0.32;
      cTmp.lerp(pathCol, blend);
    }

    // High-altitude Frostcrown snowline tinting
    if (h > 25) {
      const snow = Math.min(1, (h - 25) / 14);
      cTmp.lerp(snowCol, snow * 0.65);
    }

    // Dark wet shoreline earth around ponds
    for (const [bx, bz, rx, rz] of wetBasins) {
      const e = ((x - bx) / rx) ** 2 + ((z - bz) / rz) ** 2;
      if (e > 0.72 && e < 1.32) {
        const wet = 1 - Math.abs(e - 1.0) / 0.32;
        cTmp.multiplyScalar(1 - wet * 0.28);
      }
    }

    cols[i * 3] = cTmp.r;
    cols[i * 3 + 1] = cTmp.g;
    cols[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  geo.computeVertexNormals();

  const terrainMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: false,
  });

  terrainMat.customProgramCacheKey = () => 'tf-surface-terrain-v1';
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
  float tfStrata = sin(vTfWorldPos.y * 2.6 + tfN1 * 1.5) * 0.5 + 0.5;
  vec3 tfCliff = mix(vec3(0.28, 0.27, 0.30), vec3(0.46, 0.43, 0.41), tfStrata);
  diffuseColor.rgb *= (0.94 + 0.065 * tfN1 + 0.045 * tfN2);
  diffuseColor.rgb = mix(diffuseColor.rgb, tfCliff, tfSlope * 0.78);
}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor *= mix(1.0, 0.62, smoothstep(26.0, 39.0, vTfWorldPos.y));`
      );
  };

  const mesh = new T.Mesh(geo, terrainMat);
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

// #16 Continuous sculpted horizon mountain ring + southeast ocean plane
export function buildHorizon(g) {
  const segs = 104;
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

  const coastAngle = Math.atan2(R[6].z, R[6].x); // ~0.71 rad (SE)
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const baseRad = 244 + t * 52;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const dCoast = Math.abs(angleDiff(a, coastAngle));
      const bayMask = Math.min(1, Math.max(0, (dCoast - 0.32) / 0.38));
      const ridge =
        (18 +
          Math.sin(a * 7 + 0.4) * 10 +
          Math.cos(a * 13 - 1.1) * 7 +
          Math.sin(a * 23 + 2.0) * 4 +
          (rand() - 0.5) * 6) *
        bayMask;
      const y = r === 0 ? -4 : r === 1 ? 8 + ridge * 0.55 : r === 2 ? 14 + ridge : 2 + ridge * 0.25;
      const rad = baseRad + (r === 2 ? Math.sin(a * 11) * 8 : 0);
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      pos.push(x, y, z);

      // Region-informed distant mountain coloring
      cTmp.copy(cSlate);
      if (z < -40 && x < 20) cTmp.lerp(cSnow, Math.min(1, Math.max(0, (y - 16) / 18)) * 0.78);
      else if (x > 30 && z < -40) cTmp.lerp(cAsh, 0.65);
      else if (x > 60 && Math.abs(z) < 90) cTmp.lerp(cSand, 0.52);
      if (r === 0) cTmp.multiplyScalar(0.75);
      cols.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const s2 = (s + 1) % segs;
      const a = r * segs + s;
      const b = r * segs + s2;
      const c = (r + 1) * segs + s;
      const d = (r + 1) * segs + s2;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const ridgeMesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true })
  );
  g.add(ridgeMesh);

  // Distant sunlit ocean fan beyond Stormbreak Coast
  const sea = new T.Mesh(
    new T.CircleGeometry(195, 32, -0.35, 1.55),
    mat(0x3a6e82, { kind: 'crystal', roughness: 0.25, metalness: 0.15, flatShading: false })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(175, 2.5, 145);
  g.add(sea);
}

// #16 Lightweight distant silhouette proxies for surface landmarks
export function buildDistantLODs(g) {
  const lods = new Map();
  for (const i of SURFACE) {
    const grp = new T.Group();
    const x = R[i].x, z = R[i].z, y = ground(x, z, 0);
    grp.position.set(x, y, z);
    const col = [0xbaa877, 0x3b5c47, 0xbcd4d8, 0x628075, 0x5c4146, 0, 0xd8c6a8, 0xb87542, 0xd2a167][i];
    const add = (geo, c, px, py, pz, sx, sy, sz, glow = 0) => {
      const m = new T.Mesh(geo, mat(c, { kind: 'stone', glow, noTex: true }));
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      grp.add(m);
    };
    const cyl = new T.CylinderGeometry(0.7, 1, 1, 7);
    const box = new T.BoxGeometry(1, 1, 1);
    const cone = new T.ConeGeometry(1, 1, 7);
    if (i === 0) {
      add(cyl, col, 0, 5.2, 0, 2.0, 10.4, 2.0);
      add(cone, 0x845743, 0, 11.4, 0, 2.5, 2.8, 2.5);
    } else if (i === 1) {
      add(cyl, 0x514435, 0, 10, 1, 3.0, 20, 3.0);
      add(new T.IcosahedronGeometry(1, 0), 0x375640, 0, 22, 1, 9, 5, 9);
    } else if (i === 2) {
      add(cyl, col, 0, 4.5, 0, 5.0, 9, 5.0);
      add(new T.SphereGeometry(4.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x9fc2c9, 0, 9, 0, 1, 1, 1);
    } else if (i === 3) {
      add(box, col, 0, 3.5, 0, 10, 7, 5);
      add(cone, 0x4f7d76, 0, 8.2, 0, 5.5, 2.6, 3.6);
    } else if (i === 4) {
      add(box, col, -4.4, 4.5, 0, 3.3, 9, 5.5);
      add(box, col, 4.4, 4.5, 0, 3.3, 9, 5.5);
      add(box, 0x86645e, 0, 6.8, 0, 7.6, 2.4, 5);
    } else if (i === 6) {
      add(cyl, col, 0, 8, 0, 2.5, 16, 2.5);
      add(new T.IcosahedronGeometry(1, 0), 0xffebbe, 0, 15.2, 0, 1.2, 1.2, 1.2, 0.9);
      add(cone, 0x654f53, 0, 17.5, 0, 3.2, 2.7, 3.2);
    } else if (i === 7) {
      add(box, 0x8e553c, 0, 4, 0, 9.5, 7, 6);
      add(new T.IcosahedronGeometry(1, 0), 0xe89448, 0, 10, 0, 4.5, 3.8, 4.5);
    } else if (i === 8) {
      add(box, col, -4.9, 4.5, 0, 2.5, 9, 4.5);
      add(box, col, 4.9, 4.5, 0, 2.5, 9, 4.5);
      add(box, col, 0, 10, 0, 11, 2.2, 3.4);
    }
    g.add(grp);
    lods.set(i, grp);
  }
  return lods;
}

// #4 Subdivided organic water/lava basin geometry with normalized radial distance in uv.x
function makeBasinGeo(seed = 1) {
  const rings = 10, segs = 56;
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
    const uniforms = {
      phase: { value: 0 },
      tint: { value: new T.Color(c) },
    };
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
