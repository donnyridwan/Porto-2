"""One-off: seed content/ (the CMS data) from the project pages currently generated in site/.

Run once after build.py/customize.py/content.py. Never overwrites existing content files.
"""
import json, os
from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE, CONTENT = os.path.join(ROOT, 'site'), os.path.join(ROOT, 'content')
ORDER = ['saas-platform-redesign', 'fintech-mobile-app', 'event-tracking-app', 'ecommerce-conversion', 'b2b-platform']


def soup(path):
    return BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')


home = soup(os.path.join(SITE, 'index.html'))
covers, categories = {}, {}
for a in home.select('section#projects a[href]'):
    slug = a['href'].rsplit('/', 1)[-1].removesuffix('.html')
    img = a.find('img')
    if img and slug not in covers:
        covers[slug] = img['src']
        ps = a.find_all('p')
        categories[slug] = ps[-1].get_text(strip=True)

projects = []
os.makedirs(os.path.join(CONTENT, 'projects'), exist_ok=True)
for slug in ORDER:
    page = soup(os.path.join(SITE, 'projects', f'{slug}.html'))
    rows = {}
    for row in page.find(attrs={'data-framer-name': 'Details'}).find_all('div', recursive=False):
        ps = row.find_all('p')
        if len(ps) == 2:
            rows[ps[0].get_text(strip=True)] = ps[1].get_text(strip=True)
    summary = page.find('div', class_='framer-10v64ni').get_text(' ', strip=True)
    visuals = []
    for img in page.find(attrs={'data-framer-name': 'Visuals'}).find_all('img'):
        src = img['src'].removeprefix('../')
        if src not in visuals:
            visuals.append(src)
    title = page.find('h1').get_text()
    projects.append({
        'slug': slug, 'title': title,
        'category': categories.get(slug, rows.get('Industry', '')),
        'client': rows.get('Client', ''), 'year': rows.get('Year', ''),
        'industry': rows.get('Industry', ''), 'result': rows.get('Result', ''),
        'summary': summary,
        'cover': covers.get(slug, visuals[0] if visuals else ''),
        'featured': slug in covers,
    })
    body_path = os.path.join(CONTENT, 'projects', f'{slug}.json')
    if not os.path.exists(body_path):
        blocks = [{'type': 'image', 'props': {'url': u, 'caption': '', 'name': ''}} for u in visuals]
        json.dump(blocks, open(body_path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

index_path = os.path.join(CONTENT, 'projects.json')
if not os.path.exists(index_path):
    json.dump({'projects': projects}, open(index_path, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
print(json.dumps(projects, indent=1, ensure_ascii=False)[:1500])
