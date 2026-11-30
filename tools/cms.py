"""Render the CMS content (content/) into the static site (run after tools/content.py).

- content/projects.json      ordered list of projects (meta for cards + detail pages)
- content/projects/<slug>.html  body exported by the CMS editor (BlockNote, lossy HTML)
- content/projects/<slug>.json  editor blocks (used as a fallback when no .html exists yet)

Writes site/projects/<slug>.html for every project, rebuilds the project cards on index.html
(featured only) and projects.html (all), and removes pages of deleted projects.
"""
import html as htmllib, json, os, re
from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE, CONTENT = os.path.join(ROOT, 'site'), os.path.join(ROOT, 'content')
PROJECT_DIR = os.path.join(SITE, 'projects')
TEMPLATE = os.path.join(PROJECT_DIR, 'saas-platform-redesign.html')  # produced by content.py from the reference
SITE_URL = 'https://donnyridwan.github.io/Porto-2/'
NAME = 'Donny Ridwan'
CHAR_STYLE = ('display:inline-block;opacity:0.001;transform:translateX(0px) translateY(10px) '
              'scale(1) rotate(0deg) skewX(0deg) skewY(0deg)')
LOCAL = re.compile(r'^(uploads|assets)/')


def load(path):
    return BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')


def headline(text):
    words = (''.join(f'<span style="{CHAR_STYLE}">{htmllib.escape(c)}</span>' for c in w) for w in text.split(' '))
    return BeautifulSoup(' '.join(f'<span style="white-space:nowrap">{w}</span>' for w in words), 'html.parser')


def asset(url, prefix):
    return prefix + url if LOCAL.match(url or '') else url


# ---- body rendering -------------------------------------------------------
def inline_html(content):
    if isinstance(content, str):
        return htmllib.escape(content)
    out = []
    for c in content or []:
        if c.get('type') == 'link':
            out.append(f'<a href="{htmllib.escape(c.get("href", ""))}">{inline_html(c.get("content"))}</a>')
            continue
        t, st = htmllib.escape(c.get('text', '')), c.get('styles', {})
        for flag, tag in (('bold', 'strong'), ('italic', 'em'), ('underline', 'u'), ('strike', 's'), ('code', 'code')):
            if st.get(flag):
                t = f'<{tag}>{t}</{tag}>'
        out.append(t)
    return ''.join(out)


def blocks_html(blocks):
    """Minimal renderer for seeded content that has not been saved from the editor yet."""
    out = []
    for b in blocks:
        t, pr = b.get('type'), b.get('props', {})
        if t == 'image' and pr.get('url'):
            cap = pr.get('caption')
            img = f'<img src="{htmllib.escape(pr["url"])}" alt="{htmllib.escape(pr.get("name", ""))}">'
            out.append(f'<figure>{img}<figcaption>{htmllib.escape(cap)}</figcaption></figure>' if cap else img)
        elif t == 'heading':
            lvl = pr.get('level', 2)
            out.append(f'<h{lvl}>{inline_html(b.get("content"))}</h{lvl}>')
        elif t in ('paragraph', None):
            out.append(f'<p>{inline_html(b.get("content"))}</p>')
    return ''.join(out)


def clean_body(raw, prefix):
    s = BeautifulSoup(raw.replace('￼', ''), 'html.parser')
    for bad in s.find_all(['script', 'style', 'iframe', 'object']):
        bad.decompose()
    for img in s.find_all('img'):
        if not img.get('src'):
            (img.find_parent('figure') or img).decompose()
    for el in s.find_all(['img', 'video', 'audio', 'source', 'a']):
        attr = 'href' if el.name == 'a' else 'src'
        if el.get(attr):
            el[attr] = asset(el[attr], prefix)
        for a in ('data-url', 'data-editable', 'classname'):
            el.attrs.pop(a, None)
        if el.name == 'img':
            el['loading'] = 'lazy'; el['decoding'] = 'async'
            if el['src'].startswith(prefix + 'assets/') and not el.get('width'):
                el['class'] = ['rc-crop']  # original template photos keep the site's 5:4 framing
            if el.get('width', '').isdigit():  # image resized in the editor
                el['style'] = f'width:{el["width"]}px'
                del el['width']
        if el.name in ('video', 'audio'):
            el['controls'] = ''; el['preload'] = 'metadata'
            if el.name == 'video':
                el['playsinline'] = ''
        if el.name == 'a' and el.get('data-name'):  # file block
            el['class'] = ['rc-file']; el['download'] = el['data-name']
        if el.name == 'a' and re.match(r'^https?://', el.get('href', '')):
            el['target'] = '_blank'; el['rel'] = 'noopener'
    for d in s.find_all('details'):
        d.attrs.pop('open', None)  # toggles start closed, like Notion
    for f in s.find_all('figure'):
        for a in ('data-url', 'data-caption'):
            f.attrs.pop(a, None)
    # drop empty paragraphs at the very start/end
    while s.contents and getattr(s.contents[-1], 'name', None) == 'p' and not s.contents[-1].get_text(strip=True) and not s.contents[-1].find(['img', 'br']):
        s.contents[-1].extract()
    return str(s)


