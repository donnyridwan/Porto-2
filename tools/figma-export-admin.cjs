// Freeze a screen of the CMS admin into one self-contained HTML file for Figma's html_to_figma import
// (same approach as tools/figma-export.cjs, plus admin specifics: form state, mock-served AVIF images,
// CSS background images, fixed viewport height because the admin is a 100%-height app).
// Needs: node tools/serve.mjs site 3100, and node admin/mock-github.mjs <repo-copy> 4010 (with site/cms/auth.json)
// plus a second mock on 4011 without auth.json for the setup screen.
// Usage: node tools/figma-export-admin.cjs <login|setup|editor|editor-slash> <width> <height> <out.html>
const { chromium } = require('playwright');
const fs = require('fs');

const [mode, widthArg, heightArg, out] = process.argv.slice(2);
const W = +widthArg, H = +heightArg;
const A = (port) => `http://localhost:3100/admin/?api=http://127.0.0.1:${port}&raw=http://127.0.0.1:${port}/raw`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  if (mode.startsWith('editor')) await ctx.addInitScript(() => { sessionStorage.setItem('cms.session', 'test-token'); localStorage.clear(); });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'warning') console.log('[page]', m.text()); });
  await page.goto(A(mode === 'setup' ? 4011 : 4010), { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  if (mode === 'editor-slash') {
    await page.evaluate(() => { const ed = window.__cmsEditor; const [b] = ed.insertBlocks([{ type: 'paragraph' }], ed.document[0], 'before'); ed.setTextCursorPosition(b, 'start'); ed.focus(); });
    await page.waitForTimeout(300); await page.keyboard.type('/'); await page.waitForTimeout(1000);
  }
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

    // 1b) form state lives in properties, not attributes: copy it over so the snapshot shows it
    document.querySelectorAll('input').forEach((i) => { if (i.type === 'checkbox' || i.type === 'radio') { if (i.checked) i.setAttribute('checked', ''); else i.removeAttribute('checked'); } else i.setAttribute('value', i.value); });
    css.push('.switch span.rc-on{background:#2383e2}.switch span.rc-on::after{transform:translateX(12px)}');
    document.querySelectorAll('.switch input:checked + span').forEach((sp) => sp.classList.add('rc-on'));
    document.querySelectorAll('textarea').forEach((t) => {
      const cs = getComputedStyle(t), d = document.createElement('div');
      d.className = t.className; d.textContent = t.value || t.placeholder;
      for (const k of ['font', 'color', 'padding', 'border', 'border-radius', 'background', 'line-height', 'letter-spacing', 'width', 'box-sizing', 'margin']) d.style.setProperty(k, cs.getPropertyValue(k));
      if (!t.value) d.style.color = '#9b9a97';
      d.style.whiteSpace = 'pre-wrap'; d.style.height = 'auto'; d.style.width = '100%'; d.style.minHeight = cs.height;
      t.replaceWith(d);
    });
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
      img.crossOrigin = img.crossOrigin;
      const r = img.getBoundingClientRect();
      if (!img.naturalWidth) { dropped.push(img.currentSrc || img.src); img.remove(); continue; }
      const scale = Math.min(1, (Math.max(r.width, 1) * 2) / img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const png = /\.(png|svg|gif)(\?|$)/i.test(img.currentSrc);
      try { img.src = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.86); }
      catch {  // cross-origin (mock API): decode the bytes ourselves (AVIF etc.) and re-encode for Figma
        const blob = await (await fetch(img.currentSrc || img.src)).blob();
        const bmp = await createImageBitmap(blob);
        const c2 = document.createElement('canvas'); c2.width = c.width; c2.height = c.height;
        c2.getContext('2d').drawImage(bmp, 0, 0, c2.width, c2.height);
        img.src = c2.toDataURL(png ? 'image/png' : 'image/jpeg', 0.86);
      }
      img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.removeAttribute('loading');
    }
    // inline CSS background images (cover, sidebar thumbnails) as JPEG data URIs
    for (const el of document.querySelectorAll('[style*="background-image"]')) {
      const m = el.style.backgroundImage.match(/url\("?(https?:[^")]+)"?\)/); if (!m) continue;
      try {
        const bmp = await createImageBitmap(await (await fetch(m[1])).blob());
        const r = el.getBoundingClientRect(), scale = Math.min(1, (Math.max(r.width, r.height, 1) * 2) / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        el.style.backgroundImage = `url("${c.toDataURL('image/jpeg', 0.86)}")`;
      } catch (e) { dropped.push(m[1]); }
    }
    const htmlAttrs = [...document.documentElement.attributes].map((a) => `${a.name}="${a.value}"`).join(' ');
    const bodyAttrs = [...document.body.attributes].map((a) => `${a.name}="${a.value}"`).join(' ');
    const lock = `html,body{width:${W}px!important;min-width:${W}px!important;max-width:${W}px!important;height:${H}px!important;margin:0;overflow:hidden}`;
    if (dropped.length) console.warn('dropped images', dropped);
    return `<!doctype html><html ${htmlAttrs}><head><meta charset="utf-8"><meta name="viewport" content="width=${W}"><title>${document.title}</title>`
      + `<style>${css.join('\n')}\n${lock}</style></head><body ${bodyAttrs}>${document.body.innerHTML}</body></html>`;
  }, { W, H });

  fs.writeFileSync(out, html);
  console.log(`${mode} @${W}: ${(html.length / 1024 / 1024).toFixed(2)} MB`);
  await browser.close();
})();
