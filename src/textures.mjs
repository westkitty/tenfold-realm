import * as T from 'three';

function hash2(x, y, s = 1) {
  let n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}
function vnoise(x, y, s = 1) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s);
  const c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, s = 1, oct = 3) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, s + i * 19); f *= 2.03; a *= 0.5; }
  return v;
}
function clampByte(v) { return Math.max(0, Math.min(255, Math.round(v))); }

const canvasCache = new Map();
const texCache = new Map();

function getSurfaceCanvases(kind) {
  if (canvasCache.has(kind)) return canvasCache.get(kind);
  const size = 128;
  const cCol = document.createElement('canvas'); cCol.width = cCol.height = size;
  const cBump = document.createElement('canvas'); cBump.width = cBump.height = size;
  const ctxC = cCol.getContext('2d'), ctxB = cBump.getContext('2d');
  const imgC = ctxC.createImageData(size, size), imgB = ctxB.createImageData(size, size);
  const dC = imgC.data, dB = imgB.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const nx = u * 8, ny = v * 8;
      const n1 = fbm(nx, ny, 3, 3);
      const n2 = fbm(nx * 2.5 + 11, ny * 2.5 + 7, 17, 2);
      let lum = 235, h = 128;

      if (kind === 'stone' || kind === 'brick') {
        const rows = kind === 'brick' ? 8 : 4;
        const cols = kind === 'brick' ? 4 : 3;
        const row = Math.floor(v * rows);
        const shift = (row % 2) * 0.5;
        const fu = (u * cols + shift) % 1;
        const fv = (v * rows) % 1;
        const mortar = fu < 0.055 || fv < 0.085;
        const blockVar = hash2(Math.floor(u * cols + shift), row, 5) * 26 - 13;
        lum = mortar ? 172 : 226 + blockVar + (n1 - 0.5) * 30;
        h = mortar ? 45 : 145 + blockVar + (n2 - 0.5) * 55;
      } else if (kind === 'wood') {
        const plank = Math.floor(u * 4);
        const seam = (u * 4) % 1 < 0.04;
        const grain = Math.sin((u * 46 + fbm(u * 6, v * 2, 9, 2) * 5.2) * Math.PI);
        const pv = (hash2(plank, 1, 13) - 0.5) * 22;
        lum = seam ? 156 : 222 + pv + grain * 17 + (n2 - 0.5) * 14;
        h = seam ? 50 : 140 + grain * 28 + (n2 - 0.5) * 24;
      } else if (kind === 'roof') {
        const rows = 8;
        const row = Math.floor(v * rows);
        const fu = (u * 6 + (row % 2) * 0.5) % 1;
        const fv = (v * rows) % 1;
        const edge = fv > 0.88 || fu < 0.04;
        const tint = (hash2(Math.floor(u * 6), row, 21) - 0.5) * 24;
        lum = edge ? 175 : 228 + tint + (n1 - 0.5) * 20;
        h = edge ? 65 : 115 + fv * 85 + (n2 - 0.5) * 25;
      } else if (kind === 'bronze' || kind === 'steel') {
        const brush = fbm(u * 26, v * 4, kind === 'bronze' ? 31 : 41, 3);
        const hammer = Math.sin(u * Math.PI * 10) * Math.sin(v * Math.PI * 10);
        const pat = kind === 'bronze' ? (n1 - 0.5) * 26 + hammer * 8 : (n2 - 0.5) * 16;
        lum = 228 + (brush - 0.5) * 26 + pat;
        h = 128 + (brush - 0.5) * 50 + (kind === 'bronze' ? hammer * 20 : 0);
      } else if (kind === 'sandstone') {
        const strata = Math.sin((v * 14 + n1 * 2.1) * Math.PI);
        lum = 228 + strata * 18 + (n2 - 0.5) * 18;
        h = 128 + strata * 42 + (n2 - 0.5) * 32;
      } else if (kind === 'crystal' || kind === 'ice') {
        const vein = Math.abs(Math.sin((u * 5 + v * 7 + n1 * 1.8) * Math.PI));
        const facet = Math.pow(vein, 0.45);
        lum = 212 + facet * 40 + (n2 - 0.5) * 16;
        h = 90 + facet * 130;
      } else if (kind === 'bark') {
        const furrow = Math.sin((u * 18 + fbm(u * 5, v * 4, 29, 2) * 3.4) * Math.PI);
        lum = 205 + furrow * 34 + (n2 - 0.5) * 20;
        h = 128 + furrow * 78 + (n2 - 0.5) * 26;
      } else if (kind === 'fabric') {
        const weave = (Math.sin(u * Math.PI * 32) + Math.sin(v * Math.PI * 32)) * 0.5;
        lum = 232 + weave * 14 + (n1 - 0.5) * 16;
        h = 128 + weave * 38;
      } else if (kind === 'rune') {
        const dx = u - 0.5, dy = v - 0.5, r = Math.hypot(dx, dy);
        const ring = Math.abs(r - 0.34) < 0.035 || Math.abs(r - 0.22) < 0.025 || (Math.abs(dx) < 0.025 && r < 0.38);
        lum = ring ? 250 : 215 + (n1 - 0.5) * 28;
        h = ring ? 55 : 155 + (n2 - 0.5) * 30;
      } else if (kind === 'obsidian') {
        const band = Math.sin((u * 8 - v * 6 + n1 * 3.0) * Math.PI);
        lum = 216 + band * 26 + (n2 - 0.5) * 20;
        h = 128 + band * 45;
      } else {
        lum = 230 + (n1 - 0.5) * 34 + (n2 - 0.5) * 18;
        h = 128 + (n1 - 0.5) * 60;
      }

      const idx = (y * size + x) * 4;
      const cByte = clampByte(lum);
      const bByte = clampByte(h);
      dC[idx] = dC[idx + 1] = dC[idx + 2] = cByte; dC[idx + 3] = 255;
      dB[idx] = dB[idx + 1] = dB[idx + 2] = bByte; dB[idx + 3] = 255;
    }
  }
  ctxC.putImageData(imgC, 0, 0);
  ctxB.putImageData(imgB, 0, 0);
  const res = { cCol, cBump };
  canvasCache.set(kind, res);
  return res;
}

