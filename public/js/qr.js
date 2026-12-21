// Table-card QR codes the couple can style: dot shape, outer shape, and their initials in the middle.
// Uses the highest error correction (H, about 30% can be covered) so the initials never stop a scan.
import qrcode from '/vendor/qrcode.mjs';

const NS = 'http://www.w3.org/2000/svg';
const QUIET = 4;                // blank modules around the code, which scanners need
const HOLE = 0.3;               // share of the code width cleared for the initials (9% of the area, well under the 30% limit)

export const DOTS = [['names', 'Names'], ['square', 'Square'], ['round', 'Round'], ['petal', 'Petal']];
export const SHAPES = [['square', 'Square'], ['circle', 'Circle'], ['arch', 'Arch'], ['heart', 'Heart']];
export const FILLS = [['full', 'Full'], ['soft', 'Soft']];

// outer shapes as polygons in their own units; ANCHOR is where the code's centre goes
const ring = (count, fn) => Array.from({ length: count }, (_, i) => fn(i / count * Math.PI * 2));
const OUTLINES = {
  circle: ring(96, t => [Math.cos(t), Math.sin(t)]),
  arch: [[-1, 1.5], ...ring(48, t => [Math.cos(Math.PI + t / 2), Math.sin(Math.PI + t / 2)]).concat([[1, 0]]), [1, 1.5]],
  heart: ring(120, t => [16 * Math.sin(t) ** 3 / 17, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17])
};
const ANCHOR = { circle: [0, 0], arch: [0, .55], heart: [0, .1] };   // the widest square sits a little below the middle
const bounds = pts => pts.reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [Infinity, Infinity, -Infinity, -Infinity]);
function inside(pts, x, y) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
// distance to the nearest edge, so decoration dots never touch the outline
function edgeRoom(pts, x, y) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [x1, y1] = pts[j], [x2, y2] = pts[i], dx = x2 - x1, dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
  }
  return best;
}
export const INKS = [['#1F2A20', 'Forest'], ['#5E7558', 'Sage']];

const svg = (tag, attrs = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// one module at (x, y), 1 unit wide
const DOT = {
  square: (x, y) => `M${x},${y}h1v1h-1z`,
  round: (x, y) => `M${x + .5},${y + .04}a.46,.46 0 1,1 0,.92a.46,.46 0 1,1 0,-.92z`,
  petal: (x, y) => `M${x + .03},${y + .97}V${y + .45}A.42,.42 0 0 1 ${x + .45},${y + .03}H${x + .97}V${y + .55}A.42,.42 0 0 1 ${x + .55},${y + .97}z`
};

// a w×w box at (x, y) whose corners follow the dot style
function box(x, y, w, style) {
  if (style === 'square') return `M${x},${y}h${w}v${w}h${-w}z`;
  const r = w * (style === 'round' ? .32 : .36);
  const [a, b] = style === 'round' ? [r, r] : [r, 0];   // petal: two round corners, two sharp
  return `M${x + a},${y}H${x + w - b}${b ? `A${b},${b} 0 0 1 ${x + w},${y + b}` : ''}V${y + w - a}A${a},${a} 0 0 1 ${x + w - a},${y + w}H${x + b}${b ? `A${b},${b} 0 0 1 ${x},${y + w - b}` : ''}V${y + a}A${a},${a} 0 0 1 ${x + a},${y}z`;
}

/**
 * Build the code as an SVG. Colours come in as plain values so the same picture
 * works on screen, in a download, and in print.
 */
export function qrSvg(text, { dots = 'round', shape = 'square', fill = 'full', initials = '', names = [], ink = '#1F2A20', paper = '#FFFFFF', soft = '#DCE4D6', letters = '#7F9677', withText = true } = {}) {
  const spell = dots === 'names' && names.length;
  if (spell) { initials = ''; fill = 'soft'; }   // the names are the decoration: no hole, and a pale fill (a full one fails scans)
  const q = qrcode(0, 'H');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();

  // the part of the grid cleared for the initials, snapped to whole modules and centred
  let hole = 0;
  if (initials) { hole = Math.round(n * HOLE); if ((n - hole) % 2) hole += 1; }
  const h0 = (n - hole) / 2, h1 = h0 + hole;
  const inHole = (r, c) => hole && r >= h0 - .5 && r < h1 + .5 && c >= h0 - .5 && c < h1 + .5;
  const isEye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

  // canvas size per outer shape. A square code keeps the full quiet zone. Shaped codes fill the rest of
  // the shape with dots so the whole thing reads as a circle, arch or heart, leaving a clear gap
  // around the real code so scanners can still find its edge.
  let W, H, ox, oy, outline = null;
  const decor = [];
  if (shape in OUTLINES) {
    const gap = fill === 'full' ? 2 : QUIET;
    const poly = OUTLINES[shape];
    const [minX, minY, maxX, maxY] = bounds(poly), [ax, ay] = ANCHOR[shape];
    const half = n / 2 + gap;
    // grow the shape until the code and its gap sit fully inside, with half a module to spare
    let k = half;
    const fits = k => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].every(([u, v]) => inside(poly, ax + u * (half + .5) / k, ay + v * (half + .5) / k));
    while (!fits(k)) k += .25;
    W = Math.ceil((maxX - minX) * k) + 2; H = Math.ceil((maxY - minY) * k) + 2;
    const sx = x => (x - minX) * k + 1, sy = y => (y - minY) * k + 1;
    ox = Math.round(sx(ax) - n / 2); oy = Math.round(sy(ay) - n / 2);
    const pts = poly.map(([x, y]) => [sx(x), sy(y)]);
    const rng = seeded(n * 7 + text.length), odds = fill === 'full' ? .5 : .45;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nearCode = x >= ox - gap && x < ox + n + gap && y >= oy - gap && y < oy + n + gap;
      if (!nearCode && inside(pts, x + .5, y + .5) && edgeRoom(pts, x + .5, y + .5) > .9 && rng() < odds) decor.push([x, y]);
    }
    outline = svg('path', { d: 'M' + pts.map(p => p.map(v => v.toFixed(2)).join(',')).join('L') + 'z', fill: paper, stroke: ink, 'stroke-width': .35, 'stroke-linejoin': 'round' });
  } else {
    W = H = n + QUIET * 2;
    ox = oy = QUIET;
  }

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, xmlns: NS, role: 'img', 'aria-label': 'QR code for the wedding camera', 'shape-rendering': dots === 'square' ? 'crispEdges' : 'geometricPrecision' });
  // square codes sit on a paper square; circles and arches are their own paper shape
  root.append(outline || svg('rect', { width: W, height: H, fill: paper }));
  if (decor.length) root.append(svg('path', { d: decor.map(([x, y]) => DOT[spell ? 'round' : dots](x, y)).join(''), fill: fill === 'full' ? ink : soft }));

  let d = '';
  if (spell) {
    // Each module becomes a 3×3 grid. Scanners read the middle, which stays true to the code;
    // the eight around it are free, and draw the names in a softer ink.
    const mask = namesMask(names, n), C = .44, E = (1 - C) / 2;   // middle cell is wider than the edge cells
    const at = [0, E, E + C], size = [E, C, E];
    let soft2 = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (isEye(r, c)) continue;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const x = ox + c + at[j], y = oy + r + at[i], cell = `M${x},${y}h${size[j]}v${size[i]}h${-size[j]}z`;
        if (i === 1 && j === 1) { if (q.isDark(r, c)) d += cell; }
        else if (mask(r * 3 + i, c * 3 + j)) soft2 += cell;
      }
    }
    root.append(svg('path', { d: soft2, fill: letters }));
  } else {
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (q.isDark(r, c) && !isEye(r, c) && !inHole(r, c)) d += DOT[dots](ox + c, oy + r);
    }
  }
  const eye = spell ? 'round' : dots;
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const x = ox + c, y = oy + r;
    d += box(x, y, 7, eye) + box(x + 1, y + 1, 5, eye);   // ring: outer then inner, cut by evenodd
    d += box(x + 2, y + 2, 3, eye);
  }
  root.append(svg('path', { d, fill: ink, 'fill-rule': 'evenodd' }));

  if (hole) {
    const inset = .6;
    root.append(svg('path', { d: box(ox + h0 + inset, oy + h0 + inset, hole - inset * 2, dots === 'square' ? 'square' : 'round'), fill: 'none', stroke: ink, 'stroke-width': .22 }));
  }
  if (hole && initials && withText) {
    const t = svg('text', { x: ox + n / 2, y: oy + n / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: ink, 'font-family': 'Gloock, Georgia, serif', 'font-size': fitSize(initials, hole) });
    t.textContent = initials;
    root.append(t);
  }
  root.dataset.hole = JSON.stringify(hole ? { x: (ox + n / 2) / W, y: (oy + n / 2) / H, size: fitSize(initials, hole) / W } : null);
  return root;
}

