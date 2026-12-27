// Frame 27: the roll winds back into a 35 mm canister with the couple's names on the label.
// A real 3D object (three.js), not a drawing. Built to public/js/canister.js by `npm run build`.
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PMREMGenerator, DoubleSide, BackSide, MeshPhysicalMaterial, LatheGeometry, BufferGeometry, Float32BufferAttribute, Vector2, ACESFilmicToneMapping, PCFSoftShadowMap, ShadowMaterial,
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CylinderGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, HemisphereLight, DirectionalLight, SRGBColorSpace, Color
} from 'three';

/**
 * Draws the tin and resolves when it has settled.
 * mode 'close' (frame 27): the roll is lowered in and the lid pressed on. 'rest': already closed, for the waiting screen.
 * 'open' (the morning): the same film played backwards, so the lid comes off and the roll rises out.
 * frames: photo URLs of the roll (the last few are shown on the film's tail).
 */
export function playCanister(host, { nameA, nameB, monogram, frames = [], deep = '#2B3A2D', wax = '#5E7558', mode = 'close' }) {
  const w = host.clientWidth, h = host.clientHeight;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;   // film-like highlights, so the metal and gold don't clip
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  host.append(renderer.domElement);

  const scene = new Scene();
  // soft studio reflections, so the metal reads as metal
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new PerspectiveCamera(32, w / h, 0.1, 100);
  camera.position.set(0, 1.5, 7.2);
  camera.lookAt(0, -0.15, 0);   // a little from above, so it stands on something
  // one warm key light from the upper left, a cool rim from behind, little fill: strong, real contrast
  scene.environmentIntensity = 0.55;
  scene.add(new HemisphereLight(0xfff4e6, 0x0b0f0b, 0.25));
  const key = new DirectionalLight(0xfff1dc, 3.2); key.position.set(-3.5, 5, 4.5);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
  scene.add(key);
  const rim = new DirectionalLight(0xdfe8ff, 2.2); rim.position.set(4, 2.5, -4); scene.add(rim);
  // the surface it stands on: only its shadow shows, so it sits on the page rather than floating
  const ground = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // the printed tin: the couple's deep colour with gold foil, like a fine perfume tin
  const W = 3072, H = 978;   // the wall unrolled, in its true proportions, so letters aren't stretched
  const label = document.createElement('canvas'); label.width = W; label.height = H;
  const foil = document.createElement('canvas'); foil.width = W; foil.height = H;   // where the gold foil is: metal and glossy
  const g = label.getContext('2d'), f = foil.getContext('2d');
  const gold = '#F0CC78';
  g.fillStyle = new Color(deep).multiplyScalar(0.8).getStyle(); g.fillRect(0, 0, W, H);
  f.fillStyle = '#000'; f.fillRect(0, 0, W, H);
  const both = draw => { g.fillStyle = g.strokeStyle = gold; f.fillStyle = f.strokeStyle = '#b4b4b4'; draw(g); draw(f); };   // not quite pure metal, so the gold stays gold where it faces a dark part of the room
  both(c => {
    c.lineWidth = 4;
    for (const y of [84, 102, H - 102, H - 84]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 50px system-ui, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '4px';
    for (let x = W / 2 - W / 8; x < W * 1.2; x += W / 4) c.fillText(`${monogram} 400  ·  27 EXP`, x % W, 152);
    // both names the same size, as large as fits on the part of the tin you see face-on
    const hers = px => `${px}px Gloock, Georgia, serif`, his = px => `italic ${px}px Newsreader, Georgia, serif`;
    if ('letterSpacing' in c) c.letterSpacing = '3px';
    let px = 190; for (; px > 60; px -= 4) { c.font = hers(px); const a = c.measureText(nameA).width; c.font = his(px); if (Math.max(a, c.measureText(nameB).width) <= 700) break; }
    c.font = hers(px); c.fillText(nameA, W / 2, 296);
    c.font = his(px * 0.5); c.fillText('&', W / 2, 296 + px * 0.72);
    c.font = his(px); c.fillText(nameB, W / 2, 296 + px * 1.36);
  });
  const tex = new CanvasTexture(label); tex.colorSpace = SRGBColorSpace;
  const foilTex = new CanvasTexture(foil);
  const roughFoil = document.createElement('canvas'); roughFoil.width = W; roughFoil.height = H;
  const rf = roughFoil.getContext('2d'); rf.fillStyle = '#fff'; rf.fillRect(0, 0, W, H); rf.globalCompositeOperation = 'difference'; rf.drawImage(foil, 0, 0); rf.globalCompositeOperation = 'source-over';   // foil glossy, print satin
  rf.globalAlpha = 0.08;
  for (let i = 0; i < 9000; i++) { rf.fillStyle = Math.random() > 0.5 ? '#000' : '#fff'; rf.fillRect(Math.random() * W, Math.random() * H, 2, 2); }   // the slight unevenness of printed tin
  const roughTex = new CanvasTexture(roughFoil);

  const metal = new MeshStandardMaterial({ color: 0xd6d0c4, metalness: 1, roughness: 0.2 });
  const dark = new MeshStandardMaterial({ color: 0x0e0e0e, metalness: 0.3, roughness: 0.6 });
  const can = new Group();
  // the tin's body, turned on a lathe: printed wall with a rolled rim and a bead at each end
  const wall = new Mesh(new CylinderGeometry(1, 1, 2.0, 96, 1, true),
    new MeshStandardMaterial({ map: tex, metalnessMap: foilTex, metalness: 1, roughnessMap: roughTex, roughness: 0.62, bumpMap: foilTex, bumpScale: 1.2 }));   // the foil is pressed in, so it catches light at an angle
  wall.rotation.y = Math.PI;   // the names face the camera
  can.add(wall);
  // the bare metal inside, seen when the lid is off
  can.add(new Mesh(new CylinderGeometry(0.995, 0.995, 2.0, 96, 1, true), new MeshStandardMaterial({ color: 0xb8b2a6, metalness: 1, roughness: 0.35, side: BackSide })));
  const floor = new Mesh(new CylinderGeometry(0.995, 0.995, 0.02, 96), metal); floor.position.y = -0.99; can.add(floor);
  const rolled = side => {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; pts.push(new Vector2(1.0 + Math.sin(a) * 0.06, side * (1.0 + (1 - Math.cos(a)) * 0.07))); }
    for (let i = 0; i <= 8; i++) pts.push(new Vector2(1.0 + 0.01 * Math.sin(i), side * (1.14 + i * 0.012)));
    return new Mesh(new LatheGeometry(side > 0 ? pts : pts.reverse(), 96), metal);
  };
  can.add(rolled(1), rolled(-1));
  // the lid: concentric grooves pressed into the metal
  const lid = [];
  for (let i = 0; i <= 240; i++) { const r = 0.99 - 0.69 * (i / 240); lid.push(new Vector2(r, 1.19 + (i > 20 ? 0.005 * Math.sin(i / 240 * Math.PI * 2 * 14) : 0))); }   // smooth pressed rings
  const lidG = new Group();
  const lidMesh = new Mesh(new LatheGeometry(lid.reverse(), 128), metal.clone()); lidMesh.material.side = DoubleSide;
  // the lid's own rolled edge, which snaps over the tin's rim
  const lidEdge = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; lidEdge.push(new Vector2(1.02 + Math.sin(a) * 0.05, 1.22 - (1 - Math.cos(a)) * 0.06)); }
  lidG.add(lidMesh, new Mesh(new LatheGeometry(lidEdge, 96), metal));
  can.add(lidG);
  const base = new Mesh(new CylinderGeometry(1.06, 1.06, 0.02, 96), metal); base.position.y = -1.24; can.add(base);

  // A wax seal, modelled in relief: a fat uneven lip where the wax was pushed out, a flat pressed face, a raised ring and monogram.
  const S = 512, face = document.createElement('canvas'); face.width = face.height = S;
  const sf = face.getContext('2d', { willReadFrequently: true });
  sf.fillStyle = '#000'; sf.fillRect(0, 0, S, S); sf.strokeStyle = sf.fillStyle = '#fff';
  sf.lineWidth = 9; sf.beginPath(); sf.arc(S / 2, S / 2, 168, 0, Math.PI * 2); sf.stroke();
  // the letters are set apart with a small ampersand between, so each one reads
  sf.textBaseline = 'alphabetic'; sf.lineJoin = 'round'; sf.lineWidth = 3;
  const bits = [...monogram].map(ch => { sf.font = `${ch === '&' ? 74 : 132}px Gloock, Georgia, serif`; return { ch, font: sf.font, w: sf.measureText(ch).width }; });
  const gap = 9, full = bits.reduce((n, t) => n + t.w + gap, -gap), fitW = Math.min(1, 282 / full);
  sf.save(); sf.translate(S / 2, S / 2 + 46 * fitW); sf.scale(fitW, fitW);
  let penX = -full / 2; for (const t of bits) { sf.font = t.font; sf.fillText(t.ch, penX, 0); sf.strokeText(t.ch, penX, 0); penX += t.w + gap; }   // a hair bolder: wax can't hold thin strokes
  sf.restore();
  const raw = sf.getImageData(0, 0, S, S).data, relief = new Float32Array(S * S);
  for (let y = 2; y < S - 2; y++) for (let x = 2; x < S - 2; x++) { let n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) n += raw[((y + j) * S + x + i) * 4]; relief[y * S + x] = n / 25 / 255; }   // soft shoulders
  const at = (x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * S + i; return (relief[k] * (1 - u) + relief[k + 1] * u) * (1 - v) + (relief[k + S] * (1 - u) + relief[k + S + 1] * u) * v; };
  const R = 0.37, RINGS = 200, SPOKES = 420, spots = [], shades = [], faces = [], step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const base3 = new Color(wax), hi = base3.clone().lerp(new Color('#ffffff'), 0.2), lo = base3.clone().multiplyScalar(0.42), mix = new Color();
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SPOKES; j++) {
    const a = j / SPOKES * Math.PI * 2, t = i / RINGS;
    const edge = R * (1 + 0.045 * Math.sin(a * 5 + 0.6) + 0.03 * Math.sin(a * 3 + 2) + 0.018 * Math.sin(a * 11 + 1));
    const r = t * (0.27 + (edge - 0.27) * t ** 3), x = Math.cos(a) * r, y = Math.sin(a) * r;   // the pressed face stays round, only the lip wanders
    const up = r < 0.262 ? at(S / 2 + x / 0.27 * 178, S / 2 - y / 0.27 * 178) : 0;
    const lip = step(0.262, 0.292, r) * Math.sqrt(Math.max(0, 1 - step(0.80, 1, t) ** 2));
    const z = 0.03 * (1 - step(0.93, 1, t)) + 0.052 * lip + 0.021 * up;
    spots.push(x, y, z + Math.sqrt(Math.max(0, 1 - x * x)) - 1);   // it hugs the curve of the tin
    mix.copy(lo).lerp(hi, r < 0.262 ? 0.2 + 0.8 * up : 0.12 + 0.72 * lip);
    shades.push(mix.r, mix.g, mix.b);
    if (i && j) { const q = i * (SPOKES + 1) + j; faces.push(q, q - 1, q - SPOKES - 2, q, q - SPOKES - 2, q - SPOKES - 1); }
  }
  const sealGeo = new BufferGeometry(); sealGeo.setIndex(faces);
  sealGeo.setAttribute('position', new Float32BufferAttribute(spots, 3)); sealGeo.setAttribute('color', new Float32BufferAttribute(shades, 3)); sealGeo.computeVertexNormals();
  const seal = new Mesh(sealGeo, new MeshPhysicalMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28 }));   // a soft body under a glossy skin
  seal.position.set(0, -0.6, 1.0); seal.receiveShadow = true; can.add(seal);

  can.rotation.set(0.32, -0.9, 0.04);
  can.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(can);

  // the film roll: wound film with a black spool, and its tail hanging down with the guest's last frames as negatives
  const roll = new Group();
  const ends = document.createElement('canvas'); ends.width = ends.height = 512;
  const e = ends.getContext('2d');
  e.fillStyle = '#1d211f'; e.fillRect(0, 0, 512, 512);
  for (let r = 250; r > 70; r -= 3) { e.strokeStyle = r % 9 ? '#4a524d' : '#78827b'; e.lineWidth = 1.5; e.beginPath(); e.arc(256, 256, r, 0, Math.PI * 2); e.stroke(); }   // the wound layers seen from the end
  const endTex = new CanvasTexture(ends); endTex.colorSpace = SRGBColorSpace;
  const filmSide = new MeshStandardMaterial({ color: 0x191d1b, roughness: 0.28, metalness: 0.15 });   // the back of wound film: near-black, glossy
  const filmEnd = new MeshStandardMaterial({ map: endTex, roughness: 0.5 });
  roll.add(new Mesh(new CylinderGeometry(0.84, 0.84, 1.7, 64), [filmSide, filmEnd, filmEnd]));
  const core = new Mesh(new CylinderGeometry(0.26, 0.26, 2.6, 40), dark); core.position.y = 0.2; roll.add(core);   // the spool pokes up through the lid
  // The tail is the scan of real 35mm negative, with this guest's own frames on it, lying along the film as they do in life.
  const strip = document.createElement('canvas');
  strip.width = 307; strip.height = 1400;
  const s = strip.getContext('2d'), stripTex = new CanvasTexture(strip); stripTex.colorSpace = SRGBColorSpace; stripTex.anisotropy = 4;
  const picture = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  const PITCH = 174, EDGE = 41, TALL = 225, LONG = 168;   // the scan's own proportions at this size
  Promise.all([picture('/film/film-top.webp'), picture('/film/film-bottom.webp'), ...frames.slice(-8).map(picture)]).then(([top, bottom, ...shots]) => {
    s.setTransform(0, 1, -1, 0, 307, 0);   // draw along the film
    s.fillStyle = '#C9D0C6'; s.fillRect(0, EDGE, 1400, TALL);
    for (let x = 0; x < 1400; x += PITCH * 7) { if (top) s.drawImage(top, x, 0, PITCH * 7, EDGE + 1); if (bottom) s.drawImage(bottom, x, EDGE + TALL - 1, PITCH * 7, EDGE); }
    for (let i = 0; i < 8; i++) {
      const im = shots[shots.length - 1 - i], x = 6 + i * PITCH;
      if (!im) continue;
      const sc = Math.max(LONG / im.width, TALL / im.height);
      s.drawImage(im, (im.width - LONG / sc) / 2, (im.height - TALL / sc) / 2, LONG / sc, TALL / sc, x, EDGE, LONG, TALL);
      // a negative by hand: inverted, then seen through the clear film base (canvas filters don't exist on iPhones)
      s.globalCompositeOperation = 'difference'; s.fillStyle = '#fff'; s.fillRect(x, EDGE, LONG, TALL);
      s.globalCompositeOperation = 'saturation'; s.fillStyle = '#808080'; s.fillRect(x, EDGE, LONG, TALL);
      s.globalCompositeOperation = 'multiply'; s.fillStyle = '#DDE4DA'; s.fillRect(x, EDGE, LONG, TALL);
      s.globalCompositeOperation = 'source-over';
    }
    stripTex.needsUpdate = true;
  });
  const tailGeo = new PlaneGeometry(0.62, 2.9); tailGeo.translate(0, -1.45, 0);   // hangs from its top edge
  const tail = new Mesh(tailGeo, new MeshStandardMaterial({ map: stripTex, roughness: 0.3, side: DoubleSide, alphaTest: 0.5 }));
  tail.position.set(0.15, 0.55, 0.86);
  roll.add(tail);
  roll.traverse(o => { if (o.isMesh) o.castShadow = true; });
  can.add(roll);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = reduce || mode === 'rest' ? 1 : mode === 'open' ? 3000 : 5200;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const smooth = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  let raf = 0, turn = 0;   // turn: how far a finger has spun the tin

  // where everything is at time t (0 to 1):
  // 1. the tin stands open, the roll hovers above with its tail of negatives hanging down
  // 2. the tail winds up into the roll, and the roll is lowered into the tin
  // 3. the lid comes down and presses on, with a little bounce
  // 4. the tin turns to show their names
  function pose(t) {
    can.position.set(0.6 - ease(Math.min(1, t * 2.2)) * 0.6, -0.15, 0);
    ground.position.y = can.position.y - 1.25;
    const wound = smooth(t, 0.12, 0.42);
    tail.scale.y = Math.max(0.001, 1 - wound);
    tail.visible = wound < 0.995;
    const down = smooth(t, 0.3, 0.58);
    roll.position.y = 2.5 * (1 - down);
    roll.rotation.y = (1 - down) * 1.4;
    const lidIn = smooth(t, 0.58, 0.76), bounce = t > 0.76 ? Math.sin(smooth(t, 0.76, 0.84) * Math.PI) * 0.05 : 0;
    lidG.position.y = 2.2 * (1 - lidIn) + bounce;
    lidG.position.x = 2.1 * (1 - lidIn);   // waits off to the side until the roll is in
    lidG.rotation.z = (1 - lidIn) * 0.22;
    can.rotation.x = 0.32 - smooth(t, 0.7, 1) * 0.2;   // tipped toward you so you can see in, then upright
    can.rotation.y = -0.9 + smooth(t, 0.74, 1) * 0.9 + turn;
    // the camera starts wide enough to see the roll above the tin, then settles close on the names
    const settle = smooth(t, 0.5, 1);
    camera.position.set(0, 2.9 - settle * 1.4, 11.8 - settle * 4.4);
    camera.lookAt(0, 1.15 - settle * 1.3, 0);
  }
  // the picture follows its box (the ending makes room for the note)
  const fit = new ResizeObserver(() => { const nw = host.clientWidth, nh = host.clientHeight; if (!nw || !nh) return; renderer.setSize(nw, nh); camera.aspect = nw / nh; camera.updateProjectionMatrix(); });
  fit.observe(host);
  const stop = () => { fit.disconnect(); cancelAnimationFrame(raf); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };

  // standing still it sways a little; drag it and it spins, slows down, and comes back round to the names
  function idle() {
    let speed = 0, held = null, s0 = performance.now(), last = s0;
    const el = renderer.domElement;
    el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
    el.addEventListener('pointerdown', e => { held = { x: e.clientX, t: e.timeStamp }; el.setPointerCapture(e.pointerId); speed = 0; });
    el.addEventListener('pointermove', e => { if (!held) return; const dx = e.clientX - held.x, dt = Math.max(8, e.timeStamp - held.t); turn += dx * 0.011; speed = dx * 0.011 / dt * 16; held = { x: e.clientX, t: e.timeStamp }; });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { held = null; });
    const loop = now => {
      if (!el.isConnected) return stop();
      const dt = Math.min(3, (now - last) / 16); last = now;
      if (!held) {
        turn += speed * dt; speed *= Math.pow(0.965, dt);
        if (Math.abs(speed) < 0.02) turn += (Math.round(turn / (Math.PI * 2)) * Math.PI * 2 - turn) * 0.035 * dt;   // the shortest way back to the names
      }
      pose(1);
      if (!reduce) can.rotation.y += Math.sin((now - s0) / 1600) * 0.16;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  return new Promise(done => {
    let start = null;
    function frame(now) {
      start ??= now;   // counted from the first frame drawn, so a slow phone still sees the beginning
      const t = Math.min(1, (now - start) / T);
      pose(mode === 'open' ? 1 - t * 0.86 : t);
      renderer.render(scene, camera);
      if (t < 1) raf = requestAnimationFrame(frame);
      else done({ stop, idle });
    }
    raf = requestAnimationFrame(frame);
  });
}
