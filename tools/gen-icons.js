// Renders the app icons (icons/*.png) from the SVG emblem below with the preinstalled Playwright.
// node tools/gen-icons.js   ->  icon-192/512, icon-maskable-192/512, icon-monochrome-512, apple-touch-icon, favicon-32
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'icons');

// All geometry in a 512 box; the emblem sits inside the maskable safe circle (r=205).
function temple(fill, stroke) {
  const cols = [];
  for (let i = 0; i < 5; i++) {
    const x = 166 + i * 45;
    cols.push(`<rect x="${x}" y="230" width="22" height="108" rx="2" fill="${fill}"/>`,
      `<rect x="${x - 4}" y="224" width="30" height="9" rx="2" fill="${fill}"/>`,
      `<rect x="${x - 4}" y="336" width="30" height="7" rx="2" fill="${fill}"/>`);
    if (stroke) for (let f = 1; f < 4; f++) cols.push(`<rect x="${x + f * 5.5 - 1}" y="236" width="2" height="96" fill="${stroke}" opacity=".45"/>`);
  }
  return `
    <path d="M256 128 L388 196 L124 196 Z" fill="${fill}"/>
    ${stroke ? `<path d="M256 146 L352 188 L160 188 Z" fill="${stroke}" opacity=".5"/>` : `<path d="M256 148 L350 188 L162 188 Z" fill="#000" class="cut"/>`}
    <rect x="128" y="200" width="256" height="18" rx="2" fill="${fill}"/>
    ${cols.join('')}
    <rect x="146" y="346" width="220" height="11" rx="2" fill="${fill}"/>
    <rect x="136" y="360" width="240" height="11" rx="2" fill="${fill}"/>
    <rect x="126" y="374" width="260" height="12" rx="2" fill="${fill}"/>`;
}
function laurel(fill) {
  // Two branches rising from the base and curling round the temple, open at the top.
  const leaves = [], cx = 256, cy = 262, r = 168;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const th = (104 + i * 13) * Math.PI / 180;           // from the bottom up the left side
      const x = cx + side * -Math.abs(Math.cos(th)) * r * (Math.cos(th) < 0 ? 1 : -1), y = cy + Math.sin(th) * r;
      const deg = side < 0 ? 104 + i * 13 : 180 - (104 + i * 13);
      for (const k of [-1, 1]) {
        const ox = Math.cos(th) * k * 13 * side * -1, oy = Math.sin(th) * k * 13;
        const tilt = k * 28 * (side < 0 ? 1 : -1);
        const lx = (cx + side * -1 * Math.cos(th) * -r * -1) , ly = y;
        const px = (side < 0 ? cx + Math.cos(th) * r : cx - Math.cos(th) * r) + (side < 0 ? Math.cos(th) : -Math.cos(th)) * k * 12;
        const py = y + Math.sin(th) * k * 12;
        const rot = (side < 0 ? deg : deg) + tilt + 0;
        leaves.push(`<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="8" ry="${20 - i * 0.5}" transform="rotate(${(rot).toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${fill}"/>`);
      }
    }
    // stem
    const pts = []; for (let i = 0; i <= 20; i++) { const th = (104 + i * 6.6) * Math.PI / 180; pts.push(`${(side < 0 ? cx + Math.cos(th) * r : cx - Math.cos(th) * r).toFixed(1)},${(cy + Math.sin(th) * r).toFixed(1)}`); }
    leaves.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="${fill}" stroke-width="5" stroke-linecap="round"/>`);
  }
  return leaves.join('');
}
function star(fill, x, y, R) {
  const p = []; for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16 - Math.PI / 2, rr = i % 4 === 0 ? R : i % 2 === 0 ? R * .62 : R * .38; p.push(`${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`); }
  return `<polygon points="${p.join(' ')}" fill="${fill}"/>`;
}
function rays(fill) {
  const out = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 15 * Math.PI / 180, b = (i * 15 + 6) * Math.PI / 180, R = 380;
    out.push(`<path d="M256 250 L${256 + R * Math.cos(a)} ${250 + R * Math.sin(a)} L${256 + R * Math.cos(b)} ${250 + R * Math.sin(b)} Z" fill="${fill}"/>`);
  }
  return out.join('');
}

const full = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="46%" r="70%"><stop offset="0" stop-color="#b3201b"/><stop offset=".55" stop-color="#5a0b10"/><stop offset="1" stop-color="#14040a"/></radialGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="40%"><stop offset="0" stop-color="#ffd76a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".35" stop-color="#f6c64a"/><stop offset=".7" stop-color="#c98a1c"/><stop offset="1" stop-color="#8a5208"/></linearGradient>
    <linearGradient id="goldL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset="1" stop-color="#b8780f"/></linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity=".7"/></filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g opacity=".16">${rays('#ffd36a')}</g>
  <circle cx="256" cy="250" r="210" fill="url(#glow)"/>
  <g filter="url(#shadow)">${laurel('url(#goldL)')}</g>
  <g filter="url(#shadow)">${temple('url(#gold)', '#7a3a04')}${star('url(#gold)', 256, 96, 30)}</g>
</svg>`;

const mono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><mask id="m"><rect width="512" height="512" fill="#fff"/><path d="M256 150 L346 187 L166 187 Z" fill="#000"/></mask></defs>
  <g mask="url(#m)" fill="#fff">${laurel('#fff')}${star('#fff', 256, 96, 30)}${temple('#fff', null).replace(/<path d="M256 148[^>]*\/>/, '')}</g>
</svg>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  async function shot(svg, size, file, transparent) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
    await p.locator('svg').screenshot({ path: path.join(OUT, file), omitBackground: !!transparent });
    console.log('wrote', file);
  }
  for (const s of [192, 512]) { await shot(full, s, `icon-${s}.png`); await shot(full, s, `icon-maskable-${s}.png`); }
  await shot(full, 180, 'apple-touch-icon.png'); await shot(full, 32, 'favicon-32.png');
  await shot(mono, 512, 'icon-monochrome-512.png', true); await shot(mono, 192, 'icon-monochrome-192.png', true);
  await b.close();
})();