function buildSurfaceMaps(kind, repeatX = 1, repeatY = 1, needBump = true) {
  const key = `${kind}:${repeatX}:${repeatY}:${needBump ? 1 : 0}`;
  if (texCache.has(key)) return texCache.get(key);
  const { cCol, cBump } = getSurfaceCanvases(kind);

  const map = new T.CanvasTexture(cCol);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;

  let bumpMap = null;
  if (needBump) {
    bumpMap = new T.CanvasTexture(cBump);
    bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
    bumpMap.repeat.set(repeatX, repeatY);
    bumpMap.needsUpdate = true;
  }

  const out = { map, bumpMap };
  texCache.set(key, out);
  return out;
}

const PRESETS = {
  stone: { roughness: 0.86, metalness: 0.04, bumpScale: 0.05 },
  brick: { roughness: 0.88, metalness: 0.03, bumpScale: 0.055 },
  wood: { roughness: 0.78, metalness: 0.02, bumpScale: 0.04 },
  roof: { roughness: 0.85, metalness: 0.02, bumpScale: 0.05 },
  bronze: { roughness: 0.34, metalness: 0.82, bumpScale: 0.025 },
  steel: { roughness: 0.24, metalness: 0.88, bumpScale: 0.02 },
  sandstone: { roughness: 0.86, metalness: 0.02, bumpScale: 0.045 },
  crystal: { roughness: 0.16, metalness: 0.14, bumpScale: 0.035 },
  ice: { roughness: 0.18, metalness: 0.08, bumpScale: 0.03 },
  bark: { roughness: 0.92, metalness: 0.0, bumpScale: 0.05 },
  fabric: { roughness: 0.91, metalness: 0.0, bumpScale: 0.025 },
  rune: { roughness: 0.76, metalness: 0.1, bumpScale: 0.055 },
  obsidian: { roughness: 0.28, metalness: 0.26, bumpScale: 0.03 },
  foliage: { roughness: 0.84, metalness: 0.0, bumpScale: 0.025 },
};

const matStash = new Map();

export function mat(c, glowOrOpts = 0) {
  const opts = typeof glowOrOpts === 'object' && glowOrOpts !== null ? glowOrOpts : { glow: glowOrOpts };
  const glow = opts.glow || 0;
  const kind = opts.kind || 'stone';
  const lambert = opts.lambert !== false && Boolean(opts.lambert || (kind === 'foliage' && glow === 0) || kind === 'obsidian' || kind === 'rune');
  const isPhong = !lambert && (kind === 'crystal' || kind === 'ice');
  const preset = PRESETS[kind] || PRESETS.stone;
  const roughness = opts.roughness ?? preset.roughness;
  const metalness = opts.metalness ?? preset.metalness;
  const flatShading = opts.flatShading ?? (kind === 'crystal' || kind === 'ice' || (kind === 'foliage' && !lambert));
  const transparent = !!opts.transparent;
  const opacity = opts.opacity ?? 1;
  const side = opts.side ?? T.FrontSide;
  const vertexColors = !!opts.vertexColors;
  const rep = opts.repeat || [1, 1];
  const emissiveColor = opts.emissive ?? (glow ? c : 0);
  const noTex = Boolean(opts.noTex);
  const mode = lambert ? 'L' : isPhong ? 'P' : 'S';
  const key = `${mode}:${c}:${glow}:${emissiveColor}:${kind}:${roughness}:${metalness}:${flatShading}:${transparent}:${opacity}:${side}:${vertexColors}:${noTex ? 1 : 0}:${rep[0]}x${rep[1]}`;
  if (matStash.has(key)) return matStash.get(key);

  const maps = noTex ? null : buildSurfaceMaps(kind, rep[0], rep[1], !lambert && !isPhong && glow === 0);
  const m = lambert
    ? new T.MeshLambertMaterial({
        color: c,
        emissive: emissiveColor,
        emissiveIntensity: glow,
        transparent,
        opacity,
        side,
        vertexColors,
        ...(maps ? { map: maps.map } : {}),
      })
    : isPhong
      ? new T.MeshPhongMaterial({
          color: c,
          specular: 0x99aabb,
          shininess: 95,
          flatShading,
          emissive: emissiveColor,
          emissiveIntensity: glow,
          transparent,
          opacity,
          side,
          vertexColors,
          ...(maps ? { map: maps.map } : {}),
        })
      : new T.MeshStandardMaterial({
          color: c,
          flatShading,
          roughness,
          metalness,
          emissive: emissiveColor,
          emissiveIntensity: glow,
          transparent,
          opacity,
          side,
          vertexColors,
          ...(maps ? { map: maps.map, ...(maps.bumpMap && glow === 0 ? { bumpMap: maps.bumpMap, bumpScale: opts.bumpScale ?? preset.bumpScale } : {}) } : {}),
        });
  matStash.set(key, m);
  return m;
}

