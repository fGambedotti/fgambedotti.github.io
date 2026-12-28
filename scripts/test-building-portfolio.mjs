import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const [html, script, fallbackText] = await Promise.all([
  readFile('building.html', 'utf8'),
  readFile('script.js', 'utf8'),
  readFile('data/public-portfolio-fallback.json', 'utf8'),
]);

const context = {
  URL,
  AbortController,
  Headers,
  fetch: async () => { throw new Error('offline'); },
  localStorage: { getItem: () => null, setItem: () => {} },
  matchMedia: () => ({ matches: false }),
  document: { addEventListener: () => {}, querySelectorAll: () => [] },
  window: { setTimeout, clearTimeout, matchMedia: () => ({ matches: false }) },
};
vm.createContext(context);
vm.runInContext(`${script}\nthis.__portfolio = { validPortfolioPayload, renderPortfolio };`, context);

test('Building metadata points to the Building page', () => {
  assert.match(html, /<link rel="canonical" href="https:\/\/fgambedotti\.github\.io\/building\.html">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/fgambedotti\.github\.io\/building\.html">/);
  assert.match(html, /<meta name="twitter:title" content="Building — Federico Gambedotti">/);
});

test('The homepage and Building page share the 1610LAB tagline and catalogue link', async () => {
  const home = await readFile('index.html', 'utf8');
  const tagline = 'New Perspectives. Unlocking the Future.';
  for (const section of [home.match(/<section [^>]*id="building"[^>]*>([\s\S]*?)<\/section>/)[1], html]) {
    assert.ok(section.includes(`<p>${tagline}</p>`));
    assert.ok(section.includes('href="https://1610lab.com/"'));
  }
  for (const name of ['description', 'og:description', 'twitter:description']) {
    assert.ok(html.includes(`"${name}" content="1610LAB — ${tagline}`));
  }
});

test('checked-in portfolio is valid and grouped without an empty Exploring section', () => {
  const projects = context.__portfolio.validPortfolioPayload(JSON.parse(fallbackText));
  assert.equal(projects.length, 4);
  assert.deepEqual(Array.from(projects, (project) => project.status), ['live', 'live', 'beta', 'beta']);
  const container = { innerHTML: '', querySelectorAll: () => [] };
  context.__portfolio.renderPortfolio(container, projects);
  assert.match(container.innerHTML, />Live</);
  assert.match(container.innerHTML, />Beta</);
  assert.doesNotMatch(container.innerHTML, />Exploring</);
  const signalLedger = projects.find((project) => project.slug === 'signal-ledger');
  assert.match(signalLedger.description, /stock-news briefing/i);
  assert.doesNotMatch(signalLedger.description, /crypto|Bitcoin|Ethereum|Solana/i);
});

test('invalid public data is rejected instead of rendered', () => {
  const invalid = JSON.parse(fallbackText);
  invalid.projects[0].status = 'internal';
  invalid.projects[1].productUrl = 'javascript:alert(1)';
  assert.equal(context.__portfolio.validPortfolioPayload(invalid), null);
});

test('Building features only 1610LAB with direct contact and no portfolio feed', () => {
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.match(main.replace(/<[^>]+>/g, ''), /1610LAB/);
  assert.match(main, /class="text-link" href="https:\/\/1610lab\.com\/"[^>]*>Explore my apps and games/);
  assert.match(html, /class="nav-contact" href="about\.html#contact"/);
  assert.doesNotMatch(html, /power[- ]haven|product-portfolio|waitlist-form|Side projects/i);
  assert.deepEqual([...main.matchAll(/<a [^>]*href="([^"]+)"/g)].map(match => match[1]),
    ['https://1610lab.com/', 'index.html#map']);
});

test('dormant portfolio waitlists begin disabled and fabricated voting is gone', () => {
  const container = { innerHTML: '', querySelectorAll: () => [] };
  context.__portfolio.renderPortfolio(container, JSON.parse(fallbackText).projects);
  assert.match(container.innerHTML, /<button type="submit" disabled>Join waitlist<\/button>/);
  assert.doesNotMatch(html + script, /data-goal|votes_|castVote|vote-count/);
});
