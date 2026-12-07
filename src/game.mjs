import * as T from 'three';
import {
  R,
  SURFACE,
  D,
  SPELLS,
  MECH,
  BOSSES,
  clamp,
  dist,
  riverX,
  riverDist,
  center,
  ground,
  zone,
  fresh,
  have,
  gate,
  eligibleSky,
  complete,
  storeItem,
  transact,
  recipe,
  shops,
  rng,
} from './world.mjs';
import {
  mesh,
  water,
  landmark,
  landscape,
  marker,
  flora,
  village,
  figure,
  landmarksDetail,
  lightAnchors,
  glowSprites,
  smokeAnchors,
  distantLods,
} from './art.mjs';
import { createEnvMaps } from './textures.mjs';
import { windUniforms, vortexUniforms } from './geometries.mjs';
import { buildRiver, waterSkyUniforms } from './terrain.mjs';
import { buildWaymarkers } from './landmarks.mjs';
import { mergeStatic } from './mergeStatic.mjs';
import { WildlifeSystem } from './wildlife.mjs';
import { animateNPC, animateEnemy } from './creatures.mjs';
import { createViewmodel, updateViewmodel } from './weapons.mjs';
import {
  createSky,
  PointLightPool,
  VFXSystem,
  WeatherSystem,
} from './vfx.mjs';
import { iconEl, renderAtlas } from './icons.mjs';
import { Sound } from './sound.mjs';

const $ = (id) => document.getElementById(id);
const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
const textbox = (t, s, c) => { const n = el(t, c); n.textContent = s; return n; };
const KEY = 'tenfold-realm/v1';
const PREF = 'tenfold-realm/settings/v1';
const SLOTS = ['Ironblade', 'Hunting Bow', 'Forgeblade'];

const stateStore = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};
function read(k) { try { return JSON.parse(stateStore.get(k)); } catch { return null; } }

let incoming = read(KEY), s = fresh();
if (incoming?.v !== 1 || !Array.isArray(incoming.p) || !Array.isArray(incoming.done)) incoming = null;
if (read(PREF)) Object.assign(s.settings, read(PREF));
if (matchMedia('(prefers-reduced-motion: reduce)').matches && !read(PREF)) s.settings.quiet = true;

const canvas = $('view'), hurtEl = $('hurt-vignette'), sound = new Sound(), rand = rng(7314);
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch {
  $('failure').textContent = 'WebGL could not start. Enable hardware acceleration in Chrome, Brave, or Safari and reopen this file.';
  $('new').disabled = true;
  throw new Error('WebGL unavailable');
}
renderer.setClearColor(0x6491a1);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;

const envMaps = createEnvMaps(renderer);

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(66, 1, 0.08, 490);
scene.environment = envMaps.day;
scene.environmentIntensity = 0.72;

const sun = new T.DirectionalLight(0xffdfbe, 2.25);
sun.position.set(-60, 92, 39);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 175;
sun.shadow.camera.left = -42;
sun.shadow.camera.right = 42;
sun.shadow.camera.top = 42;
sun.shadow.camera.bottom = -42;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.024;
scene.add(sun);
scene.add(sun.target);

const ambient = new T.HemisphereLight(0xe3ebff, 0x6b4941, 1.48);
scene.add(ambient);

const { sky, skyUni } = createSky(scene);
scene.fog = new T.FogExp2(0x91a69d, 0.0072);

// Forward-offset lookLight so Light spell illuminates stone without blowing out viewmodel
const lookLight = new T.PointLight(0xffdf93, 0, 28, 1.45);
scene.add(lookLight);

const lightPool = new PointLightPool(scene, 2);
lightPool.anchors = lightAnchors;

const layerGroups = new Map();
const regionGroups = new Map();
const landmarks = [];
const waterMeshes = [];
const objects = [];
const enemies = [];
const collision = [];
const people = [];
let riverMesh = null;
let wildlifeSys = null;
let persistentNodes = [];
let dormantNodes = [];

const pxz = (i, dx = 0, dz = 0) => [R[i].x + dx, R[i].z + dz, i === 5 ? 1 : i === 9 ? 2 : 0];
const ui = { panel: '', photo: false, ban: 0, last: null };
let started = false, layer = 0, current = 0, x = 5, z = 18, y = ground(x, z), yaw = 0, pitch = 0, vy = 0, grounded = true;
let elapsed = 0, clock = 11.3, phase = 0, focus = null, enemy = null, lightTime = 0, cooldown = 0, flash = 0, dodge = 0;
let guard = false, walkBeat = 0, heat = 0, waypoint = null, trade = null, paused = false, w = 0, h = 0, hurtFlash = 0, smokeTimer = 0, movingHoriz = 0;
const respawn = { x: 5, z: 18, l: 0 };
const keys = new Set();
const forward = new T.Vector3(), pos = new T.Vector3(), sunDirVec = new T.Vector3(), moonDirVec = new T.Vector3();
const TMP_NIGHT_TOP = new T.Color(0x181f44), TMP_NIGHT_LOW = new T.Color(0x273552);

const gOf = (l) => {
  if (!layerGroups.has(l)) { const g = new T.Group(); scene.add(g); layerGroups.set(l, g); }
  return layerGroups.get(l);
};
const regionOf = (i) => {
  if (!regionGroups.has(i)) { const [, , l] = center(i); const g = new T.Group(); gOf(l).add(g); regionGroups.set(i, g); }
  return regionGroups.get(i);
};

function at(i, k, n, dx, dz, extra = {}) {
  const [X, Z, l] = pxz(i, dx, dz);
  const Y = ground(X, Z, l);
  const g = regionOf(i), r = R[i];
  const o = { i, id: i + '-' + k, n, k, x: X, z: Z, y: Y, l, available: () => true, ...extra };
  if (k === 'npc') {
    o.base = [X, Z];
    o.mesh = figure(g, X, Y, Z, r.accent, i, false, false);
    people.push(o);
  } else if (k === 'enemy') {
    o.mesh = figure(g, X, Y, Z, r.accent, i, true, !!o.boss);
    o.home = [X, Z];
    o.hp = o.boss ? ([4, 5, 8, 9].indexOf(i) * 23 + 76) : 26 + i * 3;
    o.max = o.hp;
    o.attack = 1.1;
    o.wind = 0;
    enemies.push(o);
  } else {
    const mk = ['exit', 'sky', 'interior'].includes(k) ? 'portal' : k === 'resource' ? 'plant' : k === 'cache' ? 'supply' : k === 'site' ? 'site' : k;
    o.mesh = marker(g, r.accent, X, Y, Z, mk, i);
    if (['record', 'secret', 'resource', 'cache', 'exit', 'sky', 'interior', 'star'].includes(k)) {
      o.mesh.userData.noMerge = true;
    }
  }
  objects.push(o);
  return o;
}

function indoor(l, k, n, ix, iz, extra = {}) {
  const i = D[l - 3][0];
  const o = { i, id: 'inside-' + l + '-' + k, n, k, x: ix, z: iz, l, y: 0, available: () => true, ...extra };
  o.mesh = marker(gOf(l), R[i].accent, ix, 0, iz, k === 'exit' ? 'portal' : k === 'cache' ? 'supply' : k, i);
  o.mesh.userData.noMerge = true;
  objects.push(o);
  return o;
}

function addPond(i, dx, dz, sx, sz, color, isLava = false) {
  const [X, Z, l] = pxz(i, dx, dz);
  const py = ground(X, Z, l) + 0.34;
  const object = water(regionOf(i), color, X, py, Z, sx, sz, isLava);
  waterMeshes.push({ m: object, l, i, x: X, z: Z, y: py, sx, sz });
  return object;
}

