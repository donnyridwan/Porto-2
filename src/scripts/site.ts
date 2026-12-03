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
    const batch = queue.sort((a, b) => {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return ra.top - rb.top || ra.left - rb.left;
    });
    queue = [];
    animate(batch, { opacity: [0, 1], y: [24, 0] }, { duration: 0.8, ease: EASE, delay: stagger(0.07) });
  };
  units.forEach((u) => inView(u, () => {
    queue.push(u);
    if (!frame) frame = requestAnimationFrame(flush);
  }, { margin: '0px 0px -8% 0px' }));

  // 3) project photos settle from a slight zoom
  all('[data-zoom]').forEach((img) => inView(img, () => { animate(img, { scale: [1.12, 1] }, { duration: 1.4, ease: EASE }); }));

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
    const join = (on: boolean) => {
      const o = { duration: 0.45, ease: EASE };
      const r = on ? '0px' : '20px';
      animate(step, { gap: on ? '0px' : '6px' }, o);
      animate(top, { borderBottomLeftRadius: r, borderBottomRightRadius: r }, o);
      animate(bottom, { borderTopLeftRadius: r, borderTopRightRadius: r }, o);
    };
    join(true);
    return () => join(false);
  });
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
