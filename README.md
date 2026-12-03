# Donny Ridwan, Design Engineer portfolio

Live: https://donnyridwan.github.io/Porto-2/

An [Astro](https://astro.build) site (static output) with a small CMS for the project case studies.
The layout is based on the Godere Framer template by Zain Malik (credited in the footer); the design source of truth is the
Figma file *QkCQeCyldIkmgzF2jcWHRd* (page "Website": Desktop 1440 + Mobile 390).

## Run

```sh
npm install
npm run dev            # http://localhost:4321/Porto-2/
npm run build          # static site in dist/
npm run build:admin    # CMS admin into public/admin (built in CI; not committed)
```

## Layout

| Path | What |
| --- | --- |
| `src/data/site.ts` | All site copy: page titles/descriptions/headlines, hero intro, section texts, teams, process, services, experience, highlights, footer, Person schema |
| `src/pages/` | `index`, `projects`, `services`, `about`, `contact`, `projects/[slug]` (one page per CMS project) |
| `src/components/` | One component per section (`Projects`, `Teams`, `Process`, `Services`, `About`, `Experience`, `Highlights`, `Contact`), plus `Nav`, `Footer`, `Headline`, `Intro`, … |
| `src/styles/global.css` | Design tokens and all styles. Breakpoints: phone < 810, tablet 810–1199, desktop ≥ 1200, wide ≥ 1440 (section label beside the heading) |
| `src/scripts/site.ts` | [Motion](https://motion.dev) animations, [Lenis](https://lenis.darkroom.engineering) smooth scrolling, mobile menu |
| `src/lib/projects.ts` | Reads the CMS content and cleans the editor HTML for the site |
| `content/` | CMS content: `projects.json` + `projects/<slug>.json` (editor blocks) / `.html` (rendered body) |
| `public/` | Static files copied as-is: `assets/` (images + size variants used for `srcset`), `logos/`, `uploads/` (CMS uploads) |
| `admin/` | The CMS (Vite + React + BlockNote) |
| `cms/auth.json` | Encrypted CMS login (created by the admin; not part of the published site) |
| `tools/` | `figma-export*.cjs` (snapshot pages/admin for Figma's html_to_figma), `serve.mjs` (static file server) |

URLs keep the previous shape (`projects.html`, `projects/<slug>.html`) via `build.format: 'file'`.

## Motion

Calm and short: the headline sharpens in per character on load, then the panel copy rises in; on scroll every
`[data-reveal]` block rises 24px while fading in, staggered when several enter together; project photos settle from a
slight zoom. Hover: photos ease in (1.04), logo tiles lift 2px, the two halves of a "How I Work" card join into one.
Visitors with *reduce motion* get no animation.

## CMS (admin)

Open **https://donnyridwan.github.io/Porto-2/admin/** and sign in with your username and password.

* **First time:** the admin asks for a fine-grained GitHub token (repository *Porto-2* only, permission
  *Contents: Read and write*, optional *Actions: Read-only* for the publish status) and lets you choose a username and
  password. The token is stored encrypted with that password (PBKDF2-SHA256 600k → AES-256-GCM) in `cms/auth.json`.
* **Editing:** sidebar with all projects (drag to reorder, ⋯ to delete, ＋ to add), cover image, title, properties
  (category, client, year, industry, result, summary, show on Home, URL) and a Notion-style block editor (BlockNote).
  Uploads go to `public/uploads/`. Changes stay a draft in the browser until you press **Publish**.
* **Publish:** one commit to `main`; `.github/workflows/publish.yml` builds the site and deploys it to `gh-pages`
  (live in ~1–2 minutes).

Local testing without GitHub: `node admin/mock-github.mjs <copy-of-repo> 4010` and open the admin with
`?api=http://127.0.0.1:4010&raw=http://127.0.0.1:4010/raw` (token `test-token`). `CONTENT_DIR=<dir> npm run build`
builds the site from another content folder.

## Deploy

* `main` → `.github/workflows/publish.yml` → `gh-pages` root (https://donnyridwan.github.io/Porto-2/).
* `astro` (while it is being reviewed) → `.github/workflows/preview.yml` → `gh-pages/preview/`
  (https://donnyridwan.github.io/Porto-2/preview/, noindex; its CMS edits the `astro` branch).

## Figma

`node tools/figma-export.cjs http://localhost:4321/Porto-2/ about.html 1440 about-1440.html` (with `npm run preview`
running) produces a self-contained HTML snapshot (media queries resolved, fonts and images inlined) for Figma's
`html_to_figma` import. Admin screens: `tools/figma-export-admin.cjs` (see its header).
