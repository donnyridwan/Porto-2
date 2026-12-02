"""Replace the template copy with Donny Ridwan Setiawan's CV content (run after tools/customize.py).

Only facts stated in the CV are used. Template photos stay as placeholders until real project images exist.
Text is matched on whole text nodes (exact, or by prefix for long paragraphs), so re-running is a no-op.
"""
import json, os, glob, re
from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
SITE_URL = 'https://donnyridwan.github.io/Porto-2/'
EMAIL = 'halo@donnyridwan.my.id'
LINKEDIN = 'https://www.linkedin.com/in/donnyrs/'
NAME = 'Donny Ridwan'
LOGO = 'Donny Rs'   # nav logo text
# SEO: brand = Design Engineer (bridge between UI/UX design and front-end code). One title/description per page.
TITLE = 'Donny Ridwan | Design Engineer, UI/UX Design to Front-End'
DESCRIPTION = ('Donny Ridwan is a Design Engineer bridging UI/UX design and front-end code. He designs, prototypes '
               'and ships SaaS, fintech and e-commerce products that convert.')
PAGE_META = {
    'index.html': (TITLE, DESCRIPTION),
    'projects.html': ('Design Engineering Case Studies & Projects | Donny Ridwan',
                      'Design engineering case studies by Donny Ridwan: SaaS UX redesign (+20% retention), fintech app '
                      '(+30% downloads), e-commerce CRO (+25% conversion) and more.'),
    'services.html': ('Design Engineer Services: UI/UX, Design Systems & Web',
                      'Design engineering services: UI/UX and product design, Figma design systems, conversion-focused '
                      'websites built on WordPress and Shopify, CRO and accessibility.'),
    'about.html': ('About Donny Ridwan, Design Engineer from Indonesia',
                   'Donny Ridwan is a Design Engineer with 4+ years of experience and a Computer Engineering degree, '
                   'working remotely with teams in Asia, Australia and the Gulf.'),
    'contact.html': ('Hire a Design Engineer for Your Product | Donny Ridwan',
                     'Need a Design Engineer to design and ship your product, website or design system? Get in touch '
                     'with Donny Ridwan for remote UI/UX and front-end projects.'),
}
PERSON_SCHEMA = {
    '@context': 'https://schema.org', '@type': 'Person', 'name': 'Donny Ridwan Setiawan', 'alternateName': 'Donny Rs',
    'jobTitle': 'Design Engineer', 'description': DESCRIPTION, 'url': 'https://donnyridwan.github.io/Porto-2/',
    'email': 'mailto:halo@donnyridwan.my.id', 'sameAs': ['https://www.linkedin.com/in/donnyrs/', 'https://www.upwork.com/freelancers/donnyrs',
               'https://dribbble.com/Donny_Ridwan', 'https://www.figma.com/@donnyridwan'],
    'alumniOf': {'@type': 'CollegeOrUniversity', 'name': 'Diponegoro University'},
    'knowsAbout': ['Design engineering', 'UI/UX design', 'Product design', 'Design systems', 'Figma', 'Prototyping',
                   'Front-end development', 'Conversion rate optimization', 'WordPress', 'Shopify', 'Web accessibility'],
    'address': {'@type': 'PostalAddress', 'addressCountry': 'ID'},
}
CHAR_STYLE = ('display:inline-block;opacity:0.001;transform:translateX(0px) translateY(10px) '
              'scale(1) rotate(0deg) skewX(0deg) skewY(0deg)')