function populate() {
  for (let l = 0; l < 9; l++) landscape(gOf(l), l);
  for (let i = 0; i < R.length; i++) {
    const [X, Z, L] = center(i), Y = ground(X, Z, L);
    const g = regionOf(i);
    flora(g, i, X, Z, L);
    const anim = landmark(g, i, X, Y, Z);
    landmarksDetail(g, i, X, Z, L);
    landmarks.push({ i, anim });
    collision.push([X, Z, 2.4, L]);
    if ([0, 6, 8].includes(i)) {
      const v = [];
      village(g, i, X - 29, Z + 27, v);
      for (const p of v) collision.push([...p, 0]);
    }
    if (i === 3) addPond(i, 24, 3, 17, 19, 0x3d9f8b);
    if (i === 6) addPond(i, 57, 9, 40, 51, 0x467f99);
    if (i === 5) addPond(i, -27, 20, 14, 11, 0x5775b4);
    if (i === 0) addPond(i, 31, -22, 10, 16, 0x669c96);
    if (i === 4) addPond(i, 28, -18, 16, 10, 0xff5a28, true);

    const meet = [0, 6, 8].includes(i) ? [-29, 33] : [7, 10];
    at(i, 'npc', R[i].inh, ...meet);
    at(i, 'mechanism', R[i].mon, 0, 7, { spell: MECH[i], available: () => i !== 9 || s.boss.includes(9) });
    at(i, 'site', R[i].p1, -19, 19);
    at(i, 'site', R[i].p2, 17, -19, { id: i + '-site-b' });
    at(i, 'overlook', R[i].n + ' overlook', -16, -25);
    at(i, 'record', i === 3 ? 'Sluice below the Mire' : 'Resonance record', i === 3 ? 22 : 7, i === 3 ? 3 : -7, { available: () => i !== 3 || have(s, 3) });
    at(i, 'resource', R[i].resource, 13, 16);
    at(i, 'resource', R[i].resource, -22, -9, { id: i + '-resource-b' });
    at(i, 'cache', 'Field supply cache', -14, 12);
    at(i, 'secret', R[i].secret, i === 9 ? 47 : 29, i === 9 ? -43 : -25, { available: () => i !== 9 || s.seen.includes('star-gap') });

    if (i in BOSSES) at(i, 'enemy', BOSSES[i][0], 12, 4, { boss: true, type: i === 4 ? 'melee' : i === 5 ? 'ranged' : i === 8 ? 'guard' : 'magic' });
    else if (i !== 0) at(i, 'enemy', ['', 'Barkbound Sentinel', 'Rime Ram', 'Fen Lantern', '', '', 'Brine Wisp', 'Orchard Custodian'][i], 24, -14, { type: i === 3 || i === 6 ? 'ranged' : i === 7 ? 'magic' : 'melee' });
    if (i === 4 || i === 8) at(i, 'enemy', i === 4 ? 'Cinderling' : 'Silt Archer', -25, -11, { id: i + '-enemy-b', type: 'ranged' });
  }
  for (let k = 0; k < D.length; k++) {
    const i = D[k][0], l = k + 3;
    at(i, 'interior', D[k][1], -25, -26, { dest: [0, 17, l], available: () => i !== 2 || have(s, 1) });
    indoor(l, 'exit', 'Return to ' + R[i].n, 0, 19, { dest: [R[i].x - 23, R[i].z - 23, 0] });
    indoor(l, 'record', D[k][1] + ' inscription', 0, -14, { record: D[k][2] });
    indoor(l, 'cache', 'Sealed supply chest', 5, -10);
  }
  at(1, 'interior', 'Root Passage to Crystal Deep', 28, -23, { id: 'deep-root', dest: [-12, 29, 1] });
  at(4, 'interior', 'Forge Shaft to Crystal Deep', -22, 22, { id: 'deep-ash', dest: [12, 29, 1] });
  at(5, 'exit', 'To Elderwood', -12, 30, { dest: [R[1].x + 27, R[1].z - 19, 0] });
  at(5, 'exit', 'To Ashen Expanse', 12, 30, { id: 'deep-return-ash', dest: [R[4].x - 21, R[4].z + 19, 0] });
  at(6, 'sky', 'Star Gate', -20, -12, { available: () => eligibleSky(s), dest: [0, 47, 2] });
  at(9, 'exit', 'Return to the coast', 0, 47, { dest: [R[6].x - 17, R[6].z - 12, 0] });
  at(9, 'star', 'The unbridged crossing', 0, -47, { spell: 5 });
  at(9, 'star', 'Return through the fold', 48, -46, { id: 'star-return', spell: 5 });

  // Restored persistent Forge Bridge in Crystal Deep (glowing crystal & bronze span)
  const bridge = new T.Group();
  bridge.position.set(0, 0.34, -31);
  bridge.userData.persistent = 4;
  bridge.name = 'forge-bridge';
  mesh(bridge, new T.BoxGeometry(28, 0.48, 4.1), 0x8a708c, 0, 0, 0, 1, 1, 1, 0, { kind: 'rune', repeat: [6, 1] });
  for (const qz of [-2.0, 2.0]) {
    mesh(bridge, new T.BoxGeometry(28, 0.16, 0.16), 0xf0ad91, 0, 0.28, qz, 1, 1, 1, 0, { kind: 'bronze', glow: 0.45 });
  }
  for (let px = -12; px <= 12; px += 6) {
    for (const qz of [-1.95, 1.95]) {
      mesh(bridge, new T.OctahedronGeometry(0.32, 0), 0xffa67a, px, 0.65, qz, 0.8, 1.4, 0.8, 0, { kind: 'crystal', glow: 0.85 });
    }
  }
  regionOf(5).add(bridge);

  // Restored Amber Garden
  const gardens = new T.Group();
  regionOf(7).add(gardens);
  gardens.userData.persistent = 5;
  gardens.name = 'amber-garden';
  const [ax, az] = [R[7].x, R[7].z];
  for (let i = 0; i < 26; i++) {
    const th = i * 2.395, rd = 7 + i * 0.48;
    const gx = ax + Math.cos(th) * rd, gz = az + Math.sin(th) * rd;
    marker(gardens, 0xf7b26e, gx, ground(gx, gz), gz, 'plant', 7);
  }

  // Restored Sunken Sands Canal (animated shimmering water trough)
  const canal = new T.Group();
  const cX = R[8].x - 32, cZ = R[8].z, cY = ground(cX, cZ);
  canal.userData.persistent = 3;
  canal.name = 'sands-canal';
  mesh(canal, new T.BoxGeometry(4.5, 0.26, 27.6), 0x8e7256, cX, cY + 0.08, cZ, 1, 1, 1, 0, { kind: 'sandstone', repeat: [2, 6] });
  const cWater = water(canal, 0x5cc9bd, cX, cY + 0.24, cZ, 1.95, 13.4);
  waterMeshes.push({ m: cWater, l: 0, i: 8, x: cX, z: cZ, y: cY + 0.24, sx: 1.95, sz: 13.4 });
  regionOf(8).add(canal);

  riverMesh = buildRiver(gOf(0));
  buildWaymarkers(gOf(0));
  wildlifeSys = new WildlifeSystem(scene);

  for (let i = 0; i < R.length; i++) mergeStatic(regionOf(i));
  for (let l = 3; l < 9; l++) mergeStatic(gOf(l));
  persistentNodes = [];
  dormantNodes = [];
  scene.traverse((n) => {
    if (n.userData.persistent !== undefined) persistentNodes.push(n);
    if (n.userData.dormant !== undefined) dormantNodes.push(n);
  });
}
populate();

const weatherSys = new WeatherSystem(scene);
const vm = createViewmodel(camera);
scene.add(camera);
const vfx = new VFXSystem(scene);

function banner(t) { $('banner').textContent = t; $('banner').hidden = false; ui.ban = elapsed + 4.2; }
function save(announce = false) {
  s.p = [x, z, layer];
  const ok = stateStore.set(KEY, JSON.stringify(s));
  stateStore.set(PREF, JSON.stringify(s.settings));
  $('continue').hidden = !ok;
  if (announce) banner(ok ? 'The chronicle is saved.' : 'Saving is unavailable in this browser.');
  return ok;
}

function jumpTo(X, Z, l, show = true) {
  x = X; z = Z; layer = l; y = ground(x, z, l); vy = 0; grounded = true; yaw = 0; pitch = 0;
  const i = zone(x, z, l);
  current = i; respawn.x = x; respawn.z = z; respawn.l = l;
  discover(i, show);
  if (l >= 3 && show) banner(D[l - 3][1] + ' · ' + D[l - 3][2]);
  showLayers();
}

function discover(i, show = true) {
  if (!s.disc.includes(i)) {
    s.disc.push(i); s.xp += 10;
    if (show) { banner(R[i].n + ' · Region discovered'); sound.event('discovery'); }
    save();
  } else if (show) banner(R[i].n);
}

