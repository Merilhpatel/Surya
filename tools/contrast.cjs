'use strict';
function lum(hex) {
  const c = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
const sets = {
  light: { paper: '#F6EEDF', field: '#FBF6EC', ink: '#1A2438', ink2: '#3C475C', muted: '#6B685F', made: '#C9501B', used: '#2253BE', money: '#9A2F4F', time: '#34399E', credit: '#226A4A', danger: '#A3261F', madeSoft: '#F3D8C6', usedSoft: '#D6E0F6' },
  dark: { paper: '#131A26', field: '#1B2433', ink: '#F4EBDD', ink2: '#D3CBBD', muted: '#A29B8E', made: '#F18B4E', used: '#86ACFF', money: '#F29CB6', time: '#B9B5FF', credit: '#7FD7AA', danger: '#FF9488', madeSoft: '#3D271B', usedSoft: '#1D2D52' },
  panel: { bg: '#182236', ink: '#F7F0E2', muted: '#A8ABB0', made: '#FF9D62', used: '#95BBFF', money: '#FFB3C6', credit: '#8FE0B8' }
};
for (const [name, s] of Object.entries(sets)) {
  console.log('==', name);
  const fg = name === 'panel' ? ['ink', 'made', 'used', 'money', 'credit'] : ['ink', 'ink2', 'muted', 'made', 'used', 'money', 'time', 'credit', 'danger'];
  const bg = name === 'panel' ? 'bg' : 'paper';
  for (const f of fg) console.log(f.padEnd(8), 'on', bg, contrast(s[f], s[bg]).toFixed(2));
  if (name !== 'panel') {
    console.log('made on madeSoft', contrast(s.made, s.madeSoft).toFixed(2));
    console.log('used on usedSoft', contrast(s.used, s.usedSoft).toFixed(2));
  } else {
    console.log('muted on bg', contrast(s.muted, s.bg).toFixed(2));
  }
}
