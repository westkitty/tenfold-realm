import { R, CONNECTIONS, have } from './world.mjs';

const NS = 'http://www.w3.org/2000/svg';

function mk(tag, attrs = {}, copy = '') {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (copy) n.textContent = copy;
  return n;
}

const PATHS = {
  Fire: '<path d="M12 2c1.5 3.8 5.2 5.4 5.2 10.1a5.2 5.2 0 1 1-10.4 0c0-2.6 1.3-4.6 2.8-6.4.2 1.8 1.2 2.9 2.4 3.2-.5-2.3-.7-4.5 0-6.9z" fill="currentColor" opacity=".25"/><path d="M12 2c1.5 3.8 5.2 5.4 5.2 10.1a5.2 5.2 0 1 1-10.4 0c0-2.6 1.3-4.6 2.8-6.4.2 1.8 1.2 2.9 2.4 3.2-.5-2.3-.7-4.5 0-6.9z"/>',
  Frost: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9 4l3 2.5L15 4M9 20l3-2.5L15 20M4.5 10.5L7.5 10l-1-3M19.5 13.5L16.5 14l1 3"/>',
  Light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M4.9 4.9l2.5 2.5M16.6 16.6l2.5 2.5M19.1 4.9l-2.5 2.5M7.4 16.6l-2.5 2.5"/>',
  Force: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="10" opacity=".65"/>',
  Renewal: '<path d="M19 4C11 4 6 9 6 17c5 0 11-3 13-13z" fill="currentColor" opacity=".2"/><path d="M19 4C11 4 6 9 6 17c5 0 11-3 13-13zM6 17L4 21M9.5 13.5L15 8"/>',
  Starstep: '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" fill="currentColor" opacity=".22"/><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/>',
  Ironblade: '<path d="M19 3l2 2-9.5 9.5 2 2-1.5 1.5-2.5-2.5-3.5 3.5-1.5-1.5 3.5-3.5-2.5-2.5 1.5-1.5 2 2z"/>',
  Forgeblade: '<path d="M20 3l1.5 1.5-1.5 4.5-7 7 2 2-1.5 1.5-2.5-2.5-3.5 3.5-2-2 3.5-3.5-2.5-2.5 1.5-1.5 2 2 7-7z" fill="currentColor" opacity=".25"/><path d="M20 3l1.5 1.5-1.5 4.5-7 7 2 2-1.5 1.5-2.5-2.5-3.5 3.5-2-2 3.5-3.5-2.5-2.5 1.5-1.5 2 2 7-7z"/>',
  'Hunting Bow': '<path d="M5 19C5 10 10 5 19 5M5 19L19 5M14 4l6 1-1 6"/>',
  'Copper Mail': '<path d="M6 5l6-2 6 2 2 4-3 2v9H7v-9L4 9z" fill="currentColor" opacity=".2"/><path d="M6 5l6-2 6 2 2 4-3 2v9H7v-9L4 9zM12 3v17"/>',
  Potion: '<path d="M9 3h6M10 3v4l-5 6.5A4 4 0 0 0 8.2 20h7.6a4 4 0 0 0 3.2-6.5L14 7V3" fill="currentColor" opacity=".2"/><path d="M9 3h6M10 3v4l-5 6.5A4 4 0 0 0 8.2 20h7.6a4 4 0 0 0 3.2-6.5L14 7V3M7 14h10"/>',
  'Rye Bread': '<path d="M4 15c0-4.5 3.5-8 8-8s8 3.5 8 8v2H4z" fill="currentColor" opacity=".22"/><path d="M4 15c0-4.5 3.5-8 8-8s8 3.5 8 8v2H4zM9 8.5l2 3M13 8.5l2 3"/>',
  'Star Charm': '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M7 7l10 10M17 7L7 17"/>',
  resource: '<path d="M12 3l6 5-2 11H8L6 8z" fill="currentColor" opacity=".2"/><path d="M12 3l6 5-2 11H8L6 8zM12 3v16"/>',
};