function showLayers() {
  for (const [l, g] of layerGroups) g.visible = l === layer;
  const cullDist = s.settings.quality === 'high' ? 112 : 96;
  for (const [i, g] of regionGroups) {
    const [X, Z, L] = center(i);
    g.visible = L === layer && dist(x, z, X, Z) < cullDist;
  }
  for (const [i, lod] of distantLods) {
    lod.visible = layer === 0 && !regionOf(i).visible;
  }
  sun.castShadow = s.settings.quality === 'high' && layer === 0;
  sky.visible = layer === 0 || layer === 2;
  scene.environment = layer === 0 ? envMaps.day : layer === 2 ? envMaps.astral : null;
  scene.environmentIntensity = layer === 0 ? 0.72 : 0.65;
  for (let k = 0; k < persistentNodes.length; k++) {
    const n = persistentNodes[k];
    n.visible = have(s, n.userData.persistent);
  }
  for (let k = 0; k < dormantNodes.length; k++) {
    const n = dormantNodes[k];
    n.visible = !have(s, n.userData.dormant);
  }
}

function eventMechanism(o, idx) {
  if (o.k === 'star') {
    if (idx !== 5) { banner('Starstep spans the gap.'); return false; }
    if (!s.seen.includes('star-gap')) s.seen.push('star-gap');
    if (o.id === 'star-return') jumpTo(0, -43, 2, false);
    else jumpTo(47, -43, 2, false);
    banner('You cross the fold between stars.');
    save();
    return true;
  }
  if (o.k !== 'mechanism') return false;
  const i = o.i;
  if (have(s, i) && i !== 9) { banner('This mechanism is awake.'); return false; }
  if (i === 0 && !s.met.includes(0)) { banner('Talk to Mara Vell at the settlement first.'); return false; }
  if (idx !== o.spell) { banner('This mechanism answers to ' + SPELLS[o.spell][0] + '.'); return false; }
  if (!gate(s, i)) { banner(i in BOSSES ? 'The guardian must be defeated first.' : 'A connected mechanism is still silent. See the Atlas.'); return false; }
  if (i === 9) {
    if (s.ending) { open('Epilogue'); return true; }
    if (!s.boss.includes(9)) { banner('The Keeper still holds the final chord.'); return false; }
    open('Ending');
    return true;
  }
  complete(s, i);
  banner(R[i].end);
  sound.event('awaken', i);
  showLayers();
  if (i === 3) $('region').title = 'The drowned stair emerges';
  save();
  return true;
}

function interact() {
  if (!started || ui.panel) return;
  const o = focus;
  if (!o) { banner('Move nearer to something you can use.'); return; }
  if (o.dest) {
    if (!o.available()) {
      banner(o.k === 'sky' ? 'The star gate needs all nine mechanisms and three historical records.' : 'A regional mechanism still seals this route.');
      return;
    }
    jumpTo(...o.dest);
    save();
    return;
  }
  if (o.k === 'npc') { trade = o.i; if (!s.met.includes(o.i)) s.met.push(o.i); open('Talk'); return; }
  if (o.k === 'mechanism' || o.k === 'star') { banner('Cast ' + SPELLS[o.spell][0] + ' here.'); return; }
  if (o.k === 'enemy') { banner(o.n + ' · ' + (BOSSES[o.i]?.[1] || 'Keep moving.')); return; }
  if (o.k === 'record') {
    if (!o.available()) { banner('The writing is below water. Freeze the sluice.'); return; }
    if (!s.records.includes(o.id)) { s.records.push(o.id); s.xp += 12; sound.event('discovery'); save(); }
    trade = o;
    open('Record');
    return;
  }
  if (o.k === 'secret' && !o.available()) { banner('Reach the outer island by Starstep.'); return; }
  if (s.seen.includes(o.id)) { banner(o.n + ' · already discovered'); return; }
  s.seen.push(o.id);
  if (o.k === 'resource') { storeItem(s, o.n, 1); banner('Gathered ' + o.n); }
  if (o.k === 'cache') { storeItem(s, 'Potion', 1); s.gold += 9; banner('Field cache · 9 crowns and a tonic'); }
  if (o.k === 'secret') {
    s.secrets.push(o.id); s.xp += 20; s.points++;
    banner('Secret discovered · ' + o.n);
    if (o.i === 9 && !have(s, 9)) { complete(s, 9); banner(R[9].end); }
  }
  if (o.k === 'site' || o.k === 'overlook') { s.xp += 8; banner('Discovered · ' + o.n); }
  if (o.k === 'overlook') { respawn.x = x; respawn.z = z; respawn.l = layer; }
  sound.event(o.k === 'secret' ? 'discovery' : 'coin');
  save();
}

function doDamage(a, n, spell = -1) {
  if (a.hp <= 0) return;
  if ((a.type === 'guard' || a.i === 9) && !a.wind && spell !== 3 && spell !== 2 && a.boss) n *= 0.29;
  a.hp = Math.max(0, a.hp - n);
  a.stun = spell === 1 ? 3 : 0.22;
  if (spell === 3) {
    const d = dist(x, z, a.x, a.z) || 1;
    a.x += ((a.x - x) / d) * 2.2;
    a.z += ((a.z - z) / d) * 2.2;
  }
  if (!s.settings.quiet) vfx.spawnRing(a.x, a.mesh.position.y + 1.24, a.z, spell < 0 ? 0xffb873 : SPELLS[spell][1], 0.9, 0.45);
  sound.event('hit');
  if (!a.hp) {
    a.mesh.visible = false;
    storeItem(s, R[a.i].resource, 1);
    s.gold += a.boss ? 35 : 7;
    s.xp += a.boss ? 42 : 10;
    if (a.boss && !s.boss.includes(a.i)) {
      s.boss.push(a.i); s.points++;
      banner(a.n + ' defeated · the mechanism is exposed');
      sound.event('discovery');
    } else {
      s.seen.push(a.id + '-loot');
      banner(a.n + ' defeated');
    }
    save();
  }
}

function strike() {
  if (!started || ui.panel || cooldown > 0 || s.st < 8) return false;
  s.st -= 8; cooldown = 0.43; flash = 0.38;
  const isBow = s.equipment[0] === 1;
  const distance = isBow ? 22 : 3.55;
  if (isBow) sound.event('bow');
  else sound.event('swing');

  if (!s.settings.quiet) {
    if (isBow) {
      const tx = enemy ? enemy.x : x + Math.sin(yaw) * 18;
      const ty = enemy ? enemy.mesh.position.y + 1.25 : y + 1.4;
      const tz = enemy ? enemy.z : z - Math.cos(yaw) * 18;
      vfx.spawnArrow(x, y + 1.38, z, tx, ty, tz);
    } else {
      vfx.spawnSlash(x, y, z, yaw, s.equipment[0] === 2 ? 0xff8545 : 0xffe0ad);
    }
  }
  if (enemy && dist(x, z, enemy.x, enemy.z) < distance) {
    doDamage(enemy, (isBow ? 14 : s.equipment[0] === 2 ? 25 : 17) + s.paths[0] * 5);
  }
  return true;
}

function cast(idx = s.spell) {
  if (!started || ui.panel || cooldown > 0) return false;
  const spell = SPELLS[idx];
  if (s.mp < spell[2]) { banner('Not enough magical energy.'); return false; }
  s.mp -= spell[2]; cooldown = 0.52; flash = 0.33; vm.castFlare = 1.0;
  sound.event('spell', idx);
  const M = focus;
  if ((M?.k === 'mechanism' || M?.k === 'star') && M.l === layer) eventMechanism(M, idx);
  if (idx === 2) { lightTime = 8; lookLight.color.set(spell[1]); }
  if (idx === 4) {
    s.hp = Math.min(100, s.hp + 33 + s.paths[1] * 6);
    banner('Renewal restores health.');
  } else if (idx === 5 && M?.k !== 'star') {
    const a = Math.sin(yaw), b = -Math.cos(yaw), dd = 9 + s.paths[2] * 2;
    const tx = x + a * dd, tz = z + b * dd;
    if (safe(tx, tz, layer) && !collides(tx, tz)) { x = tx; z = tz; y = ground(x, z, layer); vy = 0; }
    else banner('Starstep needs a safe landing.');
  } else if (enemy && dist(x, z, enemy.x, enemy.z) < 17 && idx !== 4) {
    doDamage(enemy, [29, 19, 16, 18][idx] + s.paths[1] * 5, idx);
  }
  if (!s.settings.quiet) {
    const tgt = enemy && dist(x, z, enemy.x, enemy.z) < 17 ? enemy : null;
    vfx.spawnSpell(idx, x, y, z, yaw, tgt?.x, tgt ? tgt.mesh.position.y + 1.15 : undefined, tgt?.z, spell[1]);
  }
  return true;
}