/**
 * The names drawn at 3 dots per module, as a lookup of which dots are ink.
 * Uses the page's Gloock, so load the font before calling (document.fonts.load).
 */
function namesMask(lines, n) {
  const S = n * 3, c = Object.assign(document.createElement('canvas'), { width: S, height: S });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = g.strokeStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = S * .012; g.lineJoin = 'round';   // a touch bolder, so the letters survive being made of dots
  // two voices at the same size: the first name upright, the second in italic with a small &
  const [top, bottom] = lines;
  const upright = z => `${z}px Gloock, Georgia, serif`, italic = z => `italic ${z * 1.04}px Newsreader, Georgia, serif`;
  let size = S * .38;
  g.font = upright(size); const w1 = g.measureText(top).width;
  g.font = italic(size); const w2 = g.measureText(bottom).width;
  if (Math.max(w1, w2) > S * .94) size *= S * .94 / Math.max(w1, w2);
  g.font = upright(size); g.fillText(top, S / 2, S * .3); g.strokeText(top, S / 2, S * .3);
  g.font = italic(size); g.fillText(bottom, S / 2, S * .68); g.strokeText(bottom, S / 2, S * .68);
  const px = g.getImageData(0, 0, S, S).data;
  return (y, x) => px[(y * S + x) * 4 + 3] > 110;
}

const fitSize = (s, hole) => hole * Math.min(.5, 1.05 / Math.max(1, s.length));

// small repeatable random numbers, so the decoration doesn't change between renders
function seeded(s) {
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** A print-quality PNG. The initials are drawn by the canvas so the real font is used. */
export async function qrPng(text, opts, px = 1600) {
  const el = qrSvg(text, { ...opts, withText: false });
  const [, , W, H] = el.getAttribute('viewBox').split(' ').map(Number);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: px, height: Math.round(px * H / W) });
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const hole = JSON.parse(el.dataset.hole);
  if (hole && opts.initials) {
    await document.fonts.load(`10px Gloock`);
    g.fillStyle = opts.ink || '#1F2A20';
    g.font = `${hole.size * c.width}px Gloock, Georgia, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(opts.initials, hole.x * c.width, hole.y * c.height);
  }
  return new Promise(r => c.toBlob(r, 'image/png'));
}
