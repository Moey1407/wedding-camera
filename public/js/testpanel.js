// Test site only: a small panel so every screen can be tried without shooting 27 frames.
// Shown only when the server runs in test mode; the real wedding never has it.
import { h } from './dom.js';
import { api, slug } from './api.js';
import { send } from './queue.js';
import { cameraPermission } from './camera.js';

export function testPanel(state, route) {
  if (!state.event?.testMode || document.querySelector('.testpanel')) return;
  const say = h('p', { class: 'tp-say', role: 'status' });
  // says on screen what the phone does when the site asks for the live camera
  const cameraCheck = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return 'No live camera in this browser (an app like WhatsApp or Instagram). The shutter uses the phone’s own camera.';
    const before = await cameraPermission(), t = performance.now();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      s.getTracks().forEach(x => x.stop());
      try { localStorage.removeItem(`cam-native:${slug}`); } catch { /* */ }
      await route();
      return 'Working. The live camera is allowed on this phone.';
    } catch (err) {
      const ms = Math.round(performance.now() - t), after = await cameraPermission();
      const why = err.name !== 'NotAllowedError' ? 'The camera failed to start. Close other apps that use it, then try again.'
        : 'Blocked. If no question appeared, it is a setting: iPhone Settings, Apps, Safari, Camera, Allow. Then close Safari completely and open the link again.';
      api.diag({ what: `camera check ${before} to ${after} after ${ms}ms`, error: err.name, message: String(err.message).slice(0, 120) });
      return `${why} (${err.name}, ${before}, ${ms} ms)`;
    }
  };
  const run = (label, fn) => h('button', { type: 'button', onclick: async e => {
    const b = e.currentTarget; b.disabled = true; say.textContent = `${label}…`;
    try { say.textContent = (await fn()) || `${label}: done`; } catch (err) { say.textContent = `${label}: ${err.message}`; }
    b.disabled = false;
  } }, label);

  const fill = async target => {
    const st = await api.state();
    if (!st.me) throw new Error('join first');
    const need = st.me.left - target;
    for (let i = 0; i < need; i++) {
      const res = await send(await testFrame(st.event.frames - st.me.left + i + 1), `test-${Date.now()}-${i}`);
      if (!res.ok) throw new Error(`upload ${res.status}`);
      say.textContent = `Filling: ${i + 1} of ${need}`;
    }
    await route();
  };
  const panel = h('details', { class: 'testpanel' }, h('summary', {}, 'Test'),
    h('div', { class: 'tp-body' },
      run('Camera check', cameraCheck),
      run('Fill my roll to 1 frame left', () => fill(1)),
      run('Fill my roll to 4 frames left', () => fill(4)),
      run('Play the frame-27 ending', async () => { const { rollEnd } = await import('./ending.js'); panel.open = false; rollEnd({ event: (await api.state()).event, onDone: route }); }),
      run('Develop now (morning)', async () => { await api.test('develop'); await route(); }),
      run('Before it opens (30 seconds)', async () => { await api.test('before'); panel.open = false; await route(); }),
      run('Open the camera now', async () => { await api.test('open'); await route(); }),
      run('Undevelop (back to tonight)', async () => { await api.test('undevelop'); await route(); }),
      run('Reset my roll', async () => {
        await api.test('reset');
        for (const k of [`developed:${slug}`, `cam-native:${slug}`]) { try { localStorage.removeItem(k); } catch { /* */ } }
        await route();
      }),
      say));
  document.body.append(panel);
}

// a sample wedding photo (the test site has 39); a numbered gradient if they aren't there
async function testFrame(n) {
  const r = await fetch(`/samples/${String((n * 7) % 39 + 1).padStart(2, '0')}.jpg`).catch(() => null);
  if (r?.ok && r.headers.get('content-type') === 'image/jpeg') return r.blob();
  const c = Object.assign(document.createElement('canvas'), { width: 900, height: 1200 }), g = c.getContext('2d');
  const hue = (n * 37) % 360;
  const grad = g.createLinearGradient(0, 0, 900, 1200);
  grad.addColorStop(0, `hsl(${hue} 45% 62%)`); grad.addColorStop(1, `hsl(${(hue + 50) % 360} 40% 30%)`);
  g.fillStyle = grad; g.fillRect(0, 0, 900, 1200);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '260px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), 450, 560);
  g.font = '40px system-ui, sans-serif'; g.fillText('test frame', 450, 760);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
}
