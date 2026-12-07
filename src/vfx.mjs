import * as T from 'three';
import { R, center, ground, rng } from './world.mjs';
import { snowflakeTex, leafTex, rainTex, sparkTex, softGlowTex } from './textures.mjs';

// #17 Procedural Sky Dome with dynamic sun/moon, FBM clouds, twinkling stars & Frostcrown aurora
export function createSky(scene) {
  const skyGeo = new T.SphereGeometry(395, 32, 22);
  const skyUni = {
    top: { value: new T.Color(0x526886) },
    low: { value: new T.Color(0xe2b980) },
    glow: { value: 1 },
    t: { value: 0 },
    stars: { value: 0 },
    uSunDir: { value: new T.Vector3(-0.62, 0.45, -0.64) },
    uMoonDir: { value: new T.Vector3(0.62, 0.35, 0.64) },
    uAurora: { value: 0 },
    uAstral: { value: 0 },
  };
  const sky = new T.Mesh(
    skyGeo,
    new T.ShaderMaterial({
      uniforms: skyUni,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 p;
uniform vec3 top,low,uSunDir,uMoonDir;
uniform float t,glow,stars,uAurora,uAstral;
float h(vec3 c){return fract(sin(dot(c,vec3(127.1,311.7,67.3)))*43758.5453);}
vec3 h3(vec3 c){return vec3(h(c),h(c+19.3),h(c+47.7));}
float vnoise2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);float a=h(vec3(i,1.)),b=h(vec3(i+vec2(1.,0.),1.)),c=h(vec3(i+vec2(0.,1.),1.)),d=h(vec3(i+vec2(1.,1.),1.));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm2(vec2 q){return vnoise2(q)*.55+vnoise2(q*2.07+4.3)*.28+vnoise2(q*4.31+9.1)*.17;}
float starLayer(vec3 d,float scale,float thresh){
  vec3 id=floor(d*scale);
  vec3 f=fract(d*scale)-0.5;
  vec3 rnd=h3(id);
  float pick=step(thresh,rnd.x);
  float distToStar=length(f-(rnd-0.5)*0.55);
  float tw=0.72+0.28*sin(t*2.4+rnd.y*30.0);
  return pick*smoothstep(0.32,0.02,distToStar)*tw;
}
void main(){
  vec3 d=normalize(p);
  float y=max(d.y,0.);
  vec3 bg=mix(low,top,smoothstep(0.,.70,y));
  vec3 sDir=normalize(uSunDir);
  float sun=max(0.,dot(d,sDir));
  bg+=vec3(.42,.26,.11)*pow(sun,18.)*glow+vec3(1.0,.76,.42)*smoothstep(.996,.9992,sun)*glow;
  vec3 mDir=normalize(uMoonDir);
  float moon=max(0.,dot(d,mDir));
  bg+=vec3(.55,.68,.88)*smoothstep(.9972,.9992,moon)*clamp(stars,0.,1.)*0.9;
  bg+=vec3(.16,.22,.34)*pow(moon,14.)*clamp(stars,0.,1.)*0.45;
  if(y>0.01 && uAstral<0.5){
    vec2 cloudUv=d.xz/(y+0.22)*1.35+vec2(t*0.008,-t*0.005);
    float cl=fbm2(cloudUv);
    float clMask=smoothstep(0.49,0.78,cl)*smoothstep(0.01,0.22,y)*(1.-smoothstep(0.62,0.98,y));
    vec3 cloudCol=mix(mix(low,vec3(0.84,0.85,0.83),0.45),vec3(1.0,0.88,0.68),pow(sun,6.)*glow*0.65);
    bg=mix(bg,cloudCol,clMask*0.42);
  }
  if(stars>0.01){
    float s1=starLayer(d,115.0,0.962);
    float s2=starLayer(d+0.37,190.0,0.975)*0.65;
    float horizonFade=smoothstep(0.02,0.25,y);
    bg+=vec3(.82,.87,1.)*(s1+s2)*stars*horizonFade;
    if(uAstral>0.1){
      float band=exp(-pow((d.y*0.65-d.x*0.55+0.1)*3.4,2.0));
      float neb=fbm2(d.xz*2.4+d.xy*1.7);
      bg+=mix(vec3(0.24,0.16,0.46),vec3(0.42,0.28,0.58),neb)*band*uAstral*0.48;
    }
  }
  if(uAurora>0.02 && y>0.04){
    float wave=sin(d.x*7.5+t*0.24+sin(d.z*5.0)*1.4)*0.5+0.5;
    float curtain=exp(-pow((y-0.28-wave*0.14)*7.5,2.0))*smoothstep(0.35,0.85,fbm2(vec2(d.x*4.2+t*0.05,d.z*3.1)));
    vec3 aurCol=mix(vec3(0.24,0.92,0.68),vec3(0.54,0.38,0.95),wave);
    bg+=aurCol*curtain*uAurora*0.55;
  }
  gl_FragColor=vec4(bg,1.);
}`,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  return { sky, skyUni };
}

// #18 Pooled local PointLights dynamically bound to nearest anchors
export class PointLightPool {
  constructor(scene, count = 5) {
    this.lights = Array.from({ length: count }, () => {
      const l = new T.PointLight(0xffd088, 0, 18, 1.8);
      l.visible = false;
      scene.add(l);
      return l;
    });
    this.anchors = [];
  }
  update(layer, px, py, pz, enabled) {
    if (!enabled) {
      for (const l of this.lights) { l.visible = false; l.intensity = 0; }
      return;
    }
    const candidates = [];
    for (const a of this.anchors) {
      if (a.l !== layer) continue;
      const dx = a.x - px, dy = a.y - py, dz = a.z - pz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 2300) candidates.push({ a, d2 });
    }
    candidates.sort((u, v) => u.d2 - v.d2);
    for (let k = 0; k < this.lights.length; k++) {
      const l = this.lights[k];
      if (k < candidates.length) {
        const a = candidates[k].a;
        l.visible = true;
        l.position.set(a.x, a.y, a.z);
        l.color.setHex(a.color);
        l.intensity = a.intensity;
        l.distance = a.distance;
      } else {
        l.visible = false;
        l.intensity = 0;
      }
    }
  }
}

// #18 Valley mist patches for Whispering Mire & Elderwood
export function buildMist(g) {
  const mistMats = [];
  const makeSheet = (x, y, z, rx, rz, col, op = 0.24) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(rx, rz),
      new T.MeshBasicMaterial({
        map: softGlowTex(),
        color: col,
        transparent: true,
        opacity: op,
        depthWrite: false,
        side: T.DoubleSide,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
    mistMats.push(m);
  };
  for (const [dx, dz, s, op] of [[12, 8, 42, 0.22], [-18, -14, 38, 0.20], [22, -10, 46, 0.25]]) {
    const X = R[3].x + dx, Z = R[3].z + dz;
    makeSheet(X, ground(X, Z, 0) + 0.9, Z, s, s, 0x8ad9c2, op);
  }
  for (const [dx, dz, s, op] of [[-14, 14, 36, 0.16], [16, -12, 36, 0.16]]) {
    const X = R[1].x + dx, Z = R[1].z + dz;
    makeSheet(X, ground(X, Z, 0) + 1.1, Z, s, s, 0x9fc9ab, op);
  }
  return mistMats;
}

// #19 Bespoke Spell, Slash, Arrow & Telegraph VFX
export class VFXSystem {
  constructor(scene) {
    this.group = new T.Group();
    scene.add(this.group);
    this.items = [];
  }

  _push(mesh, life, updateFn) {
    this.group.add(mesh);
    this.items.push({ m: mesh, t: life, max: life, fn: updateFn });
    if (this.items.length > 48) {
      const old = this.items.shift();
      old.m.removeFromParent();
      if (old.m.geometry) old.m.geometry.dispose();
      if (old.m.material) old.m.material.dispose();
    }
  }

  spawnRing(x, y, z, col, scale = 1, life = 0.55) {
    const m = new T.Mesh(
      new T.TorusGeometry(0.45, 0.04, 6, 22),
      new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending })
    );
    m.position.set(x, y, z);
    this._push(m, life, (it, p) => {
      it.m.scale.setScalar((0.5 + p * 1.4) * scale);
      it.m.material.opacity = (1 - p) * 0.9;
    });
  }

  spawnTelegraph(x, y, z, radius = 2.8, life = 0.85) {
    const grp = new T.Group();
    grp.position.set(x, y + 0.08, z);
    const outer = new T.Mesh(
      new T.RingGeometry(radius * 0.82, radius, 28),
      new T.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })
    );
    outer.rotation.x = -Math.PI / 2;
    const fill = new T.Mesh(
      new T.CircleGeometry(radius * 0.82, 28),
      new T.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false })
    );
    fill.rotation.x = -Math.PI / 2;
    grp.add(outer, fill);
    this.group.add(grp);
    this.items.push({
      m: grp,
      t: life,
      max: life,
      fn: (_it, p) => {
        fill.scale.setScalar(0.2 + p * 0.8);
        outer.material.opacity = 0.85 * (1 - p * 0.6);
        fill.material.opacity = 0.35 * (1 - p * 0.5);
      },
    });
  }

  spawnSlash(x, y, z, yaw, col = 0xffdfa8) {
    const m = new T.Mesh(
      new T.RingGeometry(0.65, 0.95, 16, 1, -0.9, 1.8),
      new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })
    );
    m.position.set(x + Math.sin(yaw) * 1.35, y + 1.25, z - Math.cos(yaw) * 1.35);
    m.rotation.set(0.55, -yaw, -0.45);
    this._push(m, 0.24, (it, p) => {
      it.m.scale.setScalar(0.85 + p * 0.7);
      it.m.rotation.z = -0.45 + p * 1.4;
      it.m.material.opacity = (1 - p) * 0.88;
    });
  }

  spawnArrow(sx, sy, sz, tx, ty, tz) {
    const g = new T.Group();
    const shaft = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.75, 5), new T.MeshBasicMaterial({ color: 0xffe4b5 }));
    shaft.rotation.x = Math.PI / 2;
    g.add(shaft);
    g.position.set(sx, sy, sz);
    g.lookAt(tx, ty, tz);
    this.group.add(g);
    this.items.push({
      m: g,
      t: 0.28,
      max: 0.28,
      fn: (it, p) => {
        it.m.position.set(sx + (tx - sx) * p, sy + (ty - sy) * p, sz + (tz - sz) * p);
      },
    });
  }

  spawnSpell(idx, x, y, z, yaw, tx, ty, tz, colHex) {
    const fx = x + Math.sin(yaw) * 1.8, fy = y + 1.25, fz = z - Math.cos(yaw) * 1.8;
    const col = new T.Color(colHex);
    if (idx === 0) {
      // Fire: fireball + rising ember burst
      const endX = tx ?? (x + Math.sin(yaw) * 9), endY = ty ?? fy, endZ = tz ?? (z - Math.cos(yaw) * 9);
      const orb = new T.Mesh(new T.IcosahedronGeometry(0.28, 1), new T.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.95 }));
      orb.position.set(fx, fy, fz);
      this._push(orb, 0.36, (it, p) => {
        it.m.position.set(fx + (endX - fx) * p, fy + (endY - fy) * p, fz + (endZ - fz) * p);
        it.m.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.9);
        it.m.material.opacity = 1 - p * 0.85;
      });
      this.spawnRing(endX, endY, endZ, 0xff7038, 1.8, 0.48);
    } else if (idx === 1) {
      // Frost: radial ice shard burst
      const endX = tx ?? (x + Math.sin(yaw) * 4.5), endY = ty ?? (y + 0.3), endZ = tz ?? (z - Math.cos(yaw) * 4.5);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const spike = new T.Mesh(new T.ConeGeometry(0.14, 0.85, 5), new T.MeshBasicMaterial({ color: 0x9cf0ff, transparent: true, opacity: 0.9 }));
        spike.position.set(endX + Math.cos(a) * 0.8, endY + 0.3, endZ + Math.sin(a) * 0.8);
        spike.rotation.set(0.45 * Math.sin(a), 0, -0.45 * Math.cos(a));
        this._push(spike, 0.55, (it, p) => {
          it.m.scale.setScalar(0.5 + p * 0.9);
          it.m.material.opacity = 0.9 * (1 - p);
        });
      }
    } else if (idx === 2) {
      // Light: radiant ascending starburst flare
      const flare = new T.Sprite(new T.SpriteMaterial({ map: sparkTex(), color: 0xffe8a6, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }));
      flare.position.set(fx, fy + 0.3, fz);
      this._push(flare, 0.72, (it, p) => {
        it.m.scale.setScalar(2.4 + p * 3.8);
        it.m.material.opacity = (1 - p) * 0.95;
      });
      this.spawnRing(fx, fy, fz, col, 1.5, 0.6);
    } else if (idx === 3) {
      // Force: double horizontal kinetic shockwave
      for (const dly of [1.1, 2.2]) {
        const r = new T.Mesh(new T.RingGeometry(0.4, 0.68, 24), new T.MeshBasicMaterial({ color: 0xc1a0ff, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
        r.position.set(fx, fy, fz);
        r.lookAt(fx + Math.sin(yaw), fy, fz - Math.cos(yaw));
        this._push(r, 0.45, (it, p) => {
          it.m.scale.setScalar(0.6 + p * dly * 2.2);
          it.m.position.x += Math.sin(yaw) * 0.08;
          it.m.position.z -= Math.cos(yaw) * 0.08;
          it.m.material.opacity = 1 - p;
        });
      }
    } else if (idx === 4) {
      // Renewal: spiraling emerald healing motes
      for (let k = 0; k < 5; k++) {
        const mote = new T.Sprite(new T.SpriteMaterial({ map: softGlowTex(), color: 0x8ee5a1, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
        const a0 = k * 1.25;
        mote.position.set(x + Math.cos(a0) * 0.8, y + 0.4, z + Math.sin(a0) * 0.8);
        this._push(mote, 0.85, (it, p) => {
          const a = a0 + p * 5.0;
          it.m.position.set(x + Math.cos(a) * (0.9 - p * 0.3), y + 0.4 + p * 1.8, z + Math.sin(a) * (0.9 - p * 0.3));
          it.m.scale.setScalar(0.55 * (1 - p * 0.5));
          it.m.material.opacity = 1 - p;
        });
      }
    } else {
      // Starstep: violet starlight rift ring
      this.spawnRing(x, y + 1.1, z, 0xffa4d5, 2.1, 0.58);
      this.spawnRing(fx, fy, fz, 0xb8a0ff, 1.4, 0.48);
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t -= dt;
      if (it.t <= 0) {
        it.m.removeFromParent();
        it.m.traverse((n) => {
          if (n.geometry) n.geometry.dispose();
          if (n.material) n.material.dispose();
        });
        this.items.splice(i, 1);
      } else {
        const p = 1 - it.t / it.max;
        it.fn(it, p);
      }
    }
  }
}

// #20 Textured particle weather across all biomes + animated wildlife flocks
export class WeatherSystem {
  constructor(scene) {
    const rand = rng(523);
    this.count = 220;
    this.drops = new Float32Array(this.count * 3);
    this.seeds = Array.from({ length: this.count }, () => [(rand() - 0.5) * 40, rand() * 19, (rand() - 0.5) * 38]);
    this.geo = new T.BufferGeometry();
    this.geo.setAttribute('position', new T.BufferAttribute(this.drops, 3));
    this.maps = {
      snow: snowflakeTex(),
      leaf: leafTex(),
      rain: rainTex(),
      spark: sparkTex(),
      glow: softGlowTex(),
    };
    this.mat = new T.PointsMaterial({
      color: 0xffdb9a,
      map: this.maps.glow,
      size: 0.28,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    this.points = new T.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  update(current, layer, elapsed, camPos, quiet) {
    if (quiet) { this.points.visible = false; return; }
    this.points.visible = true;
    const storm = Math.sin(elapsed * 0.036 + current * 0.8);
    let tex = this.maps.glow, col = 0xffe4a0, size = 0.24, op = 0.52, speed = 0.35, dir = -1, drift = 0.14;

    if (layer >= 3) {
      tex = this.maps.glow; col = 0xd9cbb8; size = 0.16; op = 0.34; speed = 0.18; drift = 0.06;
    } else if (current === 2) {
      tex = this.maps.snow; col = 0xdff2ff; size = 0.36; op = 0.72; speed = 1.65; drift = 0.16;
    } else if (current === 6 && storm > 0.1) {
      tex = this.maps.rain; col = 0xb8d8ef; size = 0.42; op = 0.48; speed = 9.5; drift = 0.36;
    } else if (current === 4) {
      tex = this.maps.spark; col = 0xff9352; size = 0.28; op = 0.75; speed = 0.9; dir = 1; drift = 0.18;
    } else if (current === 7) {
      tex = this.maps.leaf; col = 0xf5a24c; size = 0.34; op = 0.82; speed = 1.25; drift = 0.28;
    } else if (current === 3) {
      tex = this.maps.glow; col = 0x9bffc2; size = 0.28; op = 0.65; speed = 0.32; dir = 1; drift = 0.12;
    } else if (current === 8) {
      tex = this.maps.glow; col = 0xdec092; size = 0.18; op = 0.42; speed = 0.45; drift = 0.65;
    } else if (current === 9 || current === 5) {
      tex = this.maps.spark; col = current === 9 ? 0xf1bbe7 : 0xb2a6ff; size = 0.26; op = 0.7; speed = 0.25; drift = 0.08;
    } else if (current === 0 || current === 1) {
      tex = this.maps.glow; col = current === 0 ? 0xffdf94 : 0xb8ebb0; size = 0.22; op = 0.46; speed = 0.28; drift = 0.14;
    }

    if (this.mat.map !== tex) { this.mat.map = tex; this.mat.needsUpdate = true; }
    this.mat.color.setHex(col);
    this.mat.size = size;
    this.mat.opacity = op;

    for (let j = 0; j < this.count; j++) {
      const a = this.seeds[j];
      const dy = ((a[1] + dir * elapsed * speed) % 19 + 19) % 19;
      this.drops[j * 3] = camPos.x + a[0] + Math.sin(elapsed * 0.78 + j) * 0.6 + (19 - dy) * drift;
      this.drops[j * 3 + 1] = camPos.y + dy - 4.0;
      this.drops[j * 3 + 2] = camPos.z + a[2] + Math.cos(elapsed * 0.41 + j) * 0.8;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// #20 Animated flocks (soaring birds, fluttering moths, rising embers) replacing static specks
export function buildWildlife(regionOf) {
  const flocks = [];
  const rand = rng(9123);
  const wingGeo = new T.BufferGeometry();
  wingGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.14, 0.38, 0.06, -0.05, 0, 0, -0.14], 3));
  wingGeo.computeVertexNormals();

  for (let i = 0; i < 10; i++) {
    const [X, Z, L] = center(i);
    if (L === 2) continue;
    const G = regionOf(i);
    const isMoth = [1, 3, 5, 7].includes(i);
    const isBird = [0, 2, 6, 8].includes(i);
    const h0 = ground(X, Z, L);

    for (let j = 0; j < 5; j++) {
      const grp = new T.Group();
      if (isBird) {
        const wMat = new T.MeshBasicMaterial({ color: i === 6 ? 0xeef3f5 : 0x3b3332, side: T.DoubleSide });
        const wL = new T.Mesh(wingGeo, wMat); wL.scale.x = -1;
        const wR = new T.Mesh(wingGeo, wMat);
        grp.add(wL, wR);
        G.add(grp);
        flocks.push({ grp, wL, wR, kind: 'bird', i, l: L, cx: X + 6, cy: h0 + 13 + j * 1.4, cz: Z - 4, rad: 14 + j * 2.5, off: j * 1.2 + rand() * 3 });
      } else if (isMoth) {
        const mMat = new T.MeshBasicMaterial({ color: R[i].accent, side: T.DoubleSide, transparent: true, opacity: 0.88 });
        const wL = new T.Mesh(wingGeo, mMat); wL.scale.set(-0.42, 0.42, 0.42);
        const wR = new T.Mesh(wingGeo, mMat); wR.scale.set(0.42, 0.42, 0.42);
        grp.add(wL, wR);
        G.add(grp);
        flocks.push({ grp, wL, wR, kind: 'moth', i, l: L, cx: X + 18 - j * 2.4, cy: h0 + 1.8 + j * 0.25, cz: Z - 11 + j * 1.8, rad: 2.2, off: j * 0.9 + rand() * 4 });
      } else {
        const eMat = new T.MeshBasicMaterial({ color: 0xff8545 });
        const spark = new T.Mesh(new T.OctahedronGeometry(0.14, 0), eMat);
        grp.add(spark);
        G.add(grp);
        flocks.push({ grp, kind: 'ember', i, l: L, cx: X + 16 - j * 3.0, cy: h0 + 1.4, cz: Z - 12 + j * 2.2, rad: 2.0, off: j * 1.1 });
      }
    }
  }
  return flocks;
}

export function updateWildlife(flocks, layer, elapsed, quiet) {
  for (const f of flocks) {
    if (f.l !== layer) continue;
    f.grp.visible = !quiet;
    if (quiet) continue;
    if (f.kind === 'bird') {
      const a = elapsed * 0.36 + f.off;
      const nx = f.cx + Math.cos(a) * f.rad, nz = f.cz + Math.sin(a) * f.rad;
      f.grp.position.set(nx, f.cy + Math.sin(elapsed * 0.9 + f.off) * 1.1, nz);
      f.grp.rotation.y = -a;
      const flap = Math.sin(elapsed * 7.5 + f.off) * 0.55;
      f.wL.rotation.z = -flap;
      f.wR.rotation.z = flap;
    } else if (f.kind === 'moth') {
      const a = elapsed * 1.3 + f.off;
      f.grp.position.set(f.cx + Math.sin(a) * f.rad, f.cy + Math.sin(elapsed * 2.4 + f.off) * 0.45, f.cz + Math.cos(a * 0.8) * f.rad);
      f.grp.rotation.y = a;
      const flap = Math.sin(elapsed * 16 + f.off) * 0.7;
      f.wL.rotation.z = -flap;
      f.wR.rotation.z = flap;
    } else {
      const cycle = ((elapsed * 0.65 + f.off) % 3.5);
      f.grp.position.set(f.cx + Math.sin(elapsed * 1.5 + f.off) * 0.8, f.cy + cycle * 2.1, f.cz + Math.cos(elapsed * 1.2 + f.off) * 0.8);
      f.grp.rotation.y = elapsed * 2;
    }
  }
}

// #21 Lightweight quarter-res selective bloom & subtle biome vignette pass
export class BloomPass {
  constructor(renderer) {
    this.renderer = renderer;
    const type = renderer.capabilities.isWebGL2 ? T.HalfFloatType : T.UnsignedByteType;
    this.rtScene = new T.WebGLRenderTarget(1, 1, { type, colorSpace: T.LinearSRGBColorSpace });
    this.rtA = new T.WebGLRenderTarget(1, 1, { type, colorSpace: T.LinearSRGBColorSpace });
    this.rtB = new T.WebGLRenderTarget(1, 1, { type, colorSpace: T.LinearSRGBColorSpace });
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new T.PlaneGeometry(2, 2);

    this.threshMat = new T.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uThresh: { value: 0.92 } },
      depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uThresh;varying vec2 vUv;
void main(){
  vec3 c=texture2D(tDiffuse,vUv).rgb;
  float l=dot(c,vec3(0.2126,0.7152,0.0722));
  float s=smoothstep(uThresh,uThresh+0.45,l);
  gl_FragColor=vec4(c*s,1.);
}`,
    });

    this.blurMat = new T.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uStep: { value: new T.Vector2(0.002, 0) } },
      depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 uStep;varying vec2 vUv;
