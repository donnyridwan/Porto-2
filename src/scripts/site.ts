// Page interactions: Motion animations, Lenis smooth scrolling, mobile menu.
// Motion style: calm and short. Blocks rise 24px while fading in, lists follow one after another,
// the headline sharpens in from a light blur, project photos settle from a slight zoom.
import { animate, hover, inView, stagger } from 'motion';
import Lenis from 'lenis';

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = [0.22, 1, 0.36, 1] as const;
const all = (sel: string, ctx: ParentNode = document) => Array.from(ctx.querySelectorAll<HTMLElement>(sel));

if (reduce) {
  root.classList.remove('js-motion');
} else {
  // 1) on load: headline characters sharpen in, then the panel copy rises in
  all('.hero-title').forEach((h) => {
    animate(all('.c', h), { opacity: [0, 1], y: [14, 0], filter: ['blur(6px)', 'blur(0px)'] },
      { duration: 0.7, ease: EASE, delay: stagger(0.012, { startDelay: 0.1 }) });
  });
  const later = all('.hero-bottom, .facts');
  if (later.length) animate(later, { opacity: [0, 1], y: [16, 0] }, { duration: 0.8, ease: EASE, delay: stagger(0.12, { startDelay: 0.45 }) });

  // 2) on scroll: blocks entering together are staggered top-to-bottom, left-to-right
  const units = all('[data-reveal]');
  units.forEach((u) => (u.style.opacity = '0'));
  root.classList.remove('js-motion');
  let queue: HTMLElement[] = [];
  let frame = 0;
  const flush = () => {
    frame = 0;
    const batch = queue.filter((u) => !u.dataset.shown).sort((a, b) => {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return ra.top - rb.top || ra.left - rb.left;
    });
    queue = [];
    batch.forEach((u) => (u.dataset.shown = '1'));
    animate(batch, { opacity: [0, 1], y: [24, 0] }, { duration: 0.8, ease: EASE, delay: stagger(0.07) });
  };
  units.forEach((u) => inView(u, () => {
    queue.push(u);
    if (!frame) frame = requestAnimationFrame(flush);
  }, { margin: '0px 0px -8% 0px' }));

  // 3) project photos settle from a slight zoom
  all('[data-zoom]').forEach((img) => inView(img, () => { animate(img, { scale: [1.12, 1] }, { duration: 1.4, ease: EASE }); }));

  // about board: the snaps are dealt onto the desk one after another (CSS keeps each one's tilt)
  all('[data-board]').forEach((board) => {
    const snaps = all('.snap', board);
    snaps.forEach((n) => (n.style.opacity = '0'));
    inView(board, () => {
      animate(snaps, { opacity: [0, 1], y: [36, 0], scale: [0.94, 1] }, { duration: 0.7, ease: EASE, delay: stagger(0.09, { startDelay: 0.15 }) });
    }, { margin: '0px 0px -10% 0px' });
  });

  // 4) hover: photos ease in a touch, logo tiles lift 2px, process cards join into one
  hover('[data-card]', (card) => {
    const img = card.querySelector('img');
    if (!img) return;
    animate(img, { scale: 1.04 }, { duration: 0.6, ease: EASE });
    return () => { animate(img, { scale: 1 }, { duration: 0.6, ease: EASE }); };
  });
  hover('[data-lift]', (tile) => {
    animate(tile, { y: -2 }, { duration: 0.3, ease: EASE });
    return () => { animate(tile, { y: 0 }, { duration: 0.3, ease: EASE }); };
  });
  hover('[data-join]', (step) => {
    const [top, bottom] = Array.from(step.children) as HTMLElement[];
    if (!top || !bottom) return;
    // the top card grows into the gap as it closes, so the footer stays where it is
    // measured once, at rest: a re-hover mid-animation would read an in-between size
    step.dataset.gap ??= String(parseFloat(getComputedStyle(step).rowGap) || 0);
    top.dataset.h ??= String(top.offsetHeight);
    const gap = Number(step.dataset.gap), h = Number(top.dataset.h);
    const join = (on: boolean) => {
      const o = { duration: 0.45, ease: EASE };
      const r = on ? '0px' : '20px';
      animate(step, { gap: on ? '0px' : `${gap}px` }, o);
      animate(top, { height: `${on ? h + gap : h}px`, borderBottomLeftRadius: r, borderBottomRightRadius: r }, o);
      animate(bottom, { borderTopLeftRadius: r, borderTopRightRadius: r }, o);
    };
    join(true);
    return () => join(false);
  });
}

// Projects page: category chips. Cards outside the chosen category fade out and leave the grid; the rest settle in.
const chips = all('.filters [data-filter]');
const cards = all('.cards [data-category]');
if (chips.length && cards.length) {
  const norm = (v: string) => v.trim().toLowerCase();
  const apply = (value: string, instant = false) => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(norm(c.dataset.filter || '') === norm(value))));
    const keep = (c: HTMLElement) => !value || (c.dataset.category || '').split('|').some((x) => norm(x) === norm(value));   // a card can sit in several
    const out = cards.filter((c) => !c.hidden && !keep(c));
    const into = cards.filter((c) => c.hidden && keep(c));
    const swap = () => {
      out.forEach((c) => (c.hidden = true));
      if (instant) { into.forEach((c) => (c.hidden = false)); return; }   // first paint: the scroll reveal animates them
      into.forEach((c) => { c.hidden = false; c.dataset.shown = '1'; });
      if (reduce) { into.forEach((c) => { c.style.opacity = '1'; c.style.transform = 'none'; }); return; }
      if (into.length) animate(into, { opacity: [0, 1], y: [16, 0] }, { duration: 0.5, ease: EASE, delay: stagger(0.05) });
    };
    if (instant || reduce || !out.length) swap();
    else { animate(out, { opacity: 0, y: 8 }, { duration: 0.2, ease: EASE }); setTimeout(swap, 220); }   // a timer, not .then: an overlapping reveal can cancel the fade
    // keep the choice in the address bar so a filtered view can be shared (?category=...)
    const u = new URL(location.href);
    if (value) u.searchParams.set('category', value); else u.searchParams.delete('category');
    history.replaceState(null, '', u);
  };
  chips.forEach((c) => c.addEventListener('click', () => apply(c.dataset.filter || '')));
  const initial = new URL(location.href).searchParams.get('category');
  if (initial && chips.some((c) => norm(c.dataset.filter || '') === norm(initial))) apply(initial, true);
}

// smooth scrolling (anchor links included)
const lenis = reduce ? null : new Lenis({ autoRaf: true, anchors: true });

// mobile menu: hamburger opens a full-height nav, lines turn into a cross
const nav = document.querySelector<HTMLElement>('[data-nav]');
const toggle = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
if (nav && toggle) {
  toggle.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (lenis) { if (open) lenis.stop(); else lenis.start(); }
  });
}