# old slug -> (new slug, title, card category, client, year, industry, result, description)
PROJECTS = {
    'arcveil-brand-identity': ('saas-platform-redesign', 'SaaS Platform: End-to-End UX Redesign', 'SaaS / Product Design',
        'Gandaria Studio', '2024 – Present', 'SaaS', '+20% user retention',
        'An end-to-end UX redesign of a SaaS platform. I found where users got stuck, reworked the core flows, and '
        'prototyped and tested the fixes in Figma before handoff, which lifted user retention by 20% and task completion by 15%.'),
    'lumio-product-design': ('fintech-mobile-app', 'Fintech Mobile App: Design & Prototyping', 'Fintech / Mobile App',
        'Gandaria Studio', '2024 – Present', 'Fintech', '+30% app downloads',
        'Designed and prototyped a fintech mobile app, then iterated on it with user feedback. Each round of changes '
        'removed friction from the experience, and the feedback-driven iterations drove a 30% increase in downloads.'),
    'vela-brand-identity': ('event-tracking-app', 'Event Tracking App: F1 Event & Hajj 2025', 'Events / Mobile App',
        'Tappifyd, Jeddah', '2024 – 2026', 'Events & Operations', 'Used at Hajj 2025',
        'Led product design of a participant-tracking app for an F1-related event, which was later used during Hajj 2025. '
        'I turned complex operational requirements into user flows, wireframes, prototypes and production-ready UI.'),
    'kova-creative-direction': ('ecommerce-conversion', 'E-Commerce: Conversion Rate Optimization', 'E-Commerce / CRO',
        'Gandaria Studio', '2024 – Present', 'E-Commerce', '+25% conversion rate',
        'Worked with engineering and marketing on CRO-focused UX changes for an e-commerce platform: clearer hierarchy, '
        'stronger calls to action and simpler navigation. The result was a 25% increase in conversion rate.'),
    'haux-web-redesign': ('b2b-platform', 'Multi-Sector B2B Platform: MVP Redesign', 'B2B / SaaS',
        'Tappifyd, Jeddah', '2024 – 2026', 'Healthcare, Hospitality & More', 'MVP to multi-sector platform',
        'Redesigned an MVP into a multi-sector B2B platform for hospitals, hotels and other industries, with reusable UI '
        'patterns, components and responsive standards that hold up across very different workflows.'),
}
OLD_TITLES = {'arcveil-brand-identity': 'Arcveil — Brand Identity & Web', 'lumio-product-design': 'Lumio — Product Design & Strategy',
              'vela-brand-identity': 'Vela — Brand Identity & Go-to-Market', 'kova-creative-direction': 'Kova — Creative Direction & Campaign',
              'haux-web-redesign': 'Haux — Web Redesign & Digital Strategy'}
OLD_CATS = {'arcveil-brand-identity': 'SaaS / Technology', 'lumio-product-design': 'Fintech / Finance',
            'vela-brand-identity': 'Health Tech / Wellness', 'kova-creative-direction': 'E-Commerce / Lifestyle'}

