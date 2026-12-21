// Pressed flowers, drawn as botanical illustrations: flat, slightly faded colours with a fine ink line,
// the way a flower looks once it has spent a few weeks in a heavy book. Placeholder until the couple's
// own pressed flowers are photographed; every piece is drawn here, nothing is generated or copied.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  kids.forEach(k => k && e.append(k));
  return e;
};

const C = {
  line: '#4F5E48', stem: '#7E8F6E', leaf: '#9CAE86', leafDark: '#87996F',
  lavender: '#9C8DBF', lavenderDark: '#7F6FA6', blue: '#8FB0DA', yellow: '#E2C66B',
  white: '#F7F3E8', rose: '#DDA5B1', roseDeep: '#C9848F', blush: '#E9C9C4'
};

// small repeatable randomness, so a layout looks hand-placed but never changes between visits
function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const rot = (x, y, a) => `translate(${x} ${y}) rotate(${a})`;

/** A pointed leaf with a midrib, pointing along +x from its base. */
function leaf(len, wid, fill = C.leaf) {
  return el('g', {},
    el('path', { d: `M0,0 C${len * .3},${-wid} ${len * .7},${-wid * .9} ${len},0 C${len * .7},${wid * .9} ${len * .3},${wid} 0,0z`, fill, stroke: C.line, 'stroke-width': .5 }),
    el('path', { d: `M0,0 Q${len * .5},${wid * .08} ${len * .92},0`, fill: 'none', stroke: C.line, 'stroke-width': .4, opacity: .7 }));
}

/** A gently curved stem from (0,0) along +x, returned with points along it for attaching things. */
function stem(len, bend, r) {
  const d = `M0,0 Q${len / 2},${bend} ${len},${bend * .4 + (r() - .5) * 4}`;
  const at = t => { const u = 1 - t; return [2 * u * t * (len / 2) + t * t * len, 2 * u * t * bend + t * t * (bend * .4)]; };
  return { path: el('path', { d, fill: 'none', stroke: C.stem, 'stroke-width': 1.1, 'stroke-linecap': 'round' }), at };
}

function lavender(len, r) {
  const g = el('g'), s = stem(len, (r() - .5) * 40, r);
  g.append(s.path);
  for (let i = 0; i < 16; i++) {
    const t = .45 + i / 16 * .55, [x, y] = s.at(t), side = i % 2 ? 1 : -1, size = 3.4 - i / 16 * 1.4;
    g.append(el('ellipse', { cx: x, cy: y + side * 2.2, rx: size * 1.3, ry: size, transform: `rotate(${side * 25} ${x} ${y + side * 2.2})`, fill: i % 3 ? C.lavender : C.lavenderDark, stroke: C.line, 'stroke-width': .35 }));
  }
  const [lx, ly] = s.at(.25);
  g.append(el('g', { transform: rot(lx, ly, -40) }, leaf(len * .32, 2.2, C.leafDark)));
  return g;
}

function smallFlower(rad, petals, fill, centre) {
  const g = el('g');
  for (let i = 0; i < petals; i++) {
    const a = i / petals * 360;
    g.append(el('ellipse', { cx: rad * .55, cy: 0, rx: rad * .55, ry: rad * .42, transform: `rotate(${a})`, fill, stroke: C.line, 'stroke-width': .35 }));
  }
  g.append(el('circle', { r: rad * .28, fill: centre, stroke: C.line, 'stroke-width': .3 }));
  return g;
}

function forgetMeNot(len, r) {
  const g = el('g'), s = stem(len, (r() - .5) * 46, r);
  g.append(s.path);
  for (const t of [.55, .68, .8, .9, 1]) {
    const [x, y] = s.at(t), side = r() > .5 ? 1 : -1, bx = x + 4, by = y + side * (5 + r() * 8);
    g.append(el('path', { d: `M${x},${y} Q${x + 2},${(y + by) / 2} ${bx},${by}`, fill: 'none', stroke: C.stem, 'stroke-width': .8 }));
    g.append(el('g', { transform: `translate(${bx} ${by})` }, smallFlower(4.2 + r() * 1.4, 5, C.blue, C.yellow)));
  }
  for (const t of [.2, .4]) { const [x, y] = s.at(t); g.append(el('g', { transform: rot(x, y, (r() > .5 ? 1 : -1) * (35 + r() * 20)) }, leaf(len * .22, 3.4))); }
  return g;
}

function daisy(len, r) {
  const g = el('g'), s = stem(len, (r() - .5) * 40, r);
  g.append(s.path);
  const [x, y] = s.at(1), head = el('g', { transform: `translate(${x} ${y})` });
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * 360 + r() * 6;
    head.append(el('path', { d: 'M3,0 C7,-2.6 15,-2.2 17,0 C15,2.2 7,2.6 3,0z', transform: `rotate(${a})`, fill: C.white, stroke: C.line, 'stroke-width': .4 }));
  }
  head.append(el('circle', { r: 5, fill: C.yellow, stroke: C.line, 'stroke-width': .45 }));
  for (let i = 0; i < 14; i++) head.append(el('circle', { cx: (r() - .5) * 6, cy: (r() - .5) * 6, r: .45, fill: '#B89A3E' }));
  g.append(head);
  for (const t of [.3, .55]) { const [lx, ly] = s.at(t); g.append(el('g', { transform: rot(lx, ly, (t < .4 ? -1 : 1) * 40) }, leaf(len * .25, 4))); }
  return g;
}