function safe(X, Z, L) {
  if (L === 0) return Math.abs(X) < 245 && Math.abs(Z) < 241;
  if (L === 1) return Math.abs(X) < 61 && Math.abs(Z) < 61 && !(Math.abs(X) < 15 && Math.abs(Z + 31) < 2 && !have(s, 4));
  if (L === 2) {
    const ell = [[0, 0, 34], [48, 0, 18], [-43, 0, 18], [0, 54, 15], [0, -50, 11], [46, -44, 11]];
    return ell.some(([X0, Z0, w]) => ((X - X0) / w) ** 2 + ((Z - Z0) / (w * 0.88)) ** 2 <= 1) ||
      (Math.abs(X) < 48 && Math.abs(Z) < 2) || (Math.abs(X) < 2 && Z > -45 && Z < 54);
  }
  return Math.abs(X) < 16.7 && Math.abs(Z) < 21;
}

function collides(X, Z) { return collision.some(([a, b, r, l]) => l === layer && dist(X, Z, a, b) < r + 0.32); }

function reset(t = 'Back at the last safe place.') {
  jumpTo(respawn.x, respawn.z, respawn.l, false);
  s.hp = Math.max(s.hp, 55); s.st = 100; s.mp = 100;
  banner(t);
  save();
}

const pressed = (k) => keys.has(k);

function stepSim(dt) {
  elapsed += dt;
  if (!ui.panel) phase += dt;
  clock = (clock + dt * (ui.panel ? 0 : 0.072)) % 24;

  if (!started || ui.panel || paused) {
    movingHoriz = 0;
    return;
  }

  const oldX = x, oldZ = z;
  if (pressed('q')) yaw -= dt * 1.70;
  if (pressed('c')) yaw += dt * 1.70;
  if (pressed('pageup')) pitch = Math.min(1.42, pitch + dt * 1.4);
  if (pressed('pagedown')) pitch = Math.max(-1.42, pitch - dt * 1.4);
  const fw = (pressed('w') || pressed('arrowup') ? 1 : 0) - (pressed('s') || pressed('arrowdown') ? 1 : 0);
  const side = (pressed('d') || pressed('arrowright') ? 1 : 0) - (pressed('a') || pressed('arrowleft') ? 1 : 0);
  const move = Math.hypot(fw, side) || 1;
  const sprint = pressed('shift') && s.st > 3 && fw > 0;
  const pond = waterMeshes.find((o) => o.l === layer && ((x - o.x) / o.sx) ** 2 + ((z - o.z) / o.sz) ** 2 < 0.88 && !(o.i === 3 && have(s, 3)));
  const sw = pond && pond.i !== 4;
  const v = ((sprint ? 12.8 : 7.7) + s.paths[2] * 0.9) * (sw ? 0.53 : 1) + (dodge > 0 ? 15 : 0);
  const aa = ((Math.sin(yaw) * fw + Math.cos(yaw) * side) * v * dt) / move;
  const bb = ((-Math.cos(yaw) * fw + Math.sin(yaw) * side) * v * dt) / move;
  if (safe(x + aa, z, layer) && !collides(x + aa, z)) x += aa;
  if (safe(x, z + bb, layer) && !collides(x, z + bb)) z += bb;
  if (sprint && fw) s.st = Math.max(0, s.st - dt * 13);
  else s.st = Math.min(100, s.st + dt * (15 + s.paths[2] * 3));

  let onBridge = false;
  let g = ground(x, z, layer);
  if (layer === 0) {
    for (const bz of [-72, -2, 92]) {
      if (Math.abs(z - bz) < 2.1) {
        const rx = riverX(bz);
        if (Math.abs(x - rx) < 9.8) {
          onBridge = true;
          const by = Math.max(ground(rx - 8, bz, 0), ground(rx + 8, bz, 0)) + 0.15;
          const archY = Math.cos(Math.min(1, Math.abs(x - rx) / 8.4) * (Math.PI * 0.45)) * 1.1 - 0.18;
          g = Math.max(g, by + archY);
          break;
        }
      }
    }
  }
  if (grounded && y < g + 0.4) y = g;
  vy -= dt * 23;
  y += dt * vy;
  if (y <= g) { y = g; vy = 0; grounded = true; } else grounded = false;
  if (sw) { y = Math.max(y, pond.y - 0.86); if (pressed(' ')) y = Math.min(pond.y + 0.12, y + dt * 2); }
  else if (!onBridge && layer === 0 && z > -175 && z < 185 && riverDist(x, z) < 6.8) {
    const rx = riverX(z);
    const rw = Math.min(ground(rx, z, 0) + 1.45, Math.min(ground(rx - 8.5, z, 0), ground(rx + 8.5, z, 0)) - 0.25);
    if (y < rw - 0.82) y = rw - 0.82;
  }

  movingHoriz = dist(x, z, oldX, oldZ);
  if (movingHoriz > 0.015 && grounded) {
    walkBeat += movingHoriz;
    if (walkBeat > 2.8) { walkBeat = 0; sound.event('step', layer >= 3 ? 10 : current); }
  }
  if (pond?.i === 4 && !have(s, 4)) { heat += dt; if (heat > 1) { s.hp -= 6; hurtFlash = 0.45; heat = 0; } }
  if (s.hp <= 0) reset('You wake at your last safe place. Your quest progress is intact.');
  const i = zone(x, z, layer);
  if (i !== current) { current = i; discover(i); showLayers(); }

  camera.rotation.order = 'YXZ';
  camera.rotation.set(pitch, -yaw, 0);
  camera.position.set(x, y + 1.30 + (s.settings.quiet ? 0 : Math.sin(walkBeat * 2.3) * (movingHoriz > 0.013 ? 0.021 : 0)), z);
  guard = pressed('r') || actions.block;
  pos.set(x, y + 1.30, z);
  camera.getWorldDirection(forward);

  let score = Infinity; focus = null; enemy = null; let enemyScore = Infinity;
  for (const o of objects) {
    if (o.l !== layer || (o.k === 'enemy' && o.hp <= 0) || (o.k === 'resource' && s.seen.includes(o.id))) continue;
    const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz);
    const align = d > 0.01 ? (dx * forward.x + dz * forward.z) / d : 1;
    if (d < 7.3 && (d < 1.75 || align > 0.49) && d - align * 2 < score) { score = d - align * 2; focus = o; }
    if (o.k === 'enemy' && d < 23 && align > 0.55 && d - align * 3 < enemyScore) { enemy = o; enemyScore = d - align * 3; }
  }

  for (const o of enemies) {
    if (o.l !== layer) continue;
    o.mesh.visible = o.hp > 0 && !(o.boss && s.boss.includes(o.i)) && !s.seen.includes(o.id + '-loot');
    if (!o.mesh.visible) continue;
    const d = dist(x, z, o.x, o.z);
    if (d > 34) continue;
    o.attack -= dt; o.stun = (o.stun || 0) - dt;
    if (o.wind) {
      o.wind -= dt;
      if (o.wind <= 0) {
        o.wind = 0; o.attack = o.boss ? 1.18 : 1.54;
        if (d < (o.type === 'ranged' || o.type === 'magic' ? 18 : 3.55) && dodge <= 0) {
          const n = o.boss ? 12 + o.i * 0.6 : 10;
          s.hp -= guard ? Math.max(1, n * 0.20 - s.paths[0]) : n * (s.equipment[1] === 1 ? 0.73 : 1);
          if (guard) { s.st = Math.max(0, s.st - 8); sound.event('block'); }
          else { sound.event('hit'); hurtFlash = 0.75; }
          if (!guard && d > 0.05 && o.type === 'melee') {
            const ax = x + ((x - o.x) / d) * 0.42, az = z + ((z - o.z) / d) * 0.42;
            if (safe(ax, az, layer) && !collides(ax, az)) { x = ax; z = az; }
          }
          if (!s.settings.quiet) vfx.spawnRing(x, y + 1, z, guard ? 0xffe49c : 0xe75c68, 1.0, 0.45);
        }
      }
    } else if (o.stun <= 0 && d < 23) {
      if (d > (o.type === 'ranged' || o.type === 'magic' ? 10.5 : 2.35)) {
        const speed = (o.boss ? 2.5 : 2.8) * dt, qx = o.x + ((x - o.x) / d) * speed, qz = o.z + ((z - o.z) / d) * speed;
        if (safe(qx, qz, layer) && !collides(qx, qz) && dist(qx, qz, ...o.home) < 28) { o.x = qx; o.z = qz; }
      } else if (o.attack < 0) {
        o.wind = o.boss ? 0.95 : 0.76;
        if (!s.settings.quiet) vfx.spawnTelegraph(o.x, ground(o.x, o.z, layer), o.z, o.boss ? 3.5 : 2.2, o.wind);
        sound.tone(124, 0.68, 0.18, 'triangle', 0, 'sfx', 70);
      }
    }
    o.mesh.position.set(o.x, ground(o.x, o.z, layer), o.z);
    animateEnemy(o, elapsed, x, z);
  }

  for (const o of objects) {
    if (o.l !== layer || !o.mesh) continue;
    if (o.k === 'record' || o.k === 'secret' || o.k === 'resource') {
      o.mesh.visible = o.available() && (o.k !== 'resource' || !s.seen.includes(o.id));
    }
    if (o.k === 'cache' && o.mesh.userData.chestLid) {
      o.mesh.userData.chestLid.rotation.x = s.seen.includes(o.id) ? -1.25 : 0;
    }
    if (o.k === 'npc' && dist(x, z, o.x, o.z) < 65) {
      const h0 = (clock + o.i * 0.65) % 24;
      const phaseName = h0 < 6 || h0 > 20 ? 'resting' : h0 < 10 ? 'opening shop' : h0 < 17 ? 'at work' : 'walking home';
      o.routine = phaseName;
      const t = elapsed * 0.111 + o.i;
      const rad = phaseName === 'resting' ? 0.48 : phaseName === 'at work' ? 1.8 : 3.4;
      const X = o.base[0] + Math.sin(t) * rad, Z = o.base[1] + Math.cos(t * 0.93) * rad * 0.78;
      o.x = X; o.z = Z;
      o.mesh.position.set(X, ground(X, Z, layer), Z);
      animateNPC(o, dt, elapsed, x, z);
    }
  }

  s.mp = Math.min(100, s.mp + dt * (10 + s.paths[1] * 2));
  lightTime = Math.max(0, lightTime - dt);
  cooldown = Math.max(0, cooldown - dt);
  flash = Math.max(0, flash - dt);
  dodge = Math.max(0, dodge - dt);
}