# Text shared by all pages: (old text, new text, match by prefix?)
TEXT = [
    ('Godere®', NAME, False),
    ('We craft brands and digital experiences that demand attention.', 'Design Engineer who designs and ships products that convert.', False),
    ("Great design isn't decoration", 'I bridge UI/UX design and front-end code. For 4+ years I have taken SaaS, fintech and e-commerce '
     'products from research and Figma prototypes to live, production-ready interfaces.', True),
    ('From brand transformations to performance-driven', 'Design engineering case studies across SaaS, fintech, e-commerce and\u00a0events: '
     'researched, prototyped, built and shipped with measurable results.', True),
    ('Clients', 'Experience', False),
    ('Trusted by Leading Brands', "Teams I've Worked With", False),
    ('How We Work', 'How I Work', False),
    ('Our process is built for clarity', 'Design engineering closes the gap between design and code. I find where users get stuck, '
     'prototype the fix, then turn it into reusable components and ship it, so what gets designed is what goes live.', True),
    ('Goals, Scope and Direction', 'Find Where Users Drop Off', False),
    ('Project Kickoff', 'UX & CRO Audit', False),
    ('Design and Prototyping Process', 'Design & Prototype in Figma', False),
    ('Design Process', 'Design in Figma', False),
    ('Polish and Quality Control', 'Build, Systemize & Ship', False),
    ('Testing', 'Launch', False),
    ('What We Offer', 'What I Offer', False),
    ('From identity to interface', 'Design engineering for SaaS, fintech and e-commerce teams, from UX research and UI design '
     'to design systems and production-ready websites.', True),
    ('Web Design & Development', 'Website Design & Development', False),
    ('Custom websites built to perform', 'Responsive marketing sites and landing pages designed in Figma and built live on WordPress '
     'or Shopify with AI-assisted development.', True),
    ('Creative Direction', 'Conversion Rate Optimization', False),
    ('Art directing campaigns', 'UX and CRO audits turned into clearer hierarchy, stronger CTAs and simpler navigation.', True),
    ('Brand Identity', 'UI/UX & Product Design', False),
    ('Logos, typography, colour systems', 'User flows, wireframes, prototypes and high-fidelity UI for SaaS, B2B platforms and apps.', True),
    ('Strategy & Concepts', 'Design Systems & Components', False),
    ('We define your positioning', 'Reusable components, variants and tokens that keep the UI consistent and make design-to-code handoff faster.', True),
    ('Digital Product Design', 'SEO & Web Accessibility', False),
    ('UI/UX design for SaaS, apps, and dashboards', 'SEO-aware, mobile-first layouts built to WCAG standards and checked with '
     'responsive QA.', True),
    ('About Us', 'About Me', False),
    ('Built on Craft. Driven by Impact.', 'Design Engineer: Where Design Meets Code.', False),
    ('We are a boutique creative studio', "I'm Donny Ridwan Setiawan, a Design Engineer from Indonesia with a Computer Engineering degree "
     'from Diponegoro University. I design interfaces, build the design systems behind them and ship them to production, '
     'working remotely with teams in Indonesia, the Philippines, Australia, Saudi Arabia and the UAE.', True),
    ('Testimonials', 'Highlights', False),
    ('Words From Our Clients', 'Results & Recognition', False),
    ('We measure success by the impact', 'A few numbers I am proud of, from freelance work on Upwork to design shots that '
     'brought in international clients.', True),
    ('Liam Carter', 'Upwork', False),
    ('Head of Product, Arcveil', 'Top Rated · 100% Job Success', False),
    ('They asked the right questions', '60+ contracts and 1,200+ hours delivered across website design, landing pages, SaaS, '
     'e-commerce, mobile app and CRO projects.', True),
    ('Sofia Reyes', 'Dribbble', False),
    ('Founder & CEO, Lumio', 'Aksantara Digital', False),
    ('Our new website has completely changed', 'A Dribbble shot that reached 20,000 impressions and 150 likes, bringing inbound '
     'inquiries from international clients.', True),
    ('Have a project in mind', "Looking for a Design Engineer to turn a design into a live product, or to fix a product that "
     "isn't converting? Drop me a line and tell me what you're building.", True),
    ('hello@godere.com', EMAIL, False),
    ('X (Twitter)', 'LinkedIn', False),
    ('Godera® - All rights reserved.', '© 2026 Donny Ridwan Setiawan. All rights reserved.', False),
    ('Live Preview', "Let's Talk", False),
    # generated section pages (tools/customize.py)
    ('Selected work that demands attention.', 'Design engineering work with measurable results.', False),
    ('Services built for brands that want to grow.', 'From Figma to production, without the gap.', False),
    ('A boutique studio for brand and digital design.', 'Design Engineer, from UI/UX to front-end.', False),
    ("Let's build something people remember.", "Let's design and ship your next product.", False),
]
for old, (_, title, cat, *_r) in PROJECTS.items():
    TEXT.append((OLD_TITLES[old], title, False))
    if old in OLD_CATS:
        TEXT.append((OLD_CATS[old], cat, False))
# Teams I've Worked With: logo files in site/logos/ (exported from the Figma components "Logo / ...")
CLIENT_LOGOS = [('Gandaria Studio', 'gandaria-studio.png'), ('Upwork', 'upwork.svg'), ('Tappifyd', 'tappifyd.svg'),
                ('Aksantara Digital', 'aksantara-digital.png'), ('Tupai Tech', 'tupai-tech.svg')]
SUBPAGE_TITLES = {'projects.html': 'Projects', 'services.html': 'Services', 'about.html': 'About', 'contact.html': 'Contact'}


def headline(soup, text):
    frag = ' '.join('<span style="white-space:nowrap">' + ''.join(f'<span style="{CHAR_STYLE}">{c}</span>' for c in w) + '</span>'
                    for w in text.split(' '))
    return BeautifulSoup(frag, 'html.parser')


