import { readFile, writeFile } from 'node:fs/promises';

const pages = {
  'index.html': 'home',
  'research.html': 'research',
  'building.html': 'building',
  'writing.html': 'writing',
  'podcast.html': 'podcast',
  'about.html': 'about',
};

const brand = (await readFile('partials/brand.html', 'utf8')).trim();
const homeNav = (await readFile('partials/home-nav.html', 'utf8')).trim();
const navTemplate = await readFile('partials/site-nav.html', 'utf8');
const footer = (await readFile('partials/site-footer.html', 'utf8')).trim();

function renderNav(activePage) {
  if (activePage === 'home') return homeNav;
  return navTemplate.trim().replace(/{{ACTIVE_([A-Z]+)}}/g, (_, page) => (
    page.toLowerCase() === activePage ? ' class="active" aria-current="page"' : ''
  ));
}

function replaceBlock(html, name, fallbackPattern, replacement) {
  const markedPattern = new RegExp(`<!-- ${name}:START -->[\\s\\S]*?<!-- ${name}:END -->`);
  if (markedPattern.test(html)) return html.replace(markedPattern, replacement);
  if (fallbackPattern?.test(html)) return html.replace(fallbackPattern, replacement);
  throw new Error(`Could not find ${name} block`);
}

// Keep direct page URLs and the scrollable homepage in sync without a client-side fetch.
async function homeChapters() {
  const chapters = [];
  for (const name of ['research', 'building', 'podcast', 'writing']) {
    const source = await readFile(name + '.html', 'utf8');
    const body = source.match(/<main[^>]*>\s*([\s\S]*?)\s*<\/main>/)?.[1];
    if (!body) throw new Error('Missing main content in ' + name);
    const content = body
      .replace(/<(\/?)h2>/g, '<$1h3>')
      .replace('<h1>', '<h2 id="' + name + '-title">').replace('</h1>', '</h2>')
      .replace(/<(ellipse|path) /g, '<$1 pathLength="1" ')
      .replace('href="index.html#map"', 'href="#map"')
      .replaceAll('href="about.html#contact"', 'href="#contact"');
    chapters.push('    <section class="chapter page-' + name + '" id="' + name +
      '" aria-labelledby="' + name + '-title">\n      ' + content.replace(/\n(?=.)/g, '\n  ') + '\n    </section>');
  }
  const about = await readFile('about.html', 'utf8');
  const contact = about.match(/<section class="contact"[^>]*>[\s\S]*?<\/section>/)?.[0];
  if (!contact) throw new Error('Missing About contact section');
  // Echo the opening question on the homepage while sharing About's contact actions.
  const closing = contact.replace(/<h2 id="contact-title">.*?<\/h2>/,
    '<h2 id="contact-title">What makes <span>a better future?</span> <em>Let’s figure <span>it out together.</span></em></h2>');
  return ['<!-- CHAPTERS:START -->', ...chapters, '    ' + closing, '    <!-- CHAPTERS:END -->'].join('\n');
}

for (const [file, activePage] of Object.entries(pages)) {
  let html = await readFile(file, 'utf8');
  html = replaceBlock(html, 'BRAND', null, brand);
  html = replaceBlock(html, 'SITE-NAV', /<nav class="site-nav"[\s\S]*?<\/nav>/, renderNav(activePage));
  if (activePage === 'home') {
    html = replaceBlock(html, 'CHAPTERS', null, await homeChapters());
  }
  html = replaceBlock(html, 'SITE-FOOTER', /<footer class="site-footer"[\s\S]*?<\/footer>/, footer);
  await writeFile(file, html);
}

console.log(`Synchronized branding, navigation and footer across ${Object.keys(pages).length} pages.`);