function stepVisuals(dt) {
  windUniforms.uWindTime.value = phase;
  windUniforms.uWindAmp.value = s.settings.quiet ? 0 : 1;
  vortexUniforms.uTime.value = phase;
  hurtFlash = Math.max(0, hurtFlash - dt * 2.1);
  if (hurtEl) hurtEl.style.opacity = s.settings.quiet ? '0' : String(clamp(hurtFlash, 0, 1));

  if (!started) {
    const ang = s.settings.quiet ? 0 : 0.067 * Math.sin(elapsed * 0.34);
    camera.position.set(12 + ang * 35, ground(12, 30) + 8.6, 34 + ang * 7);
    camera.lookAt(0, ground(0, 0) + 5.6, -7);
  }

  // #20 GPU Weather & Museum Wildlife
  const skyBright = Math.max(0, Math.sin(((clock - 6) * Math.PI) / 12));
  weatherSys.update(current, layer, elapsed, camera.position, s.settings.quiet, h);
  if (wildlifeSys) wildlifeSys.update(layer, elapsed, dt, camera.position, s.settings.quiet, skyBright);

  // Soft sprite chimney smoke puffs in settlements
  smokeTimer += dt;
  if (smokeTimer > 0.95 && layer === 0 && !s.settings.quiet) {
    smokeTimer = 0;
    for (const sm of smokeAnchors) {
      if (dist(camera.position.x, camera.position.z, sm.x, sm.z) < 55) {
        vfx.spawnSmoke(sm.x, sm.y + 0.3, sm.z);
      }
    }
  }

  // #17 Dynamic Sky, Sun/Moon Arc & Fog (zero per-frame Color allocations)
  const cur = R[current];
  const night = (1 - skyBright) * 0.64;
  const dayPhase = ((clock - 6) / 12) * Math.PI;
  sunDirVec.set(-0.62 * Math.sin(dayPhase) - 0.34 * Math.cos(dayPhase), Math.max(0.08, Math.sin(dayPhase) * 0.58), -0.66).normalize();
  moonDirVec.set(-sunDirVec.x, Math.max(0.18, -Math.sin(dayPhase) * 0.62 + 0.32), -sunDirVec.z).normalize();

  skyUni.top.value.set(cur.sky).lerp(TMP_NIGHT_TOP, layer === 1 ? 0.8 : layer === 2 ? 0.6 : night);
  skyUni.low.value.set(cur.light).lerp(TMP_NIGHT_LOW, layer === 1 ? 0.8 : layer === 2 ? 0.57 : night * 0.8);
  skyUni.stars.value = layer === 2 ? 0.92 : layer === 1 ? 0 : Math.min(1, night * 1.25);
  skyUni.glow.value = layer === 0 ? Math.max(0.05, 1 - night * 1.15) : 0;
  skyUni.t.value = s.settings.quiet ? 0 : elapsed;
  skyUni.uSunDir.value.copy(sunDirVec);
  skyUni.uMoonDir.value.copy(moonDirVec);
  skyUni.uAurora.value = layer === 0 && (current === 2 || night > 0.25) ? (current === 2 ? 0.85 : night * 0.7) : 0;
  skyUni.uAstral.value = layer === 2 ? 1 : 0;
  sky.position.copy(camera.position);

  waterSkyUniforms.uSkyTop.value.copy(skyUni.top.value);
  waterSkyUniforms.uSkyLow.value.copy(skyUni.low.value);
  waterSkyUniforms.uSunDir.value.copy(sunDirVec);

  scene.fog.color.copy(skyUni.low.value).lerp(skyUni.top.value, 0.5);
  scene.fog.density = layer === 1 ? 0.016 : layer === 2 ? 0.0040 : layer >= 3 ? 0.017 : current === 3 ? 0.0085 : 0.0044;

  // Sync texel-snapped shadow-casting sun to player & time-of-day
  const activeSunDir = night > 0.45 && layer === 0 ? moonDirVec : sunDirVec;
  const focusPt = started ? pos : camera.position;
  const sx = Math.round(focusPt.x / 1.5) * 1.5;
  const sy = Math.round(Math.max(0, focusPt.y - 2) / 1.5) * 1.5;
  const sz = Math.round(focusPt.z / 1.5) * 1.5;
  sun.target.position.set(sx, sy, sz);
  sun.position.set(sx + activeSunDir.x * 74, sy + activeSunDir.y * 74 + 12, sz + activeSunDir.z * 74);
  sun.color.setHex(night > 0.45 && layer === 0 ? 0xa4bce0 : clock < 9 || clock > 17.5 ? 0xffbf7d : 0xffebd0);

  ambient.intensity = layer >= 1 ? 1.38 : 1.55 - night * 0.74;
  sun.intensity = layer === 1 || layer >= 3 ? 0.72 : 2.15 - night * 1.35;

  // Forward-offset Light spell point light
  camera.getWorldDirection(forward);
  lookLight.position.copy(camera.position).addScaledVector(forward, 1.65);
  lookLight.intensity = lightTime > 0 ? 18 : layer >= 3 ? 10 : 0;

  lightPool.update(layer, camera.position.x, camera.position.y, camera.position.z, s.settings.quality === 'high');

  for (const sp of glowSprites) sp.visible = !s.settings.quiet;
  for (const o of waterMeshes) {
    if (o.l === layer) {
      o.m.material.uniforms.phase.value = s.settings.quiet ? 0 : phase;
      o.m.visible = !(o.i === 3 && have(s, 3));
    }
  }
  if (riverMesh && layer === 0) {
    riverMesh.material.uniforms.phase.value = s.settings.quiet ? 0 : phase;
  }
  for (const { i, anim } of landmarks) {
    if (!regionOf(i).visible) continue;
    for (const k of anim) {
      if (k.k === 'ray') k.m.visible = have(s, 0) && have(s, 6);
      else if (!s.settings.quiet) {
        if (k.k === 'sail' && (have(s, 0) || have(s, 7))) k.m.rotation.z = phase * (have(s, 7) ? 0.62 : 0.25);
        if (k.k === 'spin') k.m.rotation.y = phase * (have(s, i) ? 0.58 : 0.14);
        if (k.k === 'pulse') k.m.scale.y = have(s, 4) ? 0.72 + Math.sin(elapsed * 2.1) * 0.18 : 0.2;
      }
    }
  }

  vfx.update(dt);

  updateViewmodel(vm, {
    visible: started && !ui.photo && !ui.panel,
    equipIndex: s.equipment[0],
    spellIndex: s.spell,
    guard,
    flash,
    walkBeat,
    moving: movingHoriz > 0.013,
    quiet: s.settings.quiet,
  }, dt, elapsed);

  if (started) {
    const bossNear = Boolean(enemy?.boss && dist(x, z, enemy.x, enemy.z) < 22);
    sound.tick(current, bossNear, s.ending);
    let minW = 99;
    for (const o of waterMeshes) if (o.l === layer) minW = Math.min(minW, dist(x, z, o.x, o.z));
    const mDist = dist(x, z, R[current].x, R[current].z);
    sound.env(layer, current, { waterDist: minW, monumentDist: mDist, awakened: have(s, current) });
  }
  if (ui.ban < elapsed) $('banner').hidden = true;
}

