# Godere — static reconstruction

Static, script-free reconstruction of https://godere.framer.website (home + 5 project pages), built with the
[Replica](https://github.com/sukirman1901/replica) workflow and measured against the live site.

## Run

```sh
node tools/serve.mjs site 3000      # clean URLs, like the original (/projects/vela-brand-identity)
```

`site/` is plain HTML/CSS/assets and can also be deployed to any static host (links point at `*.html`).

## Layout

| Path | What |
| --- | --- |
| `site/` | The clone: 6 pages, 170 local assets (fonts + AVIF/WebP images), `clone.css`, `clone.js`, `vendor/lenis` |
| `ref/` | Captured server-rendered HTML of the reference |
| `tools/content.py` | CV content (see Content) |
| `tools/customize.py` | Applies the customisations above |
| `tools/build.py` | Rebuilds `site/` from `ref/`: strips Framer runtime scripts and badge, localises every asset (manifest with SHA-256 in `site/assets/manifest.json`) |
| `tools/capture-playwright.cjs` | Playwright adapter writing Replica's `captures.json` evidence contract (Una CLI was not available) |
| `tools/checks-playwright.cjs` | Behaviour checks run against both sites, writing `checks.json` receipts |
| `project.json` | Replica scope: 6 routes × 390/1024/1440 viewports, 4 required checks |
| `runs/run-007/` | Final evidence: screenshots, diffs, `comparison.json`, `report.md` |

## Customisations (on top of the reconstruction)

`tools/customize.py` (run after `tools/build.py`; idempotent, keeps the untouched home page in `tools/index.pristine.html`):

* Home hero images removed; headline sits a little lower (CSS in `site/clone.css`, "Customisations").
* "Trusted by Leading Brands" moved below "Selected Work".
* Nav links open real pages instead of scrolling: `projects.html`, `services.html`, `about.html`, `contact.html`
  (generated from the home layout with their own headline and sections). Also used by project pages and "Let's Talk".
* Mobile hamburger menu works (full-height menu, cross icon), matching the original's behaviour.

## CMS (admin)

Open **https://donnyridwan.github.io/Porto-2/admin/** and sign in with your username and password.

* **First time:** the admin asks for a fine-grained GitHub token (repository *Porto-2* only, permission
  *Contents: Read and write*, optional *Actions: Read-only* for the publish status) and lets you choose a username and
  password. The token is stored encrypted with that password (PBKDF2-SHA256 600k → AES-256-GCM) in `site/cms/auth.json`;
  only someone who knows the password can use it. Forgot the password? Use "Atur ulang" with a token again.
* **Editing:** sidebar with all projects (drag to reorder, ⋯ to delete, ＋ to add), cover image, title, properties
  (category, client, year, industry, result, summary, show on Home, URL) and a Notion-style block editor
  (BlockNote): `/` command menu, drag handles, headings and toggle headings, bullet / numbered / to-do / toggle lists,
  quotes, callouts, code blocks with syntax highlighting, tables (merge cells, colours), images / video / audio / files
  (uploaded to `site/uploads/`), dividers, text colours and highlights, links, emoji (`:`), markdown shortcuts, undo/redo.
  Changes are kept as a draft in the browser until you press **Publish**.
* **Publish:** one commit to `main` with `content/projects.json` and `content/projects/<slug>.json|.html`;
  the GitHub Actions workflow (`.github/workflows/publish.yml`) rebuilds the site and deploys it to `gh-pages`
  (live in ~1–2 minutes).

Source: `admin/` (Vite + React + BlockNote), built into `site/admin/` with `cd admin && npm ci && npx vite build`.
Local testing without GitHub: `node admin/mock-github.mjs <copy-of-repo> 4010` and open the admin with
`?api=http://127.0.0.1:4010&raw=http://127.0.0.1:4010/raw` (token `test-token`).

## Figma

The site design lives as editable layers in Figma (Desktop 1440 + Mobile 390: Home, Projects, Services, About,
Contact, Project Detail). To re-export a page after the site changes:
`node tools/figma-export.cjs http://127.0.0.1:3100/ about.html 1440 about-1440.html` (with `node tools/serve.mjs site 3100`
running) produces a self-contained HTML snapshot — media queries resolved for that width, fonts and images inlined —
that Figma's `html_to_figma` import turns into layers.

CMS admin screens (Figma page *CMS Admin*: login, setup, editor, slash menu; desktop + mobile) are exported with
 against the mock GitHub API (see the header of that file).

## Content

`tools/content.py` (run after `tools/customize.py`) replaces the template copy with Donny Ridwan Setiawan's CV:
hero, projects (5 case studies with new slugs), experience, process, services, about, highlights, contact, footer,
titles/meta/canonical URLs. Only CV facts are used; the template photos remain as placeholders for real project images.
It also restores three SVG icons Framer injects at runtime (`tools/svg-symbols.html`: section-label arrow, stars, play).

Full rebuild: `python3 tools/build.py && python3 tools/customize.py && python3 tools/content.py && python3 tools/cms.py`
(`tools/cms.py` renders `content/` — project pages, cards and Next links — and runs in CI on every publish.)

## Publish

GitHub Pages serves the `gh-pages` branch, which holds a copy of `site/`: https://donnyridwan.github.io/Porto-2/

## What replaces the Framer runtime

* `clone.js`: scroll-triggered appear animations (per-character headline reveal, fade-up blocks, image zoom-out from
  `scale(1.2)`), leaving the same final inline state as Framer; nav-link bracket hover; Lenis smooth scrolling.
* Lenis 1.3.23 (same version the original loads) vendored under `site/vendor/`.

## Fidelity (run-007, Replica report status: MEASURED — no acceptance thresholds were set)

* Coverage 18/18 visual cases, 4/4 behaviour checks PASS on both reference and clone
  (nav hover pulse, anchor scroll to #services, project link navigation, normal-motion headline reveal).
* Perceptual match (pixelmatch 0.1): 99.54–99.93 % per case. Page heights identical in all 18 cases.
* Exact RGBA match: 78.9–99.8 % per case. The remainder is photo rasterisation noise (the reference
  measured against itself gave 99.35 % exact on one page) and the intentionally removed "Made in Framer" badge.

Not reproduced: Framer's client-side page transitions (the clone does normal page loads), the Framer
editor bar and analytics. Contact/"Let's Talk" links behave as on the original (mailto/anchors); there is no backend.

Content, imagery and the "Godere" design belong to the template author (Zain Malik / Framer template) —
make sure you hold a licence before publishing this as your own site.
