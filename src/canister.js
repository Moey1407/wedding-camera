// Frame 27: the roll winds back into a 35 mm canister with the couple's names on the label.
// A real 3D object (three.js), not a drawing. Built to public/js/canister.js by `npm run build`.
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PMREMGenerator, DoubleSide, BackSide, MeshPhysicalMaterial, LatheGeometry, ExtrudeGeometry, Shape, Vector2, ACESFilmicToneMapping, PCFSoftShadowMap, ShadowMaterial,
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
  const W = 2048, H = 1024;
  const label = document.createElement('canvas'); label.width = W; label.height = H;
  const foil = document.createElement('canvas'); foil.width = W; foil.height = H;   // where the gold foil is: metal and glossy
  const g = label.getContext('2d'), f = foil.getContext('2d');
  const gold = '#E2BE6C';
  g.fillStyle = new Color(deep).multiplyScalar(0.8).getStyle(); g.fillRect(0, 0, W, H);
  f.fillStyle = '#000'; f.fillRect(0, 0, W, H);
  const both = draw => { g.fillStyle = g.strokeStyle = gold; f.fillStyle = f.strokeStyle = '#fff'; draw(g); draw(f); };
  both(c => {
    c.lineWidth = 3;
    for (const y of [90, 108, H - 108, H - 90]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 44px system-ui, sans-serif';
    for (let x = 160; x < W; x += 560) c.fillText(`${monogram} 400  ·  27 EXP`, x, 160);
    // about a third of the way round is all you see face-on, so long names get smaller rather than wrapping out of sight
    const fit = (font, text) => { let px = 150; do { c.font = font(px); px -= 4; } while (px > 40 && c.measureText(text).width > 510); };
    fit(px => `${px}px Gloock, Georgia, serif`, nameA); c.fillText(nameA, W / 2, 380);
    fit(px => `italic ${px}px Newsreader, Georgia, serif`, `& ${nameB}`); c.fillText(`& ${nameB}`, W / 2, 530);
  });
  const tex = new CanvasTexture(label); tex.colorSpace = SRGBColorSpace;
  const foilTex = new CanvasTexture(foil);
  const roughFoil = document.createElement('canvas'); roughFoil.width = W; roughFoil.height = H;
  const rf = roughFoil.getContext('2d'); rf.filter = 'invert(1)'; rf.drawImage(foil, 0, 0);   // foil glossy, print satin
  rf.filter = 'none'; rf.globalAlpha = 0.08;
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

  // a wax seal pressed onto the front, with their monogram
  const sealFace = document.createElement('canvas'); sealFace.width = sealFace.height = 512;
  const sf = sealFace.getContext('2d');
  sf.fillStyle = '#808080'; sf.fillRect(0, 0, 512, 512);
  sf.strokeStyle = '#c8c8c8'; sf.lineWidth = 10; sf.beginPath(); sf.arc(256, 256, 178, 0, Math.PI * 2); sf.stroke();
  sf.fillStyle = '#d8d8d8'; sf.textAlign = 'center'; sf.textBaseline = 'middle'; sf.font = '150px Gloock, Georgia, serif'; sf.fillText(monogram, 256, 268);
  const bump = new CanvasTexture(sealFace);
  const blob = new Shape();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 0.3 * (1 + 0.06 * Math.sin(a * 7) + 0.04 * Math.sin(a * 3 + 1)); const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? blob.lineTo(x, y) : blob.moveTo(x, y); }
  const sealGeo = new ExtrudeGeometry(blob, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 40 });
  // map the face texture straight across the seal
  const uv = sealGeo.attributes.uv, pos = sealGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.72 + 0.5, pos.getY(i) / 0.72 + 0.5);
  const seal = new Mesh(sealGeo, new MeshPhysicalMaterial({ color: new Color(wax).multiplyScalar(0.55), roughness: 0.45, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25, bumpMap: bump, bumpScale: 10 }));   // wax: a soft body under a glossy skin
  seal.position.set(0, -0.62, 1.0); can.add(seal);

  can.rotation.set(0.32, -0.9, 0.04);
  can.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(can);

  // the film roll: wound film with a black spool, and its tail hanging down with the guest's last frames as negatives
  const roll = new Group();
  const ends = document.createElement('canvas'); ends.width = ends.height = 512;
  const e = ends.getContext('2d');
  e.fillStyle = '#2a170a'; e.fillRect(0, 0, 512, 512);
  for (let r = 250; r > 70; r -= 3) { e.strokeStyle = r % 9 ? '#5a3216' : '#7a4a22'; e.lineWidth = 1.5; e.beginPath(); e.arc(256, 256, r, 0, Math.PI * 2); e.stroke(); }   // the wound layers seen from the end
  const endTex = new CanvasTexture(ends); endTex.colorSpace = SRGBColorSpace;
  const filmSide = new MeshStandardMaterial({ color: 0x1c120b, roughness: 0.28, metalness: 0.15 });   // the back of wound film: near-black, glossy
  const filmEnd = new MeshStandardMaterial({ map: endTex, roughness: 0.5 });
  roll.add(new Mesh(new CylinderGeometry(0.84, 0.84, 1.7, 64), [filmSide, filmEnd, filmEnd]));
  const core = new Mesh(new CylinderGeometry(0.26, 0.26, 2.6, 40), dark); core.position.y = 0.2; roll.add(core);   // the spool pokes up through the lid
  // The tail is the scan of real 35mm negative, with this guest's own frames on it, lying along the film as they do in life.
  const strip = document.createElement('canvas');
  strip.width = 307; strip.height = 1400;
  const s = strip.getContext('2d'), stripTex = new CanvasTexture(strip); stripTex.colorSpace = SRGBColorSpace; stripTex.anisotropy = 4;
  const picture = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  const PITCH = 174, EDGE = 41, TALL = 225, LONG = 168;   // the scan's own proportions at this size
  Promise.all([picture('/film/film-top.webp'), picture('/film/film-bottom.webp'), picture('/film/film-frame-1.webp'), ...frames.slice(-8).map(picture)]).then(([top, bottom, bare, ...shots]) => {
    s.setTransform(0, 1, -1, 0, 307, 0);   // draw along the film
    s.fillStyle = '#B87A4A'; s.fillRect(0, EDGE, 1400, TALL);
    for (let x = 0; x < 1400; x += PITCH * 7) { if (top) s.drawImage(top, x, 0, PITCH * 7, EDGE + 1); if (bottom) s.drawImage(bottom, x, EDGE + TALL - 1, PITCH * 7, EDGE); }
    for (let i = 0; i < 8; i++) {
      const im = shots[shots.length - 1 - i] || bare, x = 6 + i * PITCH;
      if (!im) continue;
      const sc = Math.max(LONG / im.width, TALL / im.height);
      s.drawImage(im, (im.width - LONG / sc) / 2, (im.height - TALL / sc) / 2, LONG / sc, TALL / sc, x, EDGE, LONG, TALL);
      if (im === bare) continue;
      // a negative by hand: inverted, then seen through the orange film base (canvas filters don't exist on iPhones)
      s.globalCompositeOperation = 'difference'; s.fillStyle = '#fff'; s.fillRect(x, EDGE, LONG, TALL);
      s.globalCompositeOperation = 'saturation'; s.fillStyle = 'rgba(128,128,128,.55)'; s.fillRect(x, EDGE, LONG, TALL);
      s.globalCompositeOperation = 'multiply'; s.fillStyle = '#D69A68'; s.fillRect(x, EDGE, LONG, TALL);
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