def body_for(slug, prefix):
    h, j = os.path.join(CONTENT, 'projects', f'{slug}.html'), os.path.join(CONTENT, 'projects', f'{slug}.json')
    raw = open(h, encoding='utf-8').read() if os.path.exists(h) else ''
    if not raw.strip() and os.path.exists(j):
        raw = blocks_html(json.load(open(j, encoding='utf-8')))
    return clean_body(raw, prefix)


# ---- detail pages ----------------------------------------------------------
def set_text(el, text):
    el.clear(); el.append(text)


def meta_description(text, limit=155):
    text = ' '.join(text.split())
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(' ', 1)[0].rstrip(',;:—-')
    return cut + '…'


def render_page(template_html, p, nxt):
    s = BeautifulSoup(template_html, 'html.parser')
    title = f'{p["title"]} | {NAME}'
    url = f'{SITE_URL}projects/{p["slug"]}.html'
    s.title.string = title
    for m in s.head.find_all('meta'):
        key = m.get('name') or m.get('property')
        if key in ('og:title', 'twitter:title'): m['content'] = title
        if key in ('description', 'og:description', 'twitter:description') and p.get('summary'): m['content'] = meta_description(p['summary'])
        if key == 'og:url': m['content'] = url
        if key in ('og:image', 'twitter:image') and p.get('cover'): m['content'] = SITE_URL + p['cover']
    for l in s.find_all('link', rel='canonical'):
        l['href'] = url
    h1 = s.find(attrs={'data-framer-name': 'Title Wrapper'}).find('h1')
    h1.clear(); h1.append(headline(p['title']))
    for row, key in (('Client', 'client'), ('Year', 'year'), ('Industry', 'industry'), ('Timeline', 'result')):
        el = s.find('div', attrs={'data-framer-name': row})
        if el:
            set_text(el.find_all('p')[-1], p.get(key) or 'N/A')
    set_text(s.find('div', class_='framer-10v64ni').find('p'), p.get('summary', ''))
    visuals = s.find(attrs={'data-framer-name': 'Visuals'})
    visuals.clear()
    body = BeautifulSoup(f'<div class="rc-cms">{body_for(p["slug"], "../")}</div>', 'html.parser')
    for i, img in enumerate(body.find_all('img'), 1):  # descriptive alt text for gallery images without one
        if not img.get('alt', '').strip() or img.get('alt') == img.get('data-name'):
            img['alt'] = f'{p["title"]}, image {i}'
    visuals.append(body)
    for a in s.find_all('a', class_='framer-o8hLd'):
        holder = a.find_parent(class_='ssr-variant') or a
        if nxt is None:
            holder.decompose(); continue
        a['href'] = f'./{nxt["slug"]}.html'
        img = a.find('img')
        if img:
            img['src'] = asset(nxt['cover'], '../'); img['alt'] = nxt['title']
            img.attrs.pop('srcset', None); img.attrs.pop('sizes', None)
        set_text(a.find_all('p')[-1], nxt['title'])
    return str(s)


# ---- cards on index / projects ----------------------------------------------
def render_cards(page_path, projects):
    s = load(page_path)
    lst = s.select_one('section#projects .framer-ahh7u')
    if lst is None:
        return
    groups = lst.find_all('div', class_='ssr-variant', recursive=False)
    template = [str(g) for g in groups[:2]]
    for g in groups:
        g.decompose()
    for p in projects:
        for t in template:
            g = BeautifulSoup(t, 'html.parser')
            for a in g.find_all('a', class_='framer-YSbPJ'):
                a['href'] = f'./projects/{p["slug"]}.html'
                img = a.find('img')
                if img:
                    img['src'] = p['cover']; img['alt'] = p['title']
                    img.attrs.pop('srcset', None); img.attrs.pop('sizes', None)
                ps = a.find_all('p')
                set_text(ps[0], p['title'])
                set_text(ps[-1], p.get('category', ''))
            lst.append(g)
    open(page_path, 'w', encoding='utf-8').write(str(s))


def main():
    projects = json.load(open(os.path.join(CONTENT, 'projects.json'), encoding='utf-8'))['projects']
    template_html = open(TEMPLATE, encoding='utf-8').read()
    keep = set()
    for i, p in enumerate(projects):
        nxt = projects[(i + 1) % len(projects)] if len(projects) > 1 else None
        out = os.path.join(PROJECT_DIR, f'{p["slug"]}.html')
        open(out, 'w', encoding='utf-8').write(render_page(template_html, p, nxt))
        keep.add(os.path.basename(out))
    for f in os.listdir(PROJECT_DIR):
        if f.endswith('.html') and f not in keep:
            os.remove(os.path.join(PROJECT_DIR, f))
    render_cards(os.path.join(SITE, 'index.html'), [p for p in projects if p.get('featured', True)])
    render_cards(os.path.join(SITE, 'projects.html'), projects)
    print(f'cms: {len(projects)} projects rendered')


if __name__ == '__main__':
    main()
