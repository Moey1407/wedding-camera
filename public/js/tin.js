// The couple's film tin, set up in one place: it closes at frame 27, waits on the sealed screen, and opens in the morning.
import { api } from './api.js';

export async function tin(stage, { event, frames = [], mode }) {
  try {
    const css = getComputedStyle(document.documentElement), colour = v => css.getPropertyValue(v).trim();
    const [{ playCanister }] = await Promise.all([import('./canister.js'), document.fonts.load('10px Gloock'), document.fonts.load('italic 10px Newsreader')]);
    if (!stage.isConnected) return null;
    return await playCanister(stage, { nameA: event.nameA, nameB: event.nameB, monogram: event.monogram, frames, mode, deep: colour('--night'), wax: colour('--sage-deep') });
  } catch (err) {
    api.diag({ what: `tin ${mode}`, error: err?.name || 'unknown', message: String(err?.message || '').slice(0, 120) });
    return null;   // no 3D on this phone: the words carry on without it
  }
}
