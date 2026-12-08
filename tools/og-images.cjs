// Open Graph images (1200x630 PNG) for the main pages: logo, a short headline (centered), two photo snaps.
// Run after changing the copy below or the logo:  node tools/og-images.cjs   ->  public/og/<page>.png
const fs = require('fs');
const path = require('path');
const os = require('os');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const site = fs.readFileSync(path.join(root, 'src/data/site.ts'), 'utf8');
const pagesBlock = site.slice(site.indexOf('export const PAGES'), site.indexOf('};', site.indexOf('export const PAGES')));
// Share-card copy: shorter than the page headline, and never repeats the "Design Engineer" line under it.
// A page without an entry here falls back to its headline from site.ts.
const COPY = {
  index: 'I design products and ship them in code.',
  projects: 'Selected work, from Figma to production.',
  services: 'Design and front-end, with no handoff gap.',
  about: 'A designer who writes the code too.',
  contact: "Got a product to build? Let's talk.",
};
const pages = [...pagesBlock.matchAll(/^\s{2}(\w+): \{[\s\S]*?headline: (['"])(.*?)\2/gm)].map((m) => ({ key: m[1], headline: COPY[m[1]] || m[3] }));

const file = (p) => 'file://' + path.join(root, p);
const logo = fs.readFileSync(path.join(root, 'public/logo.svg'), 'utf8').replace('<svg ', '<svg class="logo" ');
// the snaps on the right: same photos as the About board
const snaps = ['public/assets/moment-cat2-1024.webp', 'public/assets/moment-expo-1024.webp'];

const html = (headline) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Manrope; src: url(${file('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')}); font-weight: 200 800; }
@font-face { font-family: Inter; src: url(${file('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}); font-weight: 100 900; }
* { box-sizing: border-box; } html, body { margin: 0; }
body { width: 1200px; height: 630px; display: flex; background: #f4f4f4; font-family: Inter; -webkit-font-smoothing: antialiased; overflow: hidden; }
.left { width: 640px; height: 100%; background: #fff; padding: 56px 64px; display: flex; flex-direction: column; }
.logo { height: 40px; width: auto; display: block; align-self: flex-start; }
h1 { margin: auto 0; font: 600 60px/1.1 Manrope; letter-spacing: -0.03em; color: #000; text-wrap: balance; }
.meta { margin-top: 28px; display: flex; justify-content: space-between; font: 500 20px/1 Inter; letter-spacing: -0.02em; color: #8a8a8a; }
.meta b { color: #111; font-weight: 500; }
.right { position: relative; flex: 1; }
.snap { position: absolute; width: 330px; background: #fff; padding: 12px 12px 30px; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,.06), 0 24px 48px -18px rgba(0,0,0,.28); }
.snap img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 5px; }
.s1 { left: 70px; top: 70px; rotate: -6deg; } .s2 { left: 180px; top: 300px; rotate: 5deg; }
</style></head><body>
<div class="left">${logo}<h1>${headline}</h1><div class="meta"><b>Donny Ridwan Setiawan</b><span>Design Engineer</span></div></div>
<div class="right"><div class="snap s1"><img src="${file(snaps[0])}"></div><div class="snap s2"><img src="${file(snaps[1])}"></div></div>
</body></html>`;

(async () => {
  const out = path.join(root, 'public/og');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const p of pages) {
    // a file page, so the local fonts and photos may load
    const tmp = path.join(os.tmpdir(), `og-${p.key}.html`);
    fs.writeFileSync(tmp, html(p.headline));
    await page.goto('file://' + tmp, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, `${p.key}.png`) });
    fs.unlinkSync(tmp);
    console.log('og/' + p.key + '.png', '-', p.headline);
  }
  await browser.close();
})();