function rose(len, r) {
  const g = el('g'), s = stem(len, (r() - .5) * 30, r);
  g.append(s.path);
  const [x, y] = s.at(1), head = el('g', { transform: `translate(${x} ${y})` });
  // outer petals, then tighter rings toward the centre, like a rose pressed flat
  for (const [ring, count, size, fill] of [[10, 7, 11, C.rose], [6.5, 6, 8, C.rose], [3.6, 5, 5.5, C.roseDeep]]) {
    for (let i = 0; i < count; i++) {
      const a = i / count * 360 + ring * 7;
      head.append(el('path', { d: `M0,0 C${size * .2},${-size} ${size * 1.6},${-size * .9} ${size * 1.5},0 C${size * 1.6},${size * .9} ${size * .2},${size} 0,0z`, transform: `rotate(${a}) translate(${ring * .4} 0)`, fill, stroke: C.line, 'stroke-width': .4, opacity: .96 }));
    }
  }
  head.append(el('path', { d: 'M-1.5,0 a1.5,1.5 0 1,1 3,0 a2.6,2.6 0 1,1 -4.4,1.2 a3.6,3.6 0 1,1 6.6,-1.6', fill: 'none', stroke: C.line, 'stroke-width': .5 }));
  g.append(head);
  for (const t of [.35, .6]) { const [lx, ly] = s.at(t); g.append(el('g', { transform: rot(lx, ly, (t < .5 ? -1 : 1) * 42) }, leaf(15, 6))); }
  return g;
}

function baby(len, r) {
  const g = el('g'), s = stem(len, (r() - .5) * 16, r);
  g.append(s.path);
  for (let i = 0; i < 7; i++) {
    const [x, y] = s.at(.45 + i * .08), bx = x + 4 + r() * 8, by = y + (r() - .5) * 26;
    g.append(el('path', { d: `M${x},${y} L${bx},${by}`, stroke: C.stem, 'stroke-width': .6 }));
    for (let k = 0; k < 4; k++) g.append(el('circle', { cx: bx + (r() - .5) * 6, cy: by + (r() - .5) * 6, r: 1.5 + r() * .8, fill: C.white, stroke: C.line, 'stroke-width': .3 }));
  }
  return g;
}

function sprig(len, r) {
  const g = el('g'), s = stem(len, (r() - .5) * 44, r);
  g.append(s.path);
  for (let i = 0; i < 6; i++) {
    const [x, y] = s.at(.25 + i * .13), side = i % 2 ? 1 : -1;
    g.append(el('g', { transform: rot(x, y, side * (38 + r() * 12)) }, leaf(12 + r() * 5, 3.6, i % 2 ? C.leaf : C.leafDark)));
  }
  return g;
}

const KINDS = { lavender, forgetMeNot, daisy, rose, baby, sprig };

/**
 * A cluster of pressed flowers fanning out from one point (a corner of a card, a page, a frame).
 * angle: the direction the cluster points, in degrees. scale: 1 is about 120 px long.
 */
export function cluster({ seed = 7, angle = -45, scale = 1, kinds = ['rose', 'lavender', 'forgetMeNot', 'sprig', 'baby', 'daisy'] } = {}) {
  const r = rng(seed), g = el('g', { class: 'pressed' });
  const order = [...kinds].sort(() => r() - .5);
  order.forEach((k, i) => {
    const spread = (i - (order.length - 1) / 2) * 17 + (r() - .5) * 8;
    const len = (k === 'rose' ? 84 : k === 'daisy' ? 92 : 104) + r() * 22;
    const a = (angle + spread) * Math.PI / 180, start = 6 + r() * 14;
    g.append(el('g', { transform: `translate(${Math.cos(a) * start} ${Math.sin(a) * start}) rotate(${angle + spread})` }, KINDS[k](len, r)));
  });
  return el('g', { transform: `scale(${scale})` }, g);
}

/** An SVG that holds one or more clusters, sized to its box. The soft shadow lifts it off the paper like a real pressing. */
export function pressedArt(w, h, clusters) {
  const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', class: 'pressed-art' });
  const defs = el('defs', {}, el('filter', { id: 'press-shadow', x: '-10%', y: '-10%', width: '120%', height: '120%' },
    el('feDropShadow', { dx: '.6', dy: '1', stdDeviation: '.8', 'flood-color': '#2b3a2d', 'flood-opacity': '.22' })));
  svg.append(defs);
  for (const c of clusters) svg.append(el('g', { transform: `translate(${c.x} ${c.y})`, filter: 'url(#press-shadow)' }, cluster(c)));
  return svg;
}
