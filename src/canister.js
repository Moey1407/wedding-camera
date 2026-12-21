// Frame 27: the roll winds back into a 35 mm canister with the couple's names on the label.
// A real 3D object (three.js), not a drawing. Built to public/js/canister.js by `npm run build`.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CylinderGeometry, BoxGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, HemisphereLight, DirectionalLight, SRGBColorSpace
} from 'three';

/**
 * Plays the wind-in and resolves when the canister has settled.
 * frames: object URLs or photo URLs of the roll (the last few are shown on the leader as it winds in).
 */
export function playCanister(host, { nameA, nameB, monogram, frames = [], accent = '#A3B59A', ink = '#1F2A20' }) {
  const w = host.clientWidth, h = host.clientHeight;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = SRGBColorSpace;
  host.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, w / h, 0.1, 100);
  camera.position.set(0, 0.5, 7.2);
  camera.lookAt(0, 0, 0);
  scene.add(new HemisphereLight(0xffffff, 0x2b3a2d, 1.6));
  const key = new DirectionalLight(0xffffff, 2.4); key.position.set(3, 4, 5); scene.add(key);
  const rim = new DirectionalLight(0xffffff, 1.2); rim.position.set(-4, 2, -3); scene.add(rim);

  // the label: printed like a real film canister, with their names
  const label = document.createElement('canvas');
  label.width = 1024; label.height = 512;
  const g = label.getContext('2d');
  g.fillStyle = accent; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = ink; g.fillRect(0, 0, 1024, 70); g.fillRect(0, 442, 1024, 70);
  g.fillStyle = '#fff'; g.font = '600 34px system-ui, sans-serif'; g.textBaseline = 'middle';
  for (let x = 20; x < 1024; x += 340) g.fillText(`${monogram} 400  ·  27 EXP`, x, 36);
  g.fillStyle = ink; g.textAlign = 'center';
  g.font = '78px Gloock, Georgia, serif'; g.fillText(nameA, 512, 205);
  g.font = 'italic 76px Newsreader, Georgia, serif'; g.fillText(`& ${nameB}`, 512, 315);
  const tex = new CanvasTexture(label); tex.colorSpace = SRGBColorSpace;

  const metal = new MeshStandardMaterial({ color: 0x9a9d98, metalness: 0.85, roughness: 0.32 });
  const dark = new MeshStandardMaterial({ color: 0x141414, metalness: 0.4, roughness: 0.5 });
  const can = new Group();
  const body = new Mesh(new CylinderGeometry(1, 1, 2.2, 64, 1, true), new MeshStandardMaterial({ map: tex, metalness: 0.25, roughness: 0.45 }));
  body.rotation.y = Math.PI;   // the label's middle (the names) faces the camera
  can.add(body);
  for (const y of [1.16, -1.16]) { const cap = new Mesh(new CylinderGeometry(1.04, 1.04, 0.14, 64), metal); cap.position.y = y; can.add(cap); }
  const spool = new Mesh(new CylinderGeometry(0.28, 0.28, 0.3, 32), dark); spool.position.y = 1.36; can.add(spool);
  // the felt-lined slot the film goes into
  const slot = new Mesh(new BoxGeometry(0.07, 1.7, 0.34), dark); slot.position.set(1.0, 0, 0.12); can.add(slot);
  can.rotation.set(0.12, -0.6, 0.06);
  scene.add(can);

  // the film leader, with the last frames of the roll on it, sliding into the slot
  const strip = document.createElement('canvas');
  strip.width = 1600; strip.height = 280;
  const s = strip.getContext('2d');
  s.fillStyle = '#1a1612'; s.fillRect(0, 0, 1600, 280);
  s.fillStyle = '#3a342c';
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
  const plane = new PlaneGeometry(7, 1.22); plane.translate(-3.5, 0, 0);   // anchored at its right end, the end that goes in first
  const leader = new Mesh(plane, new MeshBasicMaterial({ map: stripTex, transparent: true }));
  scene.add(leader);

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
      can.rotation.y = -1.9 + ease(t) * 2.1;   // turns from the slot side round to the names
      const wind = ease(Math.min(1, Math.max(0, (t - 0.05) / 0.7)));
      const left = Math.max(0.0001, 1 - wind);
      leader.position.set(can.position.x + 0.92, can.position.y, 1.12);   // just in front of the canister's edge, where the slot is
      leader.scale.set(left, 1, 1);
      stripTex.repeat.set(left, 1);   // the frames slide in rather than squash
      leader.visible = wind < 0.995;
      renderer.render(scene, camera);
      if (t < 1) raf = requestAnimationFrame(frame);
      else done({ stop: () => { cancelAnimationFrame(raf); renderer.dispose(); renderer.domElement.remove(); }, idle });
    }
    // after it settles it keeps turning slowly until the page moves on
    function idle() {
      const s0 = performance.now(), y0 = can.rotation.y;
      const loop = now => { can.rotation.y = y0 + (now - s0) / 4000; renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
      if (!reduce) raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(frame);
  });
}