export function iconEl(name, color = '#f0cf92', size = 16) {
  const span = document.createElement('span');
  span.className = 'ico';
  span.setAttribute('aria-hidden', 'true');
  span.style.color = color;
  const body = PATHS[name] || PATHS.resource;
  span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  return span;
}

const REGION_EMBLEMS = [
  // 0: Vale Windmill sails & wheel
  (X, Y) => [`M${X - 8} ${Y - 8}L${X + 8} ${Y + 8}M${X + 8} ${Y - 8}L${X - 8} ${Y + 8}`, `M${X - 5} ${Y}a5 5 0 1 0 10 0a5 5 0 1 0 -10 0`],
  // 1: Elderwood Root & Tree
  (X, Y) => [`M${X} ${Y - 9}v13M${X - 7} ${Y - 2}l7 -7 7 7M${X - 8} ${Y + 7}q4 -4 8 -3t8 3`],
  // 2: Frostcrown Observatory dome & star
  (X, Y) => [`M${X - 9} ${Y + 5}h18M${X - 7} ${Y + 5}a7 7 0 0 1 14 0M${X} ${Y - 9}v5M${X - 2.5} ${Y - 6.5}h5`],
  // 3: Whispering Mire stepped stair & waves
  (X, Y) => [`M${X - 8} ${Y + 6}h5v-4h5v-4h5M${X - 9} ${Y + 9}q4 -2 9 0t9 0`],
  // 4: Ashen Expanse forge anvil & flame
  (X, Y) => [`M${X - 8} ${Y + 6}h16M${X - 5} ${Y + 6}l2 -5h4l2 5M${X} ${Y - 9}q4 4 0 8q-4 -4 0 -8`],
  // 5: Crystal Deep prism spire
  (X, Y) => [`M${X} ${Y - 10}l6 8-6 9-6-9zM${X} ${Y - 10}v17M${X - 6} ${Y - 2}h12`],
  // 6: Stormbreak Lighthouse & rays
  (X, Y) => [`M${X - 3} ${Y + 7}l1.5 -12h3L${X + 3} ${Y + 7}zM${X - 9} ${Y - 6}l5 2M${X + 9} ${Y - 6}l-5 2M${X} ${Y - 10}v3`],
  // 7: Amberwood leaf
  (X, Y) => [`M${X + 6} ${Y - 8}C${X - 4} ${Y - 8} ${X - 8} ${Y} ${X - 6} ${Y + 8}C${X + 2} ${Y + 8} ${X + 8} ${Y + 2} ${X + 6} ${Y - 8}zM${X - 6} ${Y + 8}L${X + 3} ${Y - 2}`],
  // 8: Sunken Sands buried arch
  (X, Y) => [`M${X - 9} ${Y + 6}h18M${X - 6} ${Y + 6}v-7a6 6 0 0 1 12 0v7M${X} ${Y - 10}v2`],
  // 9: Astral Reach armillary rings
  (X, Y) => [`M${X - 8} ${Y}a8 4 30 1 0 16 0a8 4 30 1 0 -16 0M${X - 8} ${Y}a8 4 -30 1 0 16 0a8 4 -30 1 0 -16 0`],
];