const actions = { block: false };
const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compass = (a) => directions[(Math.round(a / (Math.PI / 4)) + 800) % 8];

function lead() {
  if (!s.met.includes(0) && layer === 0) { const o = objects.find((q) => q.id === '0-npc'); return ['Mara Vell', o.x, o.z]; }
  if (waypoint !== null && layer === 0) { const r = R[waypoint]; return [r.short, r.x, r.z]; }
  return null;
}

function maintainHud() {
  const r = R[current];
  $('region').textContent = layer >= 3 ? D[layer - 3][1] : r.n;
  const tod = clock < 6 ? 'Night' : clock < 9 ? 'Dawn' : clock < 17 ? 'Daylight' : clock < 20 ? 'Twilight' : 'Night';
  const waypointLead = lead();
  $('clock').textContent =
    tod + ' · ' + s.disc.length + '/10 regions · ' + compass(yaw) +
    (waypointLead ? ' · ' + waypointLead[0] + ' ' + compass(Math.atan2(waypointLead[1] - x, z - waypointLead[2])) + ' ' + Math.round(dist(x, z, waypointLead[1], waypointLead[2])) + ' m' : '');

  // Subtle compass bearing strip
  const idx = (Math.round(yaw / (Math.PI / 4)) + 800) % 8;
  $('compass').textContent = `${directions[(idx + 7) % 8]}  ·  ▸ ${directions[idx]} ◂  ·  ${directions[(idx + 1) % 8]}`;

  const M = $('meters');
  M.replaceChildren();
  for (const [name, k, col] of [['Health', 'hp', '#dd756a'], ['Stamina', 'st', '#8ab786'], ['Magic', 'mp', '#88ace9']]) {
    const row = el('div', 'metatext');
    row.append(textbox('span', name), textbox('span', Math.max(0, Math.floor(s[k]))));
    const bar = el('div', 'bar'), fill = el('span');
    fill.style.width = clamp(s[k], 0, 100) + '%';
    fill.style.background = col;
    bar.append(fill);
    M.append(row, bar);
  }

  // Bottom-right spell & weapon cue box with inline SVG icons
  const cues = $('cues');
  cues.replaceChildren();
  const line = el('div', 'cue-line');
  line.append(
    iconEl(SPELLS[s.spell][0], SPELLS[s.spell][1], 15),
    textbox('span', SPELLS[s.spell][0] + ' · '),
    iconEl(SLOTS[s.equipment[0]], '#edd095', 15),
    textbox('span', SLOTS[s.equipment[0]])
  );
  cues.append(line, textbox('span', 'F cast · R block · Space jump · H recover', 'minor'));

  // Top-center Boss Health Bar
  const activeBoss = enemies.find((e) => e.l === layer && e.boss && e.hp > 0 && !s.boss.includes(e.i) && dist(x, z, e.x, e.z) < 28);
  const bb = $('bossbar');
  if (activeBoss) {
    bb.hidden = false;
    bb.classList.toggle('warn', activeBoss.wind > 0);
    $('boss-name').textContent = activeBoss.n;
    $('boss-sub').textContent = BOSSES[activeBoss.i]?.[1] || '';
    $('boss-fill').style.width = clamp((activeBoss.hp / activeBoss.max) * 100, 0, 100) + '%';
  } else {
    bb.hidden = true;
  }

  if (focus) {
    const f = $('focus');
    f.hidden = false;
    f.textContent = (focus.k === 'mechanism' || focus.k === 'star' ? 'F · ' + SPELLS[focus.spell][0] + (s.spell === focus.spell ? '' : ' (' + (focus.spell + 1) + ')') + ' · ' : 'E · ') + focus.n;
    $('reticle').classList.add('focus');
  } else {
    $('focus').hidden = true;
    $('reticle').classList.remove('focus');
  }
  if (enemy?.wind > 0 && dist(x, z, enemy.x, enemy.z) < 19) {
    $('focus').hidden = false;
    $('focus').textContent = '⚠ ' + enemy.n + ' winds up · Block (R) or evade (X)';
  }
}

const descriptions = {
  Potion: 'Restores 45 health. A cinnamon aftertaste.',
  'Rye Bread': 'Restores 16 health. Mara serves it warm.',
  'Copper Mail': 'Reduces incoming damage by 27%.',
  Forgeblade: '25 base melee damage, compared with the Ironblade’s 17.',
  'Star Charm': 'A relic showing the same chord in every regional notation.',
  'Hunting Bow': '14 base damage at up to 22 metres.',
  Ironblade: '17 base damage. No ammunition.',
};

function button(label, fn) { const b = textbox('button', label); b.addEventListener('click', fn); return b; }

function row(title, sub = '', ...buttons) {
  const r = el('div', 'row'), t = el('div'), titleWrap = el('div', 'row-title');
  const firstIcon = buttons[0] && buttons[0].classList?.contains('ico') ? buttons.shift() : null;
  if (firstIcon) titleWrap.append(firstIcon);
  titleWrap.append(textbox('b', title));
  t.append(titleWrap);
  if (sub) t.append(textbox('small', sub, 'minor'));
  r.append(t, ...buttons.filter(Boolean));
  return r;
}

function close() {
  ui.panel = '';
  $('modal').hidden = true;
  if (started) { $('hud').classList.remove('hide'); $('touch').classList.remove('hide'); canvas.focus({ preventScroll: true }); }
}

function waypointAt(i) { waypoint = i; banner('Waypoint · ' + R[i].n); open('Atlas'); }
function canTravel(i) { return s.disc.includes(i) && (!enemy || dist(x, z, enemy.x, enemy.z) > 14); }
function travel(i) {
  if (!canTravel(i)) { banner('Travel is unavailable during combat.'); return; }
  const [X, Z, L] = center(i);
  jumpTo(X + 7, Z + 16, L);
  save();
  close();
}