def replace_text(soup, pairs):
    # char-split headlines first (h1 whose joined text matches)
    for h in soup.find_all('h1'):
        if h.find('span'):
            joined = h.get_text()
            for old, new, prefix in pairs:
                if joined == old or (prefix and joined.startswith(old)):
                    h.clear(); h.append(headline(soup, new)); break
    for node in list(soup.find_all(string=True)):
        if node.parent.name in ('style', 'script'):
            continue
        t = node.strip()
        if not t:
            continue
        for old, new, prefix in pairs:
            if t == old or (prefix and t.startswith(old)):
                node.replace_with(node.replace(t, new)); break


SERVICE_ORDER = ['Website Design & Development', 'UI/UX & Product Design', 'Design Systems & Components',
                 'Conversion Rate Optimization', 'SEO & Web Accessibility']


def reorder_services(soup):
    """Put the service cards in SERVICE_ORDER and renumber them 01..05.
    Each card keeps its content and thumbnail; the per-slot container classes stay in place."""
    for w in soup.find_all('div', class_='framer-zx03sv', attrs={'data-framer-name': 'Wrapper'}):
        groups = w.find_all('div', class_='ssr-variant', recursive=False)
        title = lambda g: (g.find('h3') or g).get_text(strip=True)
        if sorted({title(g) for g in groups}) != sorted(SERVICE_ORDER):
            continue
        slots = [g.find(recursive=False).get('class') for g in groups]  # slot classes in original order
        groups.sort(key=lambda g: SERVICE_ORDER.index(title(g)))  # stable: keeps desktop/mobile pairs
        for g in groups:
            g.extract()
        for i, (g, cls) in enumerate(zip(groups, slots)):
            g.find(recursive=False)['class'] = cls
            num = g.find(string=lambda t: t and re.fullmatch(r'\s*0[1-5]\s*', t))
            if num:
                num.replace_with(f'{i // 2 + 1:02d}')
            w.append(g)


