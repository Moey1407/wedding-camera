// The film look, done properly: each photo goes through a colour table measured from a real film stock
// (Fuji Superia 400, the film in most disposable cameras; HaldCLUT by Pat David, CC BY-SA 4.0), then gets
// fine grain that is strongest in the mid-tones, the way film grain shows. Originals are never changed.
// Runs on the phone's graphics chip (WebGL 2); without it the photo is shown as it is.

const LUT_URL = '/luts/fuji-superia-400.png', SIZE = 64;
let gl = null, prog = null, lutReady = null;
const cache = new Map();
let chain = Promise.resolve();

function setup() {
  const canvas = document.createElement('canvas');
  gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false });
  if (!gl) return false;
  const vs = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; uv.y = 1. - uv.y; gl_Position = vec4(p, 0, 1); }`;
  const fs = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 o;
uniform sampler2D img; uniform sampler3D lut; uniform vec2 res; uniform float seed;
float hash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
float grain(vec2 px) { // soft clumps a little over a pixel wide, like silver grain at this print size
  vec2 c = px / 1.6, i = floor(c), f = fract(c); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) - .5;
}
void main() {
  vec3 c = texture(img, uv).rgb;
  c = texture(lut, c * (63. / 64.) + .5 / 64.).rgb;          // the film's colour
  float l = dot(c, vec3(.299, .587, .114));
  c += grain(uv * res) * .085 * (1. - pow(abs(2. * l - 1.), 2.)); // grain, strongest in the mid-tones
  vec2 d = uv - .5; c *= 1. - dot(d, d) * .32;                  // the gentle fall-off of a plastic lens
  o = vec4(clamp(c, 0., 1.), 1);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  return true;
}

// a HaldCLUT level 8 is a 512×512 picture holding every colour of a 64×64×64 cube
async function loadLut() {
  const im = new Image(); im.src = LUT_URL; await im.decode();
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const px = g.getImageData(0, 0, 512, 512).data, data = new Uint8Array(SIZE ** 3 * 4);
  for (let i = 0; i < SIZE ** 3; i++) for (let k = 0; k < 4; k++) data[i * 4 + k] = k === 3 ? 255 : px[i * 4 + k];
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, SIZE, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(prog, 'lut'), 1);
}

function draw(source, w, hgt, seed) {
  gl.canvas.width = w; gl.canvas.height = hgt; gl.viewport(0, 0, w, hgt);
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(prog, 'img'), 0);
  gl.uniform2f(gl.getUniformLocation(prog, 'res'), w, hgt);
  gl.uniform1f(gl.getUniformLocation(prog, 'seed'), seed);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.deleteTexture(tex);
}

async function render(src, maxEdge) {
  if (!gl && !setup()) return null;
  const im = new Image(); im.src = src;
  await Promise.all([lutReady ||= loadLut(), im.decode()]);   // downloads run side by side; only the drawing waits its turn
  return inTurn(() => {
    const scale = Math.min(1, maxEdge / Math.max(im.naturalWidth, im.naturalHeight));
    draw(im, Math.round(im.naturalWidth * scale), Math.round(im.naturalHeight * scale), (src.length * 7.31) % 10);
    return new Promise(r => gl.canvas.toBlob(r, 'image/jpeg', 0.9));
  });
}
const inTurn = fn => { const run = chain.then(fn); chain = run.then(() => {}, () => {}); return run; };

/** The photo with the film look, as a blob, at up to maxEdge pixels. Null if this phone can't. */
export const filmBlob = (src, maxEdge = 2048) => render(src, maxEdge).catch(() => null);

/** The one size every grid uses, so a photo is only developed once however many screens show it. */
export const SMALL = 720;

/** The address to show for a photo: filmed when the look is on. One processed copy per photo and size. */
export function filmUrl(src, on, maxEdge = SMALL) {
  if (!on) return Promise.resolve(src);
  const key = `${src}@${maxEdge}`;
  if (!cache.has(key)) cache.set(key, filmBlob(src, maxEdge).then(b => b ? URL.createObjectURL(b) : src));
  return cache.get(key);
}

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const near = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); jobs.get(e.target)?.(); jobs.delete(e.target); } }), { rootMargin: '500px' });
const jobs = new WeakMap();
/** Run something once, when an element is about to be seen. */
export function whenNear(el, fn) { jobs.set(el, fn); near.observe(el); }

/**
 * Show a photo in an <img>: an empty frame first (never a broken-picture icon), then it fades in.
 * getSrc may be an address or a function returning one. Resolves when the picture is up.
 */
export function showFilm(img, getSrc, on, { edge = SMALL, lazy = true } = {}) {
  img.src = BLANK;
  img.classList.add('loading');
  return new Promise(done => {
    const go = async () => {
      try {
        img.src = await filmUrl(typeof getSrc === 'function' ? await getSrc() : getSrc, on, edge);
        await img.decode();
      } catch { /* deleted, or no signal: the empty frame stays */ }
      img.classList.remove('loading');
      done(img);
    };
    lazy ? whenNear(img, go) : go();
  });
}

/** A live photo with the film look: the clip is drawn frame by frame through the same film, into a canvas. */
export function filmVideo(video, on) {
  if (!on || (!gl && !setup())) return video;
  const out = document.createElement('canvas'), g2 = out.getContext('2d');
  out.className = video.className;
  let frame = 0;
  (lutReady ||= loadLut()).then(() => {
    const tick = () => {
      if (!out.isConnected && frame > 5) return;
      frame++;
      // clips rest while they're off the screen, or while something big is being made
      const at = out.getBoundingClientRect();
      if (video.readyState >= 2 && !document.body.classList.contains('busy') && (at.bottom > 0 && at.top < innerHeight || frame < 5)) {
        const w = Math.min(720, video.videoWidth), hgt = Math.round(video.videoHeight * w / video.videoWidth);
        draw(video, w, hgt, frame % 10);
        if (out.width !== w) { out.width = w; out.height = hgt; }
        g2.drawImage(gl.canvas, 0, 0);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  video.hidden = true;
  return [video, out];
}
