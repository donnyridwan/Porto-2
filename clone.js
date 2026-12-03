// Page motion (Motion, https://motion.dev, loaded as vendor/motion.min.js) plus the small runtime the static
// Framer export needs: mobile menu and Lenis smooth scrolling.
// Motion style: calm and short. Things rise 24px while fading in, lists follow one after another,
// the headline sharpens in from a light blur, project photos settle from a slight zoom.
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var M = window.Motion;
  var EASE = [0.22, 1, 0.36, 1];
  var arr = function (list) { return Array.prototype.slice.call(list || []); };

  // Start states the Framer export writes inline: per-character headline spans, a few fade-up wrappers,
  // and project photos that zoom out on enter.
  var appear = arr(document.querySelectorAll('[style*="transform"]')).filter(function (el) {
    var s = el.getAttribute('style');
    return /opacity:0(\.001)?;transform:translate/.test(s) || /opacity:1;transform:scale\(1\.2\)/.test(s);
  });
  var zooms = appear.filter(function (el) { return /scale\(1\.2\)/.test(el.getAttribute('style')); });
  var chars = appear.filter(function (el) { return zooms.indexOf(el) < 0 && el.closest('h1'); });
  var blocks = appear.filter(function (el) { return zooms.indexOf(el) < 0 && chars.indexOf(el) < 0; });
  var settle = function (el) { el.style.opacity = '1'; el.style.transform = 'none'; el.style.filter = ''; };

  // Scroll-reveal units: every right-column section is "header (label, heading, intro) + list";
  // list items are revealed one by one. Project pages reveal the case-study blocks instead.
  var flatten = function (box) {
    if (!box) return [];
    if (box.tagName === 'SECTION' && box.children.length === 1) box = box.firstElementChild;
    return arr(box.children).reduce(function (out, c) {
      return out.concat(c.classList.contains('ssr-variant') ? arr(c.children) : [c]);
    }, []);
  };
  var units = [];
  arr(document.querySelectorAll('.framer-yushdo > section')).forEach(function (sec) {
    var head = sec.firstElementChild, list = sec.children[1];
    if (head) {
      var text = head.querySelector('[data-framer-name="Text"]');
      units = units.concat(flatten(head).filter(function (u) { return u !== text; }), text ? arr(text.children) : []);
    }
    units = units.concat(flatten(list));
  });
  units = units.concat(arr(document.querySelectorAll('.rc-cms > *, .framer-13hkk6o > .ssr-variant > *')));
  units = units.filter(function (u, i) { return units.indexOf(u) === i && blocks.indexOf(u) < 0; });

  if (reduce || !M) {
    appear.forEach(settle);
    root.classList.remove('rc-motion');
  } else {
    var animate = M.animate, stagger = M.stagger;

    // 1) On load: headline characters sharpen in, then the hero copy / project details rise in.
    var byHeading = new Map();
    chars.forEach(function (c) { var h = c.closest('h1'); (byHeading.get(h) || byHeading.set(h, []).get(h)).push(c); });
    byHeading.forEach(function (list) {
      animate(list, { opacity: [0, 1], y: [14, 0], filter: ['blur(6px)', 'blur(0px)'] },
        { duration: 0.7, ease: EASE, delay: stagger(0.012, { startDelay: 0.1 }) });
    });
    if (blocks.length) {
      animate(blocks, { opacity: [0, 1], y: [16, 0] }, { duration: 0.8, ease: EASE, delay: stagger(0.12, { startDelay: 0.45 }) });
    }

    // 2) On scroll: units rise in; units that enter together are staggered top-to-bottom, left-to-right.
    units.forEach(function (u) { u.style.opacity = '0'; });
    var queue = [], frame = 0;
    var flush = function () {
      frame = 0;
      var batch = queue.splice(0).sort(function (a, b) {
        var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        return (ra.top - rb.top) || (ra.left - rb.left);
      });
      animate(batch, { opacity: [0, 1], y: [24, 0] }, { duration: 0.8, ease: EASE, delay: stagger(0.07) });
    };
    units.forEach(function (u) {
      M.inView(u, function () { queue.push(u); if (!frame) frame = requestAnimationFrame(flush); }, { margin: '0px 0px -8% 0px' });
    });

    // 3) Project photos settle from a slight zoom when they come into view.
    zooms.forEach(function (img) {
      M.inView(img, function () { animate(img, { scale: [1.12, 1] }, { duration: 1.4, ease: EASE }); });
    });

    // 4) Hover: project photos ease in a touch, logo tiles lift 2px.
    var photo = function (card) { return card.querySelector('.framer-tpfjwd') || card.querySelector('img'); };
    M.hover('#projects .framer-YSbPJ, a.framer-o8hLd', function (card) {
      var img = photo(card); if (!img) return;
      animate(img, { scale: 1.04 }, { duration: 0.6, ease: EASE });
      return function () { animate(img, { scale: 1 }, { duration: 0.6, ease: EASE }); };
    });
    // How I Work cards: the top card and its label card close the 6px gap and square the corners they share
    M.hover('.framer-rXHFB', function (card) {
      var top = card.children[0], bottom = card.children[1];
      if (!top || !bottom) return;
      var join = function (on) {
        var o = { duration: 0.45, ease: EASE }, r = on ? '0px' : '20px';
        card.classList.toggle('rc-joined', on);
        animate(card, { gap: on ? '0px' : '6px' }, o);
        animate(top, { borderBottomLeftRadius: r, borderBottomRightRadius: r }, o);
        animate(bottom, { borderTopLeftRadius: r, borderTopRightRadius: r }, o);
      };
      join(true);
      return function () { join(false); };
    });
    M.hover('.rc-logo', function (tile) {
      animate(tile, { y: -2 }, { duration: 0.3, ease: EASE });
      return function () { animate(tile, { y: 0 }, { duration: 0.3, ease: EASE }); };
    });

    root.classList.remove('rc-motion');
  }

  // hover-only decorations, e.g. "( Projects )" brackets in the nav
  document.querySelectorAll('a > [style*="opacity:0;transform:none"]').forEach(function (el) { el.classList.add('rc-hover-swap'); el.style.willChange = 'transform'; });
  // Mobile menu: hamburger opens a full-height nav (observed on the reference), lines turn into a cross
  document.querySelectorAll('nav [data-framer-name^="Hamburger"]').forEach(function (btn) {
    var nav = btn.closest('nav');
    btn.setAttribute('role', 'button'); btn.setAttribute('tabindex', '0'); btn.setAttribute('aria-label', 'Open menu');
    var toggle = function () {
      var open = nav.classList.toggle('rc-menu-open');
      btn.setAttribute('aria-expanded', open); btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
    };
    btn.addEventListener('click', toggle);
    btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  // Lenis smooth scrolling, as on the original site (anchor links included)
  if (!reduce && window.Lenis) {
    var lenis = new window.Lenis({ autoRaf: true, anchors: true, autoToggle: true });
    window.__lenis = lenis;
  }
})();
