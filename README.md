# Donny Ridwan, Design Engineer portfolio

Live: https://www.donnyridwan.my.id/ (Vercel; donnyridwan.my.id redirects to www)

An [Astro](https://astro.build) site rendered on Vercel (`@astrojs/vercel`, `output: 'server'`) with a small CMS for the
project case studies: projects live in Neon Postgres, uploads in Cloudinary.
The layout is based on the Godere Framer template by Zain Malik (credited in the footer); the design source of truth is the
Figma file *QkCQeCyldIkmgzF2jcWHRd* (page "Website": Desktop 1440 + Mobile 390).

## Run

```sh
npm install
npm run dev            # http://localhost:4321/ (needs DATABASE_URL for the CMS data; without it content/ is used)
npm run build          # builds the CMS admin into public/admin, then the site
```

Environment (Vercel project *porto-2*): `DATABASE_URL` (Neon), `CMS_SECRET`, `CLOUDINARY_URL` /
`CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`.

## Layout

| Path | What |
| --- | --- |
| `src/data/site.ts` | All site copy: page titles/descriptions/headlines, hero intro, section texts, teams, process, services, experience, highlights, footer, Person schema, `SITE_URL` |
| `src/pages/` | `index`, `projects`, `services`, `about`, `contact`, `projects/[slug]` (one page per CMS project), `api/cms/*` (CMS API) |
| `src/middleware.ts` | Keeps the old URLs working: `/index.html`, `/projects.html`, … |
| `src/components/` | One component per section (`Projects`, `Teams`, `Process`, `Services`, `About`, `Experience`, `Highlights`, `Contact`), plus `Nav`, `Footer`, `Headline`, `Intro`, … |
| `src/styles/global.css` | Design tokens and all styles. Breakpoints: phone < 810, tablet 810–1199, desktop ≥ 1200, wide ≥ 1440 (section label beside the heading) |
| `src/scripts/site.ts` | [Motion](https://motion.dev) animations, [Lenis](https://lenis.darkroom.engineering) smooth scrolling, mobile menu |
| `src/lib/` | `projects.ts` (reads projects from Neon, falls back to `content/`), `db.ts`, `auth.ts`, `cloudinary.ts`, `paths.ts` |
| `content/` | Earlier file-based project content (fallback when `DATABASE_URL` is not set) |
| `public/` | Static files: `assets/` (images + size variants used for `srcset`), `logos/` |
| `admin/` | The CMS front end (Vite + React + BlockNote), served at `/admin/` |
| `tools/` | `figma-export*.cjs` (snapshot pages/admin for Figma's html_to_figma), `serve.mjs` (static file server) |

## SEO

- `/sitemap.xml` and `/robots.txt` are endpoints (`src/pages/*.ts`): the sitemap lists the pages and every CMS project with its
  last publish date; robots.txt closes `/admin/` and `/api/`, and the whole site on Vercel preview deploys (pages there are `noindex` too).
- Meta and Open Graph tags are set in `src/layouts/Base.astro`. Share images are 1200x630: `public/og/<page>.png` for the main pages
  (regenerate with `node tools/og-images.cjs` after changing a headline or the logo); project pages use their Cloudinary cover,
  cut to 1200x630 JPEG on the fly.

## Motion

Calm and short: the headline sharpens in per character on load, then the panel copy rises in; on scroll every
`[data-reveal]` block rises 24px while fading in, staggered when several enter together; project photos settle from a
slight zoom. Hover: photos ease in (1.04), logo tiles lift 2px, the two halves of a "How I Work" card join into one.
Visitors with *reduce motion* get no animation.

## CMS (admin)

Open **https://www.donnyridwan.my.id/admin/** and sign in with the CMS username and password (stored in the
`cms_users` table). Edit projects with the Notion-style editor; **Publish** writes to Neon and the site shows the
change on the next request (pages are rendered on demand, no rebuild needed).

## Deploy

Vercel deploys every push to `main` (project *porto-2*). GitHub Pages is no longer used.

## Figma

`node tools/figma-export.cjs https://www.donnyridwan.my.id/ about.html 1440 about-1440.html` produces a self-contained HTML snapshot (media queries resolved, fonts and images inlined) for Figma's
`html_to_figma` import. Admin screens: `tools/figma-export-admin.cjs` (see its header).