// #22 Heirloom Illustrated SVG Atlas
export function renderAtlas(container, ctx) {
  const { s, current, x, z, yaw, layer, waypoint, onWaypoint, onTravel, button, textbox, el } = ctx;
  const svg = mk('svg', { viewBox: '0 0 660 410', role: 'group', 'aria-label': 'Illustrated atlas. Select discovered regions to set a waypoint.' });
  svg.classList.add('map');

  const defs = mk('defs');
  const seaGrad = mk('linearGradient', { id: 'seaG', x1: '0', y1: '0', x2: '1', y2: '1' });
  seaGrad.append(mk('stop', { offset: '0%', 'stop-color': '#18212f' }), mk('stop', { offset: '100%', 'stop-color': '#111822' }));
  const landGrad = mk('linearGradient', { id: 'landG', x1: '0', y1: '0', x2: '0', y2: '1' });
  landGrad.append(mk('stop', { offset: '0%', 'stop-color': '#3e4a44' }), mk('stop', { offset: '100%', 'stop-color': '#2f3a34' }));
  defs.append(seaGrad, landGrad);
  svg.append(defs);

  // Ocean parchment background & outer frame
  svg.append(mk('rect', { x: 0, y: 0, width: 660, height: 410, fill: 'url(#seaG)' }));
  svg.append(mk('rect', { x: 7, y: 7, width: 646, height: 396, fill: 'none', stroke: '#8f775566', 'stroke-width': 1 }));

  // Latitude/Longitude rhumb lines
  for (let gx = 80; gx < 470; gx += 95) svg.append(mk('line', { x1: gx, y1: 12, x2: gx, y2: 398, stroke: '#9b8763', opacity: 0.11, 'stroke-width': 0.8 }));
  for (let gy = 80; gy < 380; gy += 85) svg.append(mk('line', { x1: 12, y1: gy, x2: 475, y2: gy, stroke: '#9b8763', opacity: 0.11, 'stroke-width': 0.8 }));

  // Sea waves outside landmass
  for (let k = 0; k < 18; k++) {
    const wx = 32 + ((k * 73) % 410), wy = 34 + ((k * 53) % 340);
    svg.append(mk('path', { d: `M${wx} ${wy}q8 -4 16 0t16 0`, stroke: '#628393', opacity: 0.22, fill: 'none', 'stroke-width': 1 }));
  }

  // Organic main landmass coastline + shallow coastal halo
  const coastPath = 'M46 78Q95 28 168 32T305 38Q388 30 440 68L456 128Q466 175 446 218T468 298Q444 352 378 372T252 368Q168 390 88 362T48 258Q24 170 46 78Z';
  svg.append(mk('path', { d: coastPath, fill: 'none', stroke: '#5d828e', opacity: 0.35, 'stroke-width': 7 }));
  svg.append(mk('path', { d: coastPath, fill: 'url(#landG)', stroke: '#b89f72', 'stroke-width': 1.6 }));

  // Subtle topographic hatchings
  for (let i = 0; i < 20; i++) {
    const xx = 68 + ((i * 41) % 360), yy = 62 + ((i * 67) % 280);
    svg.append(mk('path', { d: `M${xx - 14} ${yy - 6}q12 16 32 7t20 -9`, stroke: '#bfb793', opacity: 0.18, fill: 'none', 'stroke-width': 0.9 }));
  }

  // Winding river & canal course
  svg.append(mk('path', { d: 'M146 66C165 135 278 112 234 210S304 294 434 342', stroke: '#6f9ca3', opacity: 0.72, 'stroke-width': 4.5, fill: 'none', 'stroke-linecap': 'round' }));

  // Framed Cartouches for Subterranean & Celestial layers on right
  for (const [cy, title, sub] of [[30, 'CELESTIAL LAYER', 'Astral Reach'], [208, 'SUBTERRANEAN LAYER', 'Crystal Deep']]) {
    svg.append(mk('rect', { x: 486, y: cy, width: 156, height: 158, rx: 3, fill: '#171d2c', stroke: '#8c7755', 'stroke-width': 1.2 }));
    svg.append(mk('rect', { x: 491, y: cy + 5, width: 146, height: 148, fill: 'none', stroke: '#8c775544', 'stroke-width': 0.8 }));
    svg.append(mk('text', { x: 564, y: cy + 20, 'text-anchor': 'middle', class: 'atlas-cap' }, title));
  }

  // Compass Rose (bottom left)
  const rose = mk('g', { transform: 'translate(54 358)' });
  rose.append(
    mk('circle', { cx: 0, cy: 0, r: 22, fill: '#18202c', stroke: '#9f875e', 'stroke-width': 1 }),
    mk('path', { d: 'M0 -20L4 -4 20 0 4 4 0 20 -4 4 -20 0 -4 -4z', fill: '#d6b479', opacity: 0.85 }),
    mk('path', { d: 'M0 -20L4 -4 0 0zM20 0L4 4 0 0zM0 20L-4 4 0 0zM-20 0L-4 -4 0 0z', fill: '#8a6b41' }),
    mk('text', { x: 0, y: -25, 'text-anchor': 'middle' }, 'N')
  );
  svg.append(rose);

  const co = (i) => (i === 5 ? [564, 286] : i === 9 ? [564, 108] : [255 + R[i].x * 0.86, 200 + R[i].z * 0.78]);

  // Curved golden resonance threads for repaired connections
  for (const [a, b, desc] of CONNECTIONS) {
    if (!have(s, a) && !s.ending) continue;
    const [X, Y] = co(a), [A, B] = co(b);
    const mx = (X + A) * 0.5 + (B - Y) * 0.14;
    const my = (Y + B) * 0.5 - (A - X) * 0.14;
    const c = mk('path', {
      d: `M${X} ${Y}Q${mx} ${my} ${A} ${B}`,
      fill: 'none',
      stroke: '#f0c87e',
      'stroke-width': 2.2,
      'stroke-dasharray': '5 4',
      opacity: 0.88,
      class: s.settings.quiet ? '' : 'thread-flow',
    });
    c.append(mk('title', {}, desc));
    svg.append(c);
  }

  // 10 Regional medallions with bespoke emblems
  for (let i = 0; i < 10; i++) {
    const [X, Y] = co(i);
    const visible = s.disc.includes(i);
    const r = R[i];
    const g = mk('g', { role: 'button', tabindex: 0, 'aria-label': visible ? r.n : 'Uncharted region' });
    const h = visible ? '#' + r.soil.toString(16).padStart(6, '0') : '#232a37';
    const isDone = have(s, i);

    if (waypoint === i) {
      g.append(mk('circle', { cx: X, cy: Y, r: 31, fill: 'none', stroke: '#fff2a9', 'stroke-width': 1.4, 'stroke-dasharray': '3 3', opacity: 0.85 }));
    }
    g.append(mk('circle', {
      cx: X, cy: Y,
      r: visible ? 25 : 18,
      fill: h,
      stroke: waypoint === i ? '#fff2a9' : isDone ? '#f2cc84' : visible ? '#d8ba8c' : '#85857455',
      'stroke-width': waypoint === i ? 2.6 : isDone ? 2.0 : 1.1,
    }));

    if (visible) {
      const emblem = REGION_EMBLEMS[i] || REGION_EMBLEMS[0];
      for (const d of emblem(X, Y)) {
        g.append(mk('path', { d, fill: 'none', stroke: '#f5e1ab', 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      }
      if (isDone) g.append(mk('circle', { cx: X + 18, cy: Y - 18, r: 5, fill: '#f2cc84', stroke: '#19212d', 'stroke-width': 1.2 }));
    }

    g.append(mk('text', { x: X, y: Y + 37, 'text-anchor': 'middle' }, visible ? r.n : 'Uncharted'));
    if (visible) {
      g.addEventListener('click', () => onWaypoint(i));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter') onWaypoint(i); });
    }
    svg.append(g);
  }

  // Player golden directional diamond marker matching legend
  const [PX, PY] = layer === 0 ? [255 + x * 0.86, 200 + z * 0.78] : co(current);
  const pMarker = mk('g', { transform: `translate(${PX} ${PY}) rotate(${((yaw * 180) / Math.PI).toFixed(1)})`, 'pointer-events': 'none' });
  pMarker.append(
    mk('polygon', { points: '0,-8.5 5.5,0 0,6.5 -5.5,0', fill: '#ffe79c', stroke: '#19212d', 'stroke-width': 1.5 }),
    mk('circle', { cx: 0, cy: 0, r: 1.6, fill: '#19212d' })
  );
  svg.append(pMarker);

  container.append(svg);

  const group = el('div', 'tags');
  for (const i of s.disc) group.append(button('Travel: ' + R[i].short, () => onTravel(i)));
  container.append(group, textbox('p', 'Gold threads are consequences already working. The diamond marks your position. Select a discovered region for a waypoint.', 'hint'));
}
