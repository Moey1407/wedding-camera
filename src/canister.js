// Frame 27: the roll winds back into a 35 mm canister with the couple's names on the label.
// A real 3D object (three.js), not a drawing. Built to public/js/canister.js by `npm run build`.
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PMREMGenerator, DoubleSide, MeshPhysicalMaterial, LatheGeometry, ExtrudeGeometry, Shape, Vector2, ACESFilmicToneMapping, PCFSoftShadowMap, ShadowMaterial,
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CylinderGeometry, BoxGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, HemisphereLight, DirectionalLight, SRGBColorSpace, Color
} from 'three';

/**
 * Plays the wind-in and resolves when the canister has settled.
 * frames: object URLs or photo URLs of the roll (the last few are shown on the leader as it winds in).
 */
export function playCanister(host, { nameA, nameB, monogram, frames = [], deep = '#2B3A2D', wax = '#5E7558' }) {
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
    c.font = '150px Gloock, Georgia, serif'; c.fillText(nameA, W / 2, 420);
    c.font = 'italic 140px Newsreader, Georgia, serif'; c.fillText(`& ${nameB}`, W / 2, 610);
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
  const rolled = side => {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; pts.push(new Vector2(1.0 + Math.sin(a) * 0.06, side * (1.0 + (1 - Math.cos(a)) * 0.07))); }
    for (let i = 0; i <= 8; i++) pts.push(new Vector2(1.0 + 0.01 * Math.sin(i), side * (1.14 + i * 0.012)));
    return new Mesh(new LatheGeometry(side > 0 ? pts : pts.reverse(), 96), metal);
  };
  can.add(rolled(1), rolled(-1));
  // the lid: concentric grooves pressed into the metal
  const lid = [];
  for (let i = 0; i <= 240; i++) { const r = 0.99 * (1 - i / 240); lid.push(new Vector2(r, 1.19 + (i > 20 ? 0.005 * Math.sin(i / 240 * Math.PI * 2 * 14) : 0))); }   // smooth pressed rings
  can.add(new Mesh(new LatheGeometry(lid.reverse(), 128), metal.clone()));
  can.children.at(-1).material.side = DoubleSide;
  const base = new Mesh(new CylinderGeometry(1.06, 1.06, 0.02, 96), metal); base.position.y = -1.24; can.add(base);
  const spool = new Mesh(new CylinderGeometry(0.26, 0.26, 0.24, 48), dark); spool.position.y = 1.3; can.add(spool);
  // the felt-lined slot the film goes into
  const slot = new Mesh(new BoxGeometry(0.06, 1.6, 0.3), dark); slot.position.set(1.0, 0, 0.12); can.add(slot);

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

  can.rotation.set(0.12, -0.6, 0.06);
  can.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(can);

  // the film leader, with the last frames of the roll on it, sliding into the slot
  const strip = document.createElement('canvas');
  strip.width = 1600; strip.height = 280;
  const s = strip.getContext('2d');
  s.fillStyle = '#6b3a17'; s.fillRect(0, 0, 1600, 280);   // the orange-brown base of colour negative film
  s.fillStyle = 'rgba(20,10,4,.85)';
  for (let x = 8; x < 1600; x += 34) { s.fillRect(x, 12, 18, 24); s.fillRect(x, 244, 18, 24); }
  const stripTex = new CanvasTexture(strip); stripTex.colorSpace = SRGBColorSpace;
  const pics = frames.slice(-5);
  Promise.all(pics.map(src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }))).then(ims => {
    ims.forEach((im, i) => {
      if (!im) return;
      const x = 40 + i * 310, fw = 280, fh = 190, sc = Math.max(fw / im.width, fh / im.height);
      s.save(); s.filter = 'invert(1) sepia(.9) saturate(1.7) hue-rotate(-12deg) brightness(.92)';
      s.drawImage(im, (im.width - fw / sc) / 2, (im.height - fh / sc) / 2, fw / sc, fh / sc, x, 45, fw, fh);
      s.restore();
    });
    stripTex.needsUpdate = true;
  });
  // the leader is a real strip: it lies across the front, wraps round the tin and slides into the slot
  const R = 1.1, LEN = 4.6, HALF = 0.45, N = 120, PHI1 = 0.14, ARC = R * (Math.PI / 2 - PHI1);
  const along = sPath => sPath < LEN ? [-(LEN - sPath), R] : (phi => [R * Math.cos(phi), R * Math.sin(phi)])(Math.PI / 2 - (sPath - LEN) / R);
  const stripGeo = new PlaneGeometry(1, 1, N, 1);
  const leader = new Mesh(stripGeo, new MeshStandardMaterial({ map: stripTex, transparent: true, opacity: 0.985, roughness: 0.3, metalness: 0, side: DoubleSide }));
  leader.castShadow = true;
  can.add(leader);
  function placeStrip(w) {
    const left = 1 - w, end = LEN + ARC, pos = stripGeo.attributes.position, uv = stripGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const k = i % (N + 1), top = i <= N;
      const [x, z] = along(end - left * LEN + left * LEN * k / N);
      pos.setXYZ(i, x, top ? HALF : -HALF, z);
      uv.setX(i, left * k / N);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    stripGeo.computeVertexNormals();
    leader.visible = left > 0.004;
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = reduce ? 1 : 3600;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const start = performance.now();
  let raf = 0;
  return new Promise(done => {
    function frame(now) {
      const t = Math.min(1, (now - start) / T);
      // the canister drifts in and turns to show its label; the leader slides into the slot and shrinks away
      const a = ease(Math.min(1, t * 1.4));
      can.position.set(1.2 - a * 1.2, -0.05 + (1 - a) * 0.3, 0);
      ground.position.y = can.position.y - 1.25;
      can.rotation.y = -1.9 + ease(t) * 1.95;   // turns from the slot side round to the names
      const u = Math.min(1, Math.max(0, (t - 0.08) / 0.72)), wind = u * u * (3 - 2 * u);   // slow start, slow finish, like a hand winding
      placeStrip(wind);
      renderer.render(scene, camera);
      if (t < 1) raf = requestAnimationFrame(frame);
      else done({ stop: () => { cancelAnimationFrame(raf); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove(); }, idle });
    }
    // after it settles it keeps turning slowly until the page moves on
    function idle() {
      const s0 = performance.now(), y0 = can.rotation.y;
      const loop = now => { can.rotation.y = y0 + Math.sin((now - s0) / 1600) * 0.22; renderer.render(scene, camera); raf = requestAnimationFrame(loop); };   // a gentle sway, names always in view
      if (!reduce) raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(frame);
  });
}