// Procedural sprite textures (#20 & #21)
const spriteCache = new Map();
function makeCanvasTex(key, size, drawFn) {
  if (spriteCache.has(key)) return spriteCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  drawFn(ctx, size);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteCache.set(key, tex);
  return tex;
}

export function softGlowTex() {
  return makeCanvasTex('glow', 64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,248,230,0.62)');
    g.addColorStop(0.65, 'rgba(255,235,190,0.16)');
    g.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

export function snowflakeTex() {
  return makeCanvasTex('snow', 64, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.4, 'rgba(235,248,255,0.65)');
    g.addColorStop(1, 'rgba(210,235,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.lineTo(c + Math.cos(a) * 22, c + Math.sin(a) * 22);
      ctx.stroke();
    }
  });
}

export function leafTex() {
  return makeCanvasTex('leaf', 64, (ctx, s) => {
    ctx.translate(s / 2, s / 2);
    ctx.rotate(-0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(18, -6, 0, 24);
    ctx.quadraticCurveTo(-18, -6, 0, -24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,120,80,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 22);
    ctx.stroke();
  });
}

export function rainTex() {
  return makeCanvasTex('rain', 32, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(230,245,255,0.95)');
    g.addColorStop(1, 'rgba(200,230,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s * 0.43, 0, s * 0.14, s);
  });
}

export function sparkTex() {
  return makeCanvasTex('spark', 64, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,240,200,0.85)');
    g.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(c, 4); ctx.lineTo(c + 4, c - 4); ctx.lineTo(s - 4, c); ctx.lineTo(c + 4, c + 4);
    ctx.lineTo(c, s - 4); ctx.lineTo(c - 4, c + 4); ctx.lineTo(4, c); ctx.lineTo(c - 4, c - 4);
    ctx.closePath();
    ctx.fill();
  });
}

export function contactShadowTex() {
  return makeCanvasTex('cshadow', 64, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(10,12,18,0.62)');
    g.addColorStop(0.55, 'rgba(10,12,18,0.28)');
    g.addColorStop(1, 'rgba(10,12,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

// #2 Procedural PMREM environment maps
export function createEnvMaps(renderer) {
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  function bakeEnv(stops, sunSpot) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    for (const [p, col] of stops) g.addColorStop(p, col);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 64);
    if (sunSpot) {
      const [sx, sy, sr, scol] = sunSpot;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      sg.addColorStop(0, scol);
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 128, 64);
    }
    const eq = new T.CanvasTexture(cv);
    eq.mapping = T.EquirectangularReflectionMapping;
    eq.colorSpace = T.SRGBColorSpace;
    const rt = pmrem.fromEquirectangular(eq);
    eq.dispose();
    return rt.texture;
  }

  const maps = {
    day: bakeEnv([[0, '#3e6289'], [0.45, '#b8b29c'], [0.55, '#7e6f56'], [1, '#312b24']], [28, 18, 22, 'rgba(255,236,184,0.95)']),
    deep: bakeEnv([[0, '#13112d'], [0.48, '#3f3b7c'], [0.6, '#272348'], [1, '#121024']], [64, 24, 24, 'rgba(164,150,255,0.75)']),
    astral: bakeEnv([[0, '#120e33'], [0.48, '#4e3f87'], [0.6, '#241c4a'], [1, '#110c24']], [92, 16, 26, 'rgba(241,196,255,0.85)']),
    interior: bakeEnv([[0, '#231e2c'], [0.5, '#59473d'], [0.7, '#342c28'], [1, '#1a171c']], [64, 30, 24, 'rgba(255,204,128,0.65)']),
  };
  pmrem.dispose();
  return maps;
}
