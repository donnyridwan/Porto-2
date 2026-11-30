// Freeze a rendered page of the site into one self-contained HTML file for Figma's html_to_figma import.
// - only CSS that applies at the chosen width (media queries resolved), viewport units fixed
// - fonts and images inlined as data URIs (images re-encoded to JPEG/PNG; Figma has no AVIF)
// - hidden breakpoint variants, scripts and runtime-only nodes removed
// Usage: node tools/figma-export.cjs <base-url> <route> <width> <out.html>
const { chromium } = require('playwright');
const fs = require('fs');

const [base, route, widthArg, out] = process.argv.slice(2);
const W = +widthArg, H = 900;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'warning') console.log('[page]', m.text()); });
  await page.goto(new URL(route, base).href, { waitUntil: 'networkidle' });
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 400) { await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(40); }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);

  const html = await page.evaluate(async ({ W, H }) => {
    const toDataUrl = async (url) => {
      const res = await fetch(url); const blob = await res.blob();
      return await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    };
    // 1) CSS: resolve media queries for this width, inline fonts
    const fixUnits = (t) => t.replace(/(-?[\d.]+)dvh|(-?[\d.]+)vh/g, (m, a, b) => `${(parseFloat(a ?? b) * H) / 100}px`)
      .replace(/(-?[\d.]+)vw/g, (m, a) => `${(parseFloat(a) * W) / 100}px`);
    const fontUrls = new Map();
    const collect = async (rules, out) => {
      for (const r of rules) {
        if (r instanceof CSSMediaRule) { if (matchMedia(r.conditionText).matches) await collect(r.cssRules, out); continue; }
        if (r instanceof CSSSupportsRule) { if (CSS.supports(r.conditionText)) await collect(r.cssRules, out); continue; }
        if (r instanceof CSSFontFaceRule) {
          let t = r.cssText;
          for (const m of t.matchAll(/url\("?([^")]+)"?\)/g)) {
            const abs = new URL(m[1], r.parentStyleSheet.href || location.href).href;
            if (!fontUrls.has(abs)) { try { fontUrls.set(abs, await toDataUrl(abs)); } catch { fontUrls.set(abs, abs); } }
            t = t.replace(m[0], `url("${fontUrls.get(abs)}")`);
          }
          out.push(t); continue;
        }
        out.push(fixUnits(r.cssText));
      }
    };
    const css = [];
    for (const sheet of document.styleSheets) { try { await collect(sheet.cssRules, css); } catch { /* cross-origin */ } }

    // 2) DOM clean-up on the live document (it is discarded afterwards)
    document.querySelectorAll('script, noscript, link[rel=modulepreload], #__framer-badge-container, #rc-svg-symbols ~ template').forEach((e) => e.remove());
    const all = [...document.body.querySelectorAll('*')];
    for (const el of all) {
      if (!el.isConnected || el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' && el.id !== 'rc-svg-symbols' && !el.closest('#rc-svg-symbols')) el.remove();
    }
    // freeze reveal animations at their final state
    document.querySelectorAll('[style]').forEach((el) => {
      const s = el.getAttribute('style');
      if (/opacity:\s*0(\.001)?\s*;/.test(s) && getComputedStyle(el).opacity === '1') el.style.opacity = '1';
      el.style.removeProperty('transition'); el.style.removeProperty('transition-delay'); el.style.removeProperty('will-change');
      el.setAttribute('style', fixUnits(el.getAttribute('style') || ''));
    });
    // 3) images → data URIs at 2x displayed size (force lazy images to load first)
    await Promise.all([...document.images].map(async (img) => {
      img.loading = 'eager';
      if (!img.complete) await new Promise((r) => { img.onload = img.onerror = r; setTimeout(r, 15000); });
      try { await img.decode(); } catch { /* broken */ }
    }));
    const dropped = [];
    for (const img of [...document.images]) {
      const r = img.getBoundingClientRect();
      if (!img.naturalWidth) { dropped.push(img.currentSrc || img.src); img.remove(); continue; }
      const scale = Math.min(1, (Math.max(r.width, 1) * 2) / img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const png = /\.(png|svg|gif)(\?|$)/i.test(img.currentSrc);
      img.src = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.86);
      img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.removeAttribute('loading');
    }
    const htmlAttrs = [...document.documentElement.attributes].map((a) => `${a.name}="${a.value}"`).join(' ');
    const bodyAttrs = [...document.body.attributes].map((a) => `${a.name}="${a.value}"`).join(' ');
    const lock = `html,body{width:${W}px!important;min-width:${W}px!important;max-width:${W}px!important;margin:0;overflow-x:hidden}`;
    if (dropped.length) console.warn('dropped images', dropped);
    return `<!doctype html><html ${htmlAttrs}><head><meta charset="utf-8"><meta name="viewport" content="width=${W}"><title>${document.title}</title>`
      + `<style>${css.join('\n')}\n${lock}</style></head><body ${bodyAttrs}>${document.body.innerHTML}</body></html>`;
  }, { W, H });

  fs.writeFileSync(out, html);
  console.log(`${route} @${W}: ${(html.length / 1024 / 1024).toFixed(2)} MB`);
  await browser.close();
})();