void main(){
  vec3 sum=texture2D(tDiffuse,vUv).rgb*0.227;
  sum+=texture2D(tDiffuse,vUv+uStep*1.38).rgb*0.316;
  sum+=texture2D(tDiffuse,vUv-uStep*1.38).rgb*0.316;
  sum+=texture2D(tDiffuse,vUv+uStep*3.23).rgb*0.070;
  sum+=texture2D(tDiffuse,vUv-uStep*3.23).rgb*0.070;
  gl_FragColor=vec4(sum,1.);
}`,
    });

    this.compMat = new T.ShaderMaterial({
      uniforms: {
        tScene: { value: this.rtScene.texture },
        tBloom: { value: this.rtA.texture },
        uBloomStr: { value: 0.42 },
        uHurt: { value: 0 },
      },
      depthTest: false, depthWrite: false, toneMapped: true,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D tScene,tBloom;uniform float uBloomStr,uHurt;varying vec2 vUv;
void main(){
  vec3 base=texture2D(tScene,vUv).rgb;
  vec3 bloom=texture2D(tBloom,vUv).rgb;
  vec3 col=base+bloom*uBloomStr;
  float d=length(vUv-0.5);
  col*=1.-smoothstep(0.46,0.95,d)*0.18;
  col=mix(col,vec3(0.85,0.12,0.14),smoothstep(0.28,0.78,d)*uHurt*0.6);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });

    this.postScene = new T.Scene();
    this.quad = new T.Mesh(this.quadGeo, this.threshMat);
    this.postScene.add(this.quad);
  }

  resize(w, h, dpr) {
    const rw = Math.max(1, Math.floor(w * dpr)), rh = Math.max(1, Math.floor(h * dpr));
    const bw = Math.max(1, Math.floor(rw * 0.25)), bh = Math.max(1, Math.floor(rh * 0.25));
    this.rtScene.setSize(rw, rh);
    this.rtA.setSize(bw, bh);
    this.rtB.setSize(bw, bh);
    this.bw = bw;
    this.bh = bh;
  }

  render(scene, camera, enableBloom, hurt = 0) {
    if (!enableBloom) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, camera);
      return;
    }
    this.renderer.setRenderTarget(this.rtScene);
    this.renderer.render(scene, camera);

    this.quad.material = this.threshMat;
    this.threshMat.uniforms.tDiffuse.value = this.rtScene.texture;
    this.renderer.setRenderTarget(this.rtA);
    this.renderer.render(this.postScene, this.cam);

    this.quad.material = this.blurMat;
    this.blurMat.uniforms.tDiffuse.value = this.rtA.texture;
    this.blurMat.uniforms.uStep.value.set(1.5 / (this.bw || 256), 0);
    this.renderer.setRenderTarget(this.rtB);
    this.renderer.render(this.postScene, this.cam);

    this.blurMat.uniforms.tDiffuse.value = this.rtB.texture;
    this.blurMat.uniforms.uStep.value.set(0, 1.5 / (this.bh || 256));
    this.renderer.setRenderTarget(this.rtA);
    this.renderer.render(this.postScene, this.cam);

    this.quad.material = this.compMat;
    this.compMat.uniforms.uHurt.value = hurt;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.cam);
  }
}