function open(name) {
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  if (['Atlas', 'Journal', 'Lore archive', 'Record', 'Pack'].includes(name)) sound.event('page');
  ui.panel = name; keys.clear(); actions.block = false;
  $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('modal').hidden = false;
  const target = $('panel');
  target.replaceChildren(textbox('div', 'The Tenfold Realm · Chronicle', 'eyebrow'));
  const heading = textbox('h2', name === 'Talk' ? R[trade].inh : name === 'Record' ? 'A recovered inscription' : name === 'Ending' ? 'The First Chord' : name);
  heading.id = 'panel-name';
  target.append(heading);
  const p = (txt) => target.append(textbox('p', txt));
  const listing = el('div', 'list');
  const add = (...args) => listing.append(row(...args));
  const actionList = el('div', 'tags');
  const act = (label, fn) => actionList.append(button(label, fn));

  switch (name) {
    case 'Controls':
      p('WASD / arrows move. Mouse looks after you click the view, or drag to look. Q turns left; C turns right. Page Up / Page Down look vertically. Shift sprints. Space jumps and swims upward.');
      p('E interact · left mouse or Z attack · R block · X evade · F cast · 1–6 select spell · Tab changes weapon · V drinks a tonic · H returns to the last safe place.');
      p('M atlas · J journal · I pack · Esc pause · P photograph. Mobile: use the thumb buttons and drag the view to look. Near a mechanism, the reticle tells you which spell it needs.');
      p('Start by finding Mara Vell at the settlement lanterns southwest of the mill. Explore, restore the nine mechanisms, and collect any three inscriptions to open the Star Gate on the coast.');
      break;
    case 'Pause':
      p('The world waits when this book is open.');
      act('Resume', close);
      act('Settings', () => open('Settings'));
      act('Controls', () => open('Controls'));
      act('Save', () => { save(true); open('Pause'); });
      act('Title screen', title);
      act('Credits', () => open('Credits'));
      break;
    case 'Credits':
      p('Stinky Weasel Productions · The Tenfold Realm');
      p('Original kingdom, writing, procedural PBR art, shaders and synthesized score. Three.js renderer, MIT License; full license is in the source package.');
      break;
    case 'Settings': {
      for (const [k, label] of [['music', 'Music'], ['amb', 'Ambience'], ['sfx', 'Effects'], ['sens', 'Look sensitivity']]) {
        const a = el('label', 'row');
        a.append(textbox('span', label));
        const b = el('input'); b.type = 'range'; b.min = k === 'sens' ? '.20' : '0'; b.max = k === 'sens' ? '2.5' : '1'; b.step = '.05'; b.value = s.settings[k];
        b.oninput = () => { s.settings[k] = Number(b.value); changeSettings(); };
        a.append(b); listing.append(a);
      }
      const q = button(s.settings.quality === 'high' ? 'High' : 'Low', () => { s.settings.quality = s.settings.quality === 'high' ? 'low' : 'high'; changeSettings(); open('Settings'); });
      add('Graphics quality', 'High enables shadows, reflections, dynamic local lights and selective bloom.', q);
      const toggle = button(s.settings.quiet ? 'Enabled' : 'Disabled', () => { s.settings.quiet = !s.settings.quiet; changeSettings(); open('Settings'); });
      toggle.setAttribute('aria-pressed', String(s.settings.quiet));
      add('Migraine Mode', 'Less decorative movement, no combat rings, lower contrast and no head bob.', toggle);
      break;
    }
    case 'Talk': {
      const r = R[trade];
      p(r.job.toUpperCase() + ' · ' + r.n + ' · ' + (objects.find((o) => o.i === trade && o.k === 'npc')?.routine || 'at work'));
      p('“' + (have(s, trade) ? r.end : r.voice) + '”');
      p(r.q + ' — ' + r.goal);
      if ([0, 6, 8].includes(trade)) act('Trade', () => open('Merchant'));
      if (have(s, 7) && trade === 0) p('Mara has unpacked her tool bench. The mill has its old rhythm again.');
      save();
      break;
    }
    case 'Merchant':
      p('Crowns: ' + s.gold + '. Your blades and quest records cannot be sold.');
      for (const [n, c] of Object.entries(shops)) {
        add(n, descriptions[n], iconEl(n, '#edd095', 16), button('Buy · ' + c, () => {
          if (!transact(s, n, c)) banner('Not enough crowns.');
          else { sound.event('coin'); save(); }
          open('Merchant');
        }));
      }
      for (const [n, count] of Object.entries(s.inv)) {
        if (!['Ironblade', 'Hunting Bow'].includes(n)) {
          add(n + ' ×' + count, 'Sell for ' + Math.max(1, Math.floor((shops[n] || 7) / 2)), iconEl(n, '#d9c49e', 16), button('Sell', () => {
            if (transact(s, n, shops[n] || 7, true)) {
              if (!s.inv[n] && n === 'Copper Mail') s.equipment[1] = 0;
              if (!s.inv[n] && n === SLOTS[s.equipment[0]]) s.equipment[0] = 0;
              sound.event('coin'); save();
            }
            open('Merchant');
          }));
        }
      }
      break;
    case 'Pack':
      p(s.gold + ' crowns · ' + s.xp + ' experience · ' + s.points + ' unspent upgrades.');
      for (const [n, count] of Object.entries(s.inv).sort(([a], [b]) => a.localeCompare(b))) {
        const equip = SLOTS.includes(n)
          ? button(s.equipment[0] === SLOTS.indexOf(n) ? 'Equipped' : 'Equip', () => { s.equipment[0] = SLOTS.indexOf(n); save(); open('Pack'); })
          : n === 'Copper Mail'
            ? button(s.equipment[1] ? 'Equipped' : 'Equip', () => { s.equipment[1] = 1; save(); open('Pack'); })
            : null;
        const eat = ['Potion', 'Rye Bread'].includes(n) ? button('Use', () => { consume(n); open('Pack'); }) : null;
        const brew = R.some((a) => a.resource === n) ? button('Brew tonic', () => { if (recipe(s, n)) { sound.event('coin'); save(); } open('Pack'); }) : null;
        add(n + ' ×' + count, descriptions[n] || 'A regional material. Brew into a healing tonic.', iconEl(n, '#edd095', 16), equip, eat, brew);
      }
      act('Progression', () => open('Progression'));
      act('Spells', () => open('Spells'));
      break;
    case 'Progression':
      p(s.points + ' points available. Essential spells are available immediately, so no path can strand the main story.');
      for (const [i, n, e] of [[0, 'Warrior', 'Stronger weapon damage and blocking.'], [1, 'Arcanist', 'More spell damage, stronger Renewal and quicker magic recovery.'], [2, 'Explorer', 'Faster movement and longer Starstep.']]) {
        const b = button('Train', () => { if (s.points > 0 && s.paths[i] < 4) { s.points--; s.paths[i]++; save(); open('Progression'); } });
        b.disabled = s.points <= 0 || s.paths[i] >= 4;
        add(n + ' · ' + s.paths[i] + '/4', e, b);
      }
      break;
    case 'Spells':
      for (let i = 0; i < 6; i++) {
        add((i + 1) + '. ' + SPELLS[i][0], SPELLS[i][2] + ' energy · ' + ['Heat and burn', 'Freezes sluices and slows enemies', 'Illuminates and awakens hidden markings', 'Moves weights and enemies', 'Restores health', 'Crosses a gap to safe ground'][i], iconEl(SPELLS[i][0], SPELLS[i][1], 16), button('Select', () => { s.spell = i; close(); }));
      }
      break;
    case 'Journal':
      p(s.ending ? 'The kingdom is tuned. The roads remain open.' : eligibleSky(s) ? 'The sky gate at Stormbreak Coast is open. Find the Keeper and decide what to do with the instrument.' : 'The Geography of a Chord: restore nine mechanisms and collect three inscriptions. Gold threads in the atlas show what a repaired region changed.');
      for (let i = 0; i < 10; i++) add((have(s, i) ? '✓ ' : i === current ? '› ' : '○ ') + R[i].q, s.disc.includes(i) ? R[i].goal : 'Uncharted region');
      p(s.secrets.length + '/10 hidden discoveries · ' + s.records.length + ' inscriptions recovered.');
      act('Lore archive', () => open('Lore archive'));
      break;
    case 'Lore archive':
      p('People called it a kingdom long after they forgot the word instrument.');
      for (const k of s.records) { const o = objects.find((x) => x.id === k); if (o) add(o.n, o.record || R[o.i].end); }
      if (!s.records.length) p('Inscriptions will appear here after you read them.');
      break;
    case 'Record':
      p(trade.record || R[trade.i].end);
      p('The lines do not trace a border. They link working parts.');
      break;
    case 'Atlas':
      renderAtlas(target, { s, current, x, z, yaw, layer, waypoint, onWaypoint: waypointAt, onTravel: travel, button, textbox, el });
      break;
    case 'Ending':
      p('The kingdom was built as an instrument to bring back the rain. It worked. But the old operators could also tune hunger and travel, closing rivers and passes to anyone who did not pay them. The Keeper was built to stop a second reign.');
      p('It recognizes that you found the truth by listening to its people. The instrument waits for a decision, not a conqueror.');
      for (const [label, msg] of [
        ['Open the instrument to the settlements', 'At dawn, every settlement chooses a keeper with a different job. No one gets the whole key. The wells begin to sing.'],
        ['Leave the instrument in balance', 'The hidden gates will close no road. The rivers keep their courses. People will remember that you left them a choice.'],
      ]) {
        act(label, () => {
          s.ending = label;
          if (label.startsWith('Open')) { s.gold += 25; storeItem(s, 'Star Charm', 1); }
          else { s.hp = 100; s.st = 100; s.mp = 100; }
          complete(s, 9); save(); sound.event('end'); open('Epilogue'); banner(msg);
        });
      }
      break;
    case 'Epilogue':
      p(typeof s.ending === 'string' ? s.ending + '.' : 'The final chord fades.');
      p('Mara puts an extra loaf in her window. Halen makes a small chair for the listener whose name nobody knows. The kingdom remains open for your return.');
      act('Continue exploring', close);
      act('Credits', () => open('Credits'));
      break;
  }
  if (listing.children.length) target.append(listing);
  if (actionList.children.length) target.append(actionList);
  $('close').focus();
}

