// How a newspaper really prints a picture: ink dots on a slanted grid, bigger where the photo is darker.
// Each photo arrives as that, then the dots open up and the colour photo comes through as you reach it.
const TURN = Math.PI / 4;

export async function halftone(frame, img, { paper = '#F3EFE6', ink = '#1b1a17' } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !img.naturalWidth) return;
  for (let i = 0; i < 40 && !img.clientWidth; i++) await new Promise(requestAnimationFrame);   // the page may still be going up
  const w = Math.round(img.clientWidth), hgt = Math.round(img.clientHeight), dpr = Math.min(devicePixelRatio || 1, 2);
  if (!w || !hgt) return;
  const CELL = w < 160 ? 3 : 4.5;   // a finer screen for small pictures, as printers do
  const small = document.createElement('canvas'), cols = small.width = Math.ceil(w / CELL), rows = small.height = Math.ceil(hgt / CELL);
  const s = small.getContext('2d', { willReadFrequently: true }), sc = Math.max(cols / img.naturalWidth, rows / img.naturalHeight);
  s.drawImage(img, (cols - img.naturalWidth * sc) / 2, (rows - img.naturalHeight * sc) / 2, img.naturalWidth * sc, img.naturalHeight * sc);   // cropped as the page crops it
  const px = s.getImageData(0, 0, cols, rows).data;

  const c = document.createElement('canvas'); c.className = 'halftone'; c.width = w * dpr; c.height = hgt * dpr; c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const dots = [], cos = Math.cos(TURN) * CELL, sin = Math.sin(TURN) * CELL, reach = Math.ceil((w + hgt) / CELL);
  for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) {
    const x = w / 2 + i * cos - j * sin, y = hgt / 2 + i * sin + j * cos;
    if (x < -CELL || y < -CELL || x > w + CELL || y > hgt + CELL) continue;
    const k = 4 * (Math.min(rows - 1, Math.max(0, y / CELL | 0)) * cols + Math.min(cols - 1, Math.max(0, x / CELL | 0)));
    const dark = 1 - (px[k] * .3 + px[k + 1] * .59 + px[k + 2] * .11) / 255;
    dots.push([x, y, Math.pow(dark, .85) * CELL * .72, (x + y) / (w + hgt)]);
  }
  const disc = (x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); };
  g.fillStyle = paper; g.fillRect(0, 0, w, hgt);
  g.fillStyle = ink; g.beginPath(); for (const [x, y, r] of dots) if (r > .3) disc(x, y, r); g.fill();
  frame.append(c);

  const seen = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; seen.disconnect(); setTimeout(open, 650); }, { rootMargin: '0px 0px -22% 0px', threshold: .25 });
  seen.observe(frame);
  function open() {
    const start = performance.now();
    g.globalCompositeOperation = 'destination-out';
    requestAnimationFrame(function step(now) {
      const t = (now - start) / 1500;
      if (t >= 1 || !c.isConnected) return c.remove();
      g.beginPath();
      for (const [x, y, , d] of dots) { const p = Math.min(1, Math.max(0, (t - d * .45) / .5)); if (p > 0) disc(x, y, p * p * CELL * .8); }
      g.fill();
      requestAnimationFrame(step);
    });
  }
}