def apply(path, extra_pairs=(), depth=0):
    soup = BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')
    up = '../' * depth
    replace_text(soup, list(extra_pairs) + TEXT)
    reorder_services(soup)
    # cache-busting: version our CSS/JS by content hash so browsers never keep a stale copy
    import hashlib, re as _re
    for tag, attr in (('link', 'href'), ('script', 'src')):
        for el in soup.find_all(tag, attrs={attr: True}):
            m = _re.match(r'^((?:\.\./)*)(clone\.css|clone\.js)(\?v=\w+)?$', el[attr])
            if m:
                digest = hashlib.sha1(open(os.path.join(SITE, m.group(2)), 'rb').read()).hexdigest()[:10]
                el[attr] = f'{m.group(1)}{m.group(2)}?v={digest}'
    # nav logo (desktop + phone nav)
    for nav in soup.find_all('nav'):
        for a in nav.find_all('a', attrs={'data-framer-name': 'Logo'}):
            for n in a.find_all(string=lambda x: x and x.strip() in (NAME, 'Godere®')):
                n.replace_with(LOGO)
    # head
    page = os.path.basename(path)
    page_url = SITE_URL + ('' if page == 'index.html' else ('projects/' if depth else '') + page)
    for l in soup.find_all('link', rel='canonical'):
        l['href'] = page_url
    meta_title, meta_desc = PAGE_META.get(page, (None, DESCRIPTION)) if depth == 0 else (None, DESCRIPTION)
    if soup.title:
        t = soup.title.string or ''
        if meta_title:
            soup.title.string = meta_title
        elif ' - Godere®' in t:
            soup.title.string = t.replace(' - Godere®', f' | {NAME}')
    for m in soup.head.find_all('meta'):
        key = m.get('name') or m.get('property')
        if key in ('description', 'og:description', 'twitter:description'): m['content'] = meta_desc
        if key in ('og:title', 'twitter:title'): m['content'] = soup.title.string
        if key == 'og:url': m['content'] = page_url
    # JSON-LD: who this site is about (home page)
    if depth == 0 and page == 'index.html' and not soup.find('script', id='rc-person-schema'):
        tag = soup.new_tag('script', type='application/ld+json', id='rc-person-schema')
        tag.string = json.dumps(PERSON_SCHEMA, ensure_ascii=False)
        soup.head.append(tag)
    # one H1 per page: the big footer name is decorative, keep its look but make it a paragraph
    for footer in soup.find_all('footer'):
        for h in footer.find_all('h1'):
            h.name = 'p'
    # links
    for a in soup.find_all('a', href=True):
        if a.decomposed or a.attrs is None:
            continue
        h = a['href']
        if h == f'mailto:hello@godere.com': a['href'] = f'mailto:{EMAIL}'
        elif h.startswith('https://x.com'): a['href'] = LINKEDIN; a['target'] = '_blank'; a['rel'] = 'noopener'
        elif h.startswith('https://dribbble.com'):
            a['href'] = f'mailto:{EMAIL}'; a.attrs.pop('target', None)
            for n in a.find_all(string=lambda x: x and x.strip() == 'Dribbble'): n.replace_with('Email')
        elif h.startswith('https://instagram.com'):
            a.decompose(); continue
        elif h == 'https://framer.com/@zain' and "Let's Talk" in a.get_text(): a['href'] = f'{up}contact.html'; a.attrs.pop('target', None)
        for old, (new, *_r) in PROJECTS.items():
            if old in a['href']: a['href'] = a['href'].replace(old, new)
    for el in soup.find_all(attrs={'data-framer-hydrate-v2': True}):
        del el['data-framer-hydrate-v2']   # Framer runtime metadata (unused, names template routes)
    # SVG symbols the Framer runtime normally injects (section-label arrow, stars, play button)
    if not soup.find(id='rc-svg-symbols'):
        sym = open(os.path.join(ROOT, 'tools', 'svg-symbols.html'), encoding='utf-8').read().split('\n', 1)[1]
        soup.body.insert(0, BeautifulSoup(sym, 'html.parser'))
    # leftover hidden Framer badge
    for a in soup.select('a.__framer-badge'):
        (a.find_parent('div', id='__framer-badge-container') or a).decompose()
    # client logos (Figma: 5 white tiles with the company logos)
    for grid in {w.parent for w in soup.find_all('div', attrs={'data-framer-name': 'Logo Wrapper'})}:
        grid['class'] = [c for c in grid.get('class', []) if c != 'rc-logos'] + ['rc-logos']
        for i, wrap in enumerate(grid.find_all('div', attrs={'data-framer-name': 'Logo Wrapper'}, recursive=False)):
            if i >= len(CLIENT_LOGOS):
                wrap.decompose(); continue
            name, file = CLIENT_LOGOS[i]
            slug = file.rsplit('.', 1)[0]
            wrap.clear()
            wrap['class'] = [c for c in wrap.get('class', []) if c not in ('rc-logo-text', 'rc-logo')] + ['rc-logo', f'rc-logo--{slug}']
            wrap.append(soup.new_tag('img', src=f'{up}logos/{file}', alt=name, loading='lazy', decoding='async'))
    # highlight quotes: the template indents them with spaces (room for a quote mark that is gone)
    for h in soup.select('.framer-a1vquh h4'):
        first = next(h.strings, None)
        if first and first != first.lstrip():
            first.replace_with(first.lstrip())
    # page hook for page-specific CSS (Figma layouts differ per page)
    if soup.body:
        name = 'detail' if depth else os.path.basename(path).rsplit('.', 1)[0]
        soup.body['class'] = [c for c in soup.body.get('class', []) if not c.startswith('rc-page-')] + [f'rc-page-{name}']
    # highlights cards: monogram instead of stock portraits; no star rating on the Dribbble card
    for card in soup.find_all('div', attrs={'data-framer-name': 'Avatar'}):
        comp = card.find_parent('div', class_='framer-EeCDC')
        name_el = comp.find(class_='framer-1ip446m') if comp else None
        letter = 'U' if name_el and 'Upwork' in name_el.get_text() else 'D'
        card.clear(); card['class'] = [c for c in card.get('class', []) if c != 'rc-monogram'] + ['rc-monogram']
        span = soup.new_tag('span'); span.string = letter; card.append(span)
        if letter == 'D' and comp:
            stars = comp.find('div', attrs={'data-framer-name': 'Stars'})
            if stars and 'rc-hidden' not in stars.get('class', []): stars['class'] = stars.get('class', []) + ['rc-hidden']
    open(path, 'w', encoding='utf-8').write(str(soup))