function consume(n = 'Potion') {
  if (!s.inv[n]) { banner('No ' + n.toLowerCase() + ' left.'); return false; }
  if (s.hp >= 100) { banner('Already at full health.'); return false; }
  storeItem(s, n, -1);
  s.hp = Math.min(100, s.hp + (n === 'Potion' ? 45 : 16));
  sound.event('drink');
  save();
  return true;
}

function changeSettings() {
  stateStore.set(PREF, JSON.stringify(s.settings));
  sound.vol(s.settings);
  document.body.classList.toggle('quiet', s.settings.quiet);
  renderer.toneMappingExposure = s.settings.quiet ? 1.05 : 1.15;
  renderer.shadowMap.enabled = s.settings.quality === 'high';
  sun.castShadow = s.settings.quality === 'high' && layer === 0;
  resize();
  showLayers();
  if (started) save();
}

function title() {
  if (started) save();
  started = false; close(); layer = 0; current = 0;
  $('title').hidden = false; $('hud').classList.add('hide'); $('touch').classList.add('hide');
  if (document.pointerLockElement) document.exitPointerLock();
  incoming = read(KEY);
  showLayers();
}

function begin(resume) {
  const p = read(PREF);
  s = resume && incoming ? structuredClone(incoming) : fresh();
  if (p) Object.assign(s.settings, p);
  started = true; $('title').hidden = true; close(); clock = 11.3;
  for (const o of enemies) {
    o.hp = (s.boss.includes(o.i) && o.boss) || s.seen.includes(o.id + '-loot') ? 0 : o.max;
    o.x = o.home[0]; o.z = o.home[1]; o.attack = 1.08; o.wind = 0; o.mesh.visible = o.hp > 0;
  }
  jumpTo(...s.p, false);
  if (!resume) { yaw = -0.40; banner('First light in the Vale · Find Mara at the west settlement.'); }
  changeSettings();
  sound.open(s.settings);
  save();
  canvas.focus();
}

function photo() {
  if (!started) return;
  ui.photo = !ui.photo;
  document.body.classList.toggle('photo', ui.photo);
  camera.fov = ui.photo ? 52 : 66;
  camera.updateProjectionMatrix();
  if (ui.photo && document.pointerLockElement) document.exitPointerLock();
}

function resize() {
  w = innerWidth; h = innerHeight;
  const dpr = Math.min(devicePixelRatio, s.settings.quality === 'high' ? 1.5 : 0.83);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

canvas.tabIndex = 0;
window.addEventListener('resize', resize);
resize();
showLayers();
changeSettings();

$('continue').hidden = !incoming;
$('new').onclick = () => {
  if (incoming && !started) {
    open('New journey');
    const p = $('panel');
    p.append(textbox('p', 'Beginning again replaces the local save.'));
    p.append(button('Begin a new save', () => begin(false)));
  } else begin(false);
};
$('continue').onclick = () => begin(true);
$('help').onclick = () => open('Controls');
$('close').onclick = close;
$('photoBack').onclick = photo;
document.querySelectorAll('[data-panel]').forEach((b) => (b.onclick = () => open(b.dataset.panel)));

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || (!started && e.key !== 'Escape')) return;
  const k = e.key.toLowerCase();
  if (['escape', ' ', 'tab', 'pageup', 'pagedown', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && !ui.panel) e.preventDefault();
  if (k === 'escape') {
    if (document.pointerLockElement) document.exitPointerLock();
    if (ui.panel) { close(); return; }
    if (ui.photo) { photo(); return; }
    if (started) open('Pause');
    return;
  }
  if (!started || ui.panel) return;
  keys.add(k);
  if (e.repeat) return;
  if (k === 'e') interact();
  if (k === 'f') cast();
  if (k === 'z') strike();
  if (k === 'v') consume();
  if (k === 'h') reset();
  if (k === 'x' && s.st >= 15) { dodge = 0.26; s.st -= 15; sound.event('dodge'); }
  if (k === ' ' && grounded) { vy = 8.6; grounded = false; }
  if (k === 'tab') {
    for (let j = 1; j <= 3; j++) {
      const c = (s.equipment[0] + j) % 3;
      if (s.inv[SLOTS[c]]) { s.equipment[0] = c; break; }
    }
  }
  if (/^([1-6])$/.test(k)) s.spell = Number(k) - 1;
  if (k === 'i') open('Pack');
  if (k === 'j') open('Journal');
  if (k === 'm') open('Atlas');
  if (k === 'p') photo();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); actions.block = false; });
window.addEventListener('pagehide', () => { if (started) save(); });

let drag = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (!started || ui.panel) return;
  sound.open(s.settings);
  if (e.button === 2) { actions.block = true; return; }
  if (document.pointerLockElement === canvas) { strike(); return; }
  drag = [e.clientX, e.clientY];
  if (e.pointerType === 'mouse' && typeof canvas.requestPointerLock === 'function' && !ui.photo) {
    try { const x = canvas.requestPointerLock(); x?.catch?.(() => {}); } catch {}
  }
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
function orient(dx, dy) {
  yaw += dx * 0.0023 * s.settings.sens;
  pitch = clamp(pitch - dy * 0.0023 * s.settings.sens, -1.45, 1.45);
}
document.addEventListener('pointermove', (e) => {
  if (!started || ui.panel) return;
  if (document.pointerLockElement === canvas) orient(e.movementX, e.movementY);
  else if (drag) { orient(e.clientX - drag[0], e.clientY - drag[1]); drag = [e.clientX, e.clientY]; }
});
document.addEventListener('pointerup', () => { drag = null; actions.block = false; });
document.addEventListener('pointercancel', () => { drag = null; actions.block = false; });

document.querySelectorAll('[data-hold]').forEach((b) => {
  function clear() { keys.delete(b.dataset.hold); }
  b.onpointerdown = (e) => { keys.add(b.dataset.hold); b.setPointerCapture(e.pointerId); };
  b.onpointerup = clear; b.onpointercancel = clear; b.onlostpointercapture = clear;
});
document.querySelectorAll('[data-action]').forEach((b) => (b.onclick = () => {
  const a = b.dataset.action;
  if (a === 'interact') interact();
  if (a === 'hit') strike();
  if (a === 'cast') cast();
  if (a === 'cycle') s.spell = (s.spell + 1) % 6;
  if (a === 'jump' && grounded) { vy = 8.1; grounded = false; }
  if (a === 'dodge' && s.st >= 15) { dodge = 0.26; s.st -= 15; sound.event('dodge'); }
}));

let last = 0, acc = 0, updateHud = 0, lastSave = 0;
function frame(t) {
  if (!last) last = t;
  const rawDt = Math.min(0.08, (t - last) / 1000);
  acc += rawDt;
  last = t;
  while (acc >= 1 / 60) { stepSim(1 / 60); acc -= 1 / 60; }
  stepVisuals(rawDt);
  if (started && t - updateHud > 110) { maintainHud(); updateHud = t; }
  if (started && t - lastSave > 17000) { save(); lastSave = t; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).get('qa') === '1') {
  window.tenfoldQA = {
    state: () => structuredClone(s),
    pose: () => ({ x, y, z, yaw, layer, current, focus: focus?.id }),
    world: () => objects.map((o) => ({ id: o.id, k: o.k, x: o.x, z: o.z, l: o.l, i: o.i, n: o.n })),
    near(id) { const o = objects.find((q) => q.id === id); if (!o) throw new Error(id); jumpTo(o.x, o.z + 2.8, o.l, false); yaw = 0; },
    settle(t) { for (let i = 0; i < t; i++) stepSim(1 / 60); stepVisuals(Math.max(1 / 60, t / 60)); maintainHud(); },
    get counts() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, objects: objects.length, audio: sound.ctx?.state }; },
    visible: (n) => Boolean(scene.getObjectByName(n)?.visible),
    safe,
    eligible: () => eligibleSky(s),
  };
}
