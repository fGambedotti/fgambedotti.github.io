# Federico Gambedotti - Personal Website

Static personal website for Federico Gambedotti, published through GitHub Pages at [fgambedotti.github.io](https://fgambedotti.github.io).

The site is intentionally framework-free: HTML, CSS, and vanilla JavaScript only.

## Pages

- `index.html`: Solar Map with illustrated shortcuts to four scrolling sections, followed by direct contact options
- `research.html`: PhD focus, research questions, status, and contact
- `building.html`: 1610LAB and its public catalogue
- `writing.html`: favourite essays and Substack subscription
- `podcast.html`: latest 2Humans episodes and listening platforms
- `about.html`: profile, current focus, and direct call booking and email links

Inter and a subset of Phosphor Icons are served locally with their licences in `assets/fonts/`.

The homepage and standalone sections use `planets.js` to draw four rotating 3D models with one shared WebGL 2 renderer. Hovering tilts a planet and dragging spins it. Clicking or tapping a map planet opens its section. Clicking the section planet or the back arrow reverses the zoom. Vertical touch swipes scroll the page. The original WebP illustrations and links work without WebGL or JavaScript. Reduced motion disables the spins and zooms.

## Local preview

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`.

## Routine maintenance

After changing a partial or any section page, run the sync script below. It updates navigation and footers and rebuilds the four homepage sections from their standalone pages, plus contact from About. Edit the source pages rather than the generated CHAPTERS block. The homepage uses `partials/home-nav.html` and the other pages use `partials/site-nav.html`.

```bash
node scripts/sync-shared.mjs
```

Refresh the locally stored YouTube playlist data:

```bash
node scripts/update-podcast-feed.mjs
```

Check page metadata, duplicate IDs, shared components, and local links:

```bash
node scripts/validate-site.mjs
```

The `Update podcast feed` GitHub Action runs daily and commits `data/podcast.json` only when the playlist changes. The browser loads this local file first, then uses a network feed and a hardcoded list as fallbacks.

### Building portfolio

Building currently features only 1610LAB. Its content is static, with a direct link to https://1610lab.pages.dev/. The previous Orbit integration and fallback data are retained for future use. Leave the portfolio container out of the page to keep that feed inactive.

## Content principles

- Keep the homepage concise and route visitors to the relevant page.
- Label early-stage work honestly.
- Do not claim research outputs, product milestones, or partnerships until they are public.
- Use the terracotta and sand Solar Map palette. The four images in `assets/planets/` connect the homepage to the corresponding sections.

## Deployment

GitHub Pages deploys the repository root from `main`. Pushing to `main` updates the public site after GitHub Pages finishes its build.

## Design continuity

Web Craft reads the local design brief at `.git/web-craft/design.md` before future design changes. It records this website’s identity, selected references and verified decisions without publishing them through GitHub Pages. This local record is not included in a fresh clone; transfer it deliberately when moving the project.