for page in ['index.html', *SUBPAGE_TITLES]:
    apply(os.path.join(SITE, page))

pdir = os.path.join(SITE, 'projects')
for old, (new, title, cat, client, year, industry, result, desc) in PROJECTS.items():
    src, dst = os.path.join(pdir, f'{old}.html'), os.path.join(pdir, f'{new}.html')
    if os.path.exists(src):
        os.replace(src, dst)
    soup = BeautifulSoup(open(dst, encoding='utf-8').read(), 'html.parser')
    ps = [p for p in soup.find_all('p')]
    labels = [p.get_text() for p in ps]
    if 'Timeline' in labels or 'Result' in labels:
        i = labels.index('Client')
        for j, val in zip(range(i, i + 8), ['Client', client, 'Year', year, 'Industry', industry, 'Result', result]):
            ps[j].string = val
    long_p = [p for p in ps if len(p.get_text()) > 80 and p.get_text() not in (desc,)]
    for p in long_p[:1]:
        if not p.get_text().startswith(('Senior UI/UX',)):
            p.string = desc
    soup.title.string = f'{title} | {NAME}'
    open(dst, 'w', encoding='utf-8').write(str(soup))
    apply(dst, depth=1)
print('content applied')

# ---- About page: work experience list (CV "Experience" + "Education") ----------
EXPERIENCE = [
    ('Gandaria Studio', 'Senior Product Designer (Part-time)', 'Semarang, Indonesia', 'Feb 2024 – Present', [
        'Led an end-to-end UX redesign of a SaaS platform, lifting user retention by 20% and task completion by 15%.',
        "Raised an e-commerce platform's conversion rate by 25% through CRO-focused UX changes.",
        'Built a scalable Figma design system and shipped 5 WordPress/Shopify websites from Figma to launch.']),
    ('Upwork', 'Freelance UI/UX & Website Designer', 'Remote', 'May 2024 – Present', [
        'Top Rated with a 100% Job Success Score across 60+ contracts and 1,200+ hours.',
        'Designed conversion-focused landing pages and marketing websites for e-commerce and DTC brands.',
        'Ran UX and CRO audits, turning findings on hierarchy, messaging and CTAs into design fixes.']),
    ('Tappifyd', 'UI/UX Designer (Part-time)', 'Jeddah, Saudi Arabia', 'Dec 2024 – Jun 2026', [
        'Led product design of an event participant-tracking app for an F1-related event, later used during Hajj 2025.',
        'Designed a food-ordering app for the Middle East market, used by several restaurants in the UAE.',
        'Redesigned an MVP into a multi-sector B2B platform for hospitals, hotels and other industries.']),
    ('Aksantara Digital', 'UI/UX Designer (Internship)', 'Semarang, Indonesia', 'Oct 2023 – Mar 2024', [
        'Published a Dribbble shot that reached 20,000 impressions and 150 likes, drawing international inquiries.',
        'Designed mobile and web interfaces for 5+ client pitch decks.',
        'Designed UI/UX for a fashion marketplace with 100+ listings, improving product discovery.']),
    ('Tupai Tech', 'UI Designer (Internship)', 'Surakarta, Indonesia', 'Jul 2022 – Sep 2022', [
        'Redesigned an ERP dashboard website, driving +30% engagement, +25% inquiries and +15% conversions.',
        'Applied CRO and WCAG accessibility practices, improving UX by 25%.']),
]
EDUCATION = ('Diponegoro University', 'Bachelor of Engineering, Computer Engineering', 'GPA 3.79 / 4.00', 'Aug 2020 – Apr 2024')
APPEAR = 'will-change:transform;opacity:0;transform:translateY(10px)'


def esc(t):
    return t.replace('&', '&amp;').replace('<', '&lt;')


