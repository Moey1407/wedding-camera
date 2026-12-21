// The couple's look: a colour preset, a type pairing and a date-stamp colour. Every guest screen,
// the couple's page and the table card read these variables, so one choice changes everything.
export const PALETTES = {
  sage:      { label: 'Sage & white', bg: '#B5C4AA', night: '#2B3A2D', accent: '#A3B59A', deep: '#5E7558', ink: '#1F2A20', soft: '#4a5547', paper: '#FAFAF6', muted: '#BCC8B4' },
  rose:      { label: 'Dusty rose',   bg: '#E2C6C1', night: '#3A2A2B', accent: '#D7AFA9', deep: '#8C5B57', ink: '#2A1E1F', soft: '#5a4746', paper: '#FBF7F5', muted: '#D9C3C0' },
  navy:      { label: 'Navy & gold',  bg: '#C8D1DE', night: '#1B2435', accent: '#A9B7CC', deep: '#3E5276', ink: '#141B29', soft: '#414b5e', paper: '#F8F8F6', muted: '#B9C3D3' },
  champagne: { label: 'Champagne',    bg: '#E6DAC3', night: '#38301F', accent: '#D5C39F', deep: '#866F44', ink: '#2A2316', soft: '#5a5040', paper: '#FBF8F1', muted: '#D8CCB2' },
  ink:       { label: 'Black & white', bg: '#D9D9D5', night: '#171717', accent: '#BDBDB8', deep: '#4D4D4A', ink: '#111111', soft: '#444444', paper: '#FAFAF8', muted: '#C4C4C0' }
};
export const TYPES = {
  classic:  { label: 'Classic',  display: "'Gloock', Georgia, serif", text: "'Newsreader', Georgia, serif" },
  romantic: { label: 'Romantic', display: "'Cormorant', Georgia, serif", text: "'Cormorant', Georgia, serif" },
  modern:   { label: 'Modern',   display: "'Instrument Serif', Georgia, serif", text: "'Instrument Sans', system-ui, sans-serif" }
};
export const STAMPS = { orange: { label: 'Orange', c: '#F28A2E' }, red: { label: 'Red', c: '#E0442B' }, gold: { label: 'Gold', c: '#D9B35A' } };

export function applyLook(look = {}) {
  const p = PALETTES[look.palette] || PALETTES.sage, t = TYPES[look.type] || TYPES.classic, st = STAMPS[look.stamp] || STAMPS.orange;
  const r = document.documentElement.style;
  r.setProperty('--sage-bg', p.bg); r.setProperty('--night', p.night); r.setProperty('--sage', p.accent);
  r.setProperty('--sage-deep', p.deep); r.setProperty('--pencil', p.accent); r.setProperty('--ink', p.ink);
  r.setProperty('--ink-soft', p.soft); r.setProperty('--paper', p.paper); r.setProperty('--night-muted', p.muted);
  r.setProperty('--display', t.display); r.setProperty('--text', t.text); r.setProperty('--stamp', st.c);
}