def exp_card(company, role, place, dates, bullets=(), tag=None):
    items = ''.join(f'<li>{esc(b)}</li>' for b in bullets)
    return (f'<article class="rc-exp-card" style="{APPEAR}">'
            f'<div class="rc-exp-head"><h3 class="rc-exp-company">{esc(company)}</h3><p class="rc-exp-dates">{esc(dates)}</p></div>'
            f'<div class="rc-exp-sub"><p class="rc-exp-role">{esc(role)}</p><p class="rc-exp-place">{esc(place)}</p></div>'
            + (f'<ul class="rc-exp-points">{items}</ul>' if items else '')
            + (f'<p class="rc-exp-tag">{esc(tag)}</p>' if tag else '') + '</article>')


def add_experience(path):
    soup = BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')
    if soup.find(id='experience'):
        return
    about = soup.find('section', id='about')
    sec = BeautifulSoup(str(about), 'html.parser').section
    sec['id'] = 'experience'; sec['data-framer-name'] = 'Experience'
    sec.find('p', string='About Me').string = 'Career'
    sec.find('h2').string = 'Work Experience'
    sec.find('p', class_='framer-styles-preset-1qrdxb7').string = (
        '4+ years designing and shipping SaaS, fintech, e-commerce and B2B products across studio, freelance and international remote roles.')
    wrap = sec.find('div', class_='framer-1qmbych')
    wrap.clear(); wrap['class'] = wrap.get('class', []) + ['rc-exp-list']; wrap['data-framer-name'] = 'Experience List'
    cards = ''.join(exp_card(*e) for e in EXPERIENCE)
    cards += '<p class="rc-exp-label">Education</p>' + exp_card(EDUCATION[0], EDUCATION[1], 'Semarang, Indonesia', EDUCATION[3], tag=EDUCATION[2])
    wrap.append(BeautifulSoup(cards, 'html.parser'))
    about.insert_after(sec)
    open(path, 'w', encoding='utf-8').write(str(soup))


add_experience(os.path.join(SITE, 'about.html'))
print('experience added')


def hide_contact_label(path):
    """Contact page: drop the "• Contact" section label (redundant on its own page).
    The label keeps its slot on wide screens so the heading stays aligned with the other pages."""
    soup = BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')
    for content in soup.select('section#contact [data-framer-name="Content"]'):
        for v in content.find_all('div', class_='ssr-variant', recursive=False):
            if v.find(class_='framer-DJpEw'):
                v['class'] = v.get('class', []) + ['rc-hidden-label']
                v['aria-hidden'] = 'true'
    open(path, 'w', encoding='utf-8').write(str(soup))


hide_contact_label(os.path.join(SITE, 'contact.html'))


INTRO_LINK = re.compile(r'\[([^\]]+)\]\(([^)\s]*)\)')


def intro_html(text):
    def link(m):
        label, url = esc(m.group(1)), m.group(2)
        if not url:
            return f'<span class="rc-intro-name">{label}</span>'
        ext = ' target="_blank" rel="noopener"' if url.startswith('http') else ''
        return f'<a href="{esc(url).replace(chr(34), "&quot;")}"{ext}>{label}</a>'
    paras = []
    for para in [p.strip() for p in text.split('\n\n') if p.strip()]:
        out, last = [], 0
        for m in INTRO_LINK.finditer(para):
            out.append(esc(para[last:m.start()])); out.append(link(m)); last = m.end()
        out.append(esc(para[last:]))
        paras.append(f'<p class="framer-text framer-styles-preset-1qrdxb7" dir="auto">{"".join(out)}</p>')
    return f'<div class="rc-intro" data-framer-name="Intro">{"".join(paras)}</div>'


def add_intro(path):
    """Experience intro (content/intro.json) at the bottom of the hero, in place of the short bio, above Let's Talk."""
    text = json.load(open(os.path.join(ROOT, 'content', 'intro.json'), encoding='utf-8'))['text']
    soup = BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')
    for hero in soup.select('section.rc-hero'):
        for old in hero.select('.rc-intro'):
            old.decompose()
        bio = hero.select_one('.framer-166dwyr .framer-1mouxvy')
        if bio:
            bio.replace_with(BeautifulSoup(intro_html(text), 'html.parser'))
    open(path, 'w', encoding='utf-8').write(str(soup))


for _page in ('index.html', 'projects.html', 'services.html', 'about.html', 'contact.html'):
    add_intro(os.path.join(SITE, _page))
