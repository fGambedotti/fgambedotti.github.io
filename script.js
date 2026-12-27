/* Federico Gambedotti — shared site interactions */

const SITE = {
  substackUrl: 'https://fedegam.substack.com',
  youtubePlaylistId: 'PLGDbPqtiz-CSSgtcHHPJMgL1gUYAML-Fp',
  podcastData: 'data/podcast.json',
  youtubeFeedProxy: 'https://api.rss2json.com/v1/api.json?rss_url=https://www.youtube.com/feeds/videos.xml?playlist_id=PLGDbPqtiz-CSSgtcHHPJMgL1gUYAML-Fp',
  orbitPortfolioUrl: 'https://orbit-project-tracker.federicogam.chatgpt.site/api/public-portfolio',
  orbitWaitlistUrl: 'https://orbit-project-tracker.federicogam.chatgpt.site/api/public-waitlist',
};

const EPISODE_FALLBACK = [
  {
    "title": "Turning £100 into £10,000 using AI in just 100 days? 🚀💰",
    "pubDate": "2026-12-21T15:55:40+00:00",
    "link": "https://www.youtube.com/watch?v=kYl4CLfqzfI",
    "thumbnail": "https://i.ytimg.com/vi/kYl4CLfqzfI/hqdefault.jpg"
  },
  {
    "title": "Is It Time to Defund the BBC?",
    "pubDate": "2026-12-17T19:04:47+00:00",
    "link": "https://www.youtube.com/watch?v=uHKYs383A1M",
    "thumbnail": "https://i.ytimg.com/vi/uHKYs383A1M/hqdefault.jpg"
  },
  {
    "title": "Bryan Johnson’s Longevity Routine: What Does the Science Say?",
    "pubDate": "2026-12-03T20:21:16+00:00",
    "link": "https://www.youtube.com/watch?v=P19DV6Ue-o0",
    "thumbnail": "https://i.ytimg.com/vi/P19DV6Ue-o0/hqdefault.jpg"
  },
  {
    "title": "Is AI Rotting Our Brains? We Looked at the Research",
    "pubDate": "2026-11-30T18:00:35+00:00",
    "link": "https://www.youtube.com/watch?v=GsOFIiDL7bQ",
    "thumbnail": "https://i.ytimg.com/vi/GsOFIiDL7bQ/hqdefault.jpg"
  },
  {
    "title": "We Built 4 Games With AI in 24 Hours. Were Any Actually Good?",
    "pubDate": "2026-11-27T17:00:22+00:00",
    "link": "https://www.youtube.com/watch?v=4EO1QDnnR6k",
    "thumbnail": "https://i.ytimg.com/vi/4EO1QDnnR6k/hqdefault.jpg"
  }
];

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getYouTubeId(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.hostname.includes('youtu.be')) return url.pathname.slice(1);
    return url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop() || '';
  } catch {
    return '';
  }
}

function initTheme() {
  const buttons = document.querySelectorAll('.theme-toggle');
  const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('fg-theme', theme); } catch { /* Theme still works when storage is blocked. */ }
    const isDark = theme === 'dark';
    buttons.forEach((button) => {
      button.setAttribute('aria-pressed', String(isDark));
      button.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} theme`);
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--surface').trim();
  };

  applyTheme(document.documentElement.dataset.theme || 'light');
  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
  });
}

// The map, section shortcuts and browser history all use native fragment links.
function initChapters() {
  const nav = document.querySelector('.chapter-nav');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let animateModel;
  function enableModels() {
    if (reduced.matches || animateModel || !window.createPlanetModels) return;
    try {
      animateModel = createPlanetModels(reduced);
    } catch (error) {
      console.warn('Using static planet illustrations', error);
    }
  }
  enableModels();
  reduced.addEventListener('change', enableModels);
  if (!nav) {
    // A standalone page hands its visible planet position to the map on navigation.
    const link = document.querySelector('.planet-return');
    link?.addEventListener('click', event => {
      if (!canZoom(event, reduced)) return;
      const art = link.querySelector('canvas,img');
      const {left, top, width, height} = art.getBoundingClientRect();
      const id = location.pathname.split('/').pop().replace(/\.html$/, '');
      try {
        sessionStorage.setItem('planet-return', JSON.stringify({id, left, top, width, height, time:Date.now()}));
      } catch { /* The ordinary link still opens the map. */ }
    });
    return;
  }

  const sections = [...nav.querySelectorAll('a')].map(link => {
    const section = document.getElementById(link.hash.slice(1));
    return {link, section, art: section.querySelector('.orbit-art')};
  });
  const map = sections[0].section;
  let frame = 0;
  let current;

  function update() {
    frame = 0;
    const height = window.innerHeight;
    const barHeight = nav.offsetHeight;
    const marker = barHeight + Math.min(height * .24, 170);
    const atEnd = window.scrollY + height >= document.documentElement.scrollHeight - 2;
    let active = sections[0].link;
    const positions = sections.map(({section, art}) => ({
      top: section.getBoundingClientRect().top,
      bounds: art?.getBoundingClientRect()
    }));

    for (const [i, {link, section, art}] of sections.entries()) {
      const {top, bounds} = positions[i];
      if (top <= marker) active = link;
      if (!art || bounds.top > height || bounds.bottom < 0) continue;
      section.classList.add('entered');
      if (reduced.matches) continue;
      // Only move the illustration, never the copy or interactive targets.
      const offset = (bounds.top * 2 + bounds.height - height) / (height + bounds.height);
      const turn = offset * (i % 2 ? 1 : -1);
      // Grow gently into place, then stay full-size while the heading is in view.
      const approach = Math.max(0, (bounds.top - height * .32) / (height * .68));
      art.style.setProperty('--scale', (1 - .24 * approach ** 2).toFixed(3));
      art.style.setProperty('--drift', (offset * 13).toFixed(1) + 'px');
      art.style.setProperty('--turn', (turn * 22).toFixed(1) + 'deg');
      art.style.setProperty('--tilt', (-turn * 8).toFixed(1) + 'deg');
    }
    if (!reduced.matches && positions[0].top > -map.offsetHeight) {
      map.style.setProperty('--departure', Math.max(0, -positions[0].top / map.offsetHeight).toFixed(3));
    }
    // On tall screens Writing and Contact can share the same final scroll position.
    if (atEnd) {
      const target = sections.findIndex(({link}) => link.hash === location.hash);
      active = target >= 0 && positions[target].top >= barHeight - 2
        ? sections[target].link
        : sections[sections.length - 1].link;
    }
    if (current !== active) {
      current?.removeAttribute('aria-current');
      active.setAttribute('aria-current', 'location');
      current = active;
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('hashchange', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  reduced.addEventListener('change', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('main'));
  update();
  initPlanetZoom(map, nav, reduced, update, (...args) => animateModel(...args));
}

function canZoom(event, reduced) {
  return !reduced.matches && !event.defaultPrevented && event.button === 0 &&
    !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
}

// The same two camera moves play in opposite directions from the map and back.
function initPlanetZoom(map, nav, reduced, update, animateModel) {
  if (!Element.prototype.animate || !window.DOMMatrixReadOnly) return;
  const root = document.documentElement;
  const back = nav.querySelector('[href="#map"]');
  let flight;
  map.addEventListener('click', navigate);
  back.addEventListener('click', navigate);
  for (const link of document.querySelectorAll('.chapter .planet-return')) {
    link.addEventListener('click', navigate);
  }

  function navigate(event) {
    if (!canZoom(event, reduced)) return;
    const reverse = event.currentTarget !== map;
    // Two sections can be visible at once. Only the arrow follows the highlighted tab.
    const section = event.currentTarget.closest('.chapter');
    const link = event.currentTarget === back ? nav.querySelector('[aria-current]') : event.target.closest('.planet');
    const id = section?.id || link?.hash.slice(1);
    if (id && id !== 'map') travel(id, reverse, event);
  }

  let entry;
  try {
    entry = JSON.parse(sessionStorage.getItem('planet-return'));
    sessionStorage.removeItem('planet-return');
  } catch { /* No position available. */ }
  if (entry && !reduced.matches && location.hash === '#map' && Date.now() - entry.time < 10000 &&
      document.getElementById(entry.id)?.matches('.chapter')) {
    travel(entry.id, true, null, entry);
  }

  async function travel(id, reverse, event, entry) {
    const section = document.getElementById(id);
    const mapArt = map.querySelector('.planet[href="#' + id + '"] :is(canvas,img)');
    const chapterArt = section?.querySelector('.planet-return :is(canvas,img)');
    if (!mapArt || !chapterArt || !mapArt.offsetWidth || !chapterArt.offsetWidth) return;
    const [source, destination] = reverse ? [chapterArt, mapArt] : [mapArt, chapterArt];
    const target = reverse ? map : section;
    const hash = '#' + target.id;

    event?.preventDefault();
    flight?.abort();
    const controller = new AbortController();
    flight = controller;
    const {signal} = controller;
    const cancel = () => controller.abort();
    const cover = document.createElement('div');
    cover.className = 'planet-zoom';
    cover.setAttribute('aria-hidden', 'true');
    const planet = cover.appendChild(source.cloneNode());
    planet.removeAttribute('class');
    const animations = [];
    let finishModel;
    const play = (element, frames, duration, easing) => {
      const animation = element.animate(frames, {duration, easing, fill:'forwards'});
      animations.push(animation);
      return animation;
    };

    // Match the live rotation, hover scale and scroll drift at both ends.
    const size = Math.min(innerWidth * .72, innerHeight * .63, 560);
    const pose = image => {
      const rect = image.getBoundingClientRect();
      const style = getComputedStyle(image);
      const matrix = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
      const angle = (parseFloat(style.rotate) || 0) + Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
      const scale = parseFloat(style.width) * Math.hypot(matrix.a, matrix.b) / size;
      return `translate(${rect.left + rect.width / 2}px, ${rect.top + rect.height / 2}px) rotate(${angle}deg) scale(${scale})`;
    };
    const cleanup = () => {
      animations.forEach(animation => animation.cancel());
      cover.remove();
      source.classList.remove('in-transit');
      destination.classList.remove('in-transit');
      root.classList.remove('zooming');
      flight = null;
      finishModel?.();
    };
    signal.addEventListener('abort', cleanup, {once:true});
    for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown', 'resize', 'pagehide']) {
      window.addEventListener(type, cancel, {signal, passive:true});
    }
    reduced.addEventListener('change', cancel, {signal});

    try {
      const bounds = map.getBoundingClientRect();
      const point = mapArt.getBoundingClientRect();
      const origin = `${point.left + point.width / 2 - bounds.left}px ${point.top + point.height / 2 - bounds.top}px`;
      const spin = point.left < innerWidth / 2 ? 18 : -18;
      const near = `translate(${root.clientWidth / 2}px, ${innerHeight * .46}px) rotate(${spin}deg) scale(1)`;
      const sand = getComputedStyle(document.body).backgroundColor;
      const tint = getComputedStyle(section).backgroundColor;
      const [from, to] = reverse ? [tint, sand] : [sand, tint];
      const start = entry
        ? `translate(${entry.left + entry.width / 2}px, ${entry.top + entry.height / 2}px) rotate(0deg) scale(${entry.width / size})`
        : pose(source);
      const outOfView = reverse && source.getBoundingClientRect().bottom < nav.offsetHeight;
      const [depart, arrive] = reverse ? [500, 440] : [390, 550];
      planet.style.width = size + 'px';
      planet.style.aspectRatio = getComputedStyle(source).aspectRatio;
      document.body.append(cover);
      root.classList.add('zooming');
      source.classList.add('in-transit');
      destination.classList.add('in-transit');
      if (source instanceof HTMLCanvasElement) {
        finishModel = animateModel(source, planet, reverse, depart + arrive);
      }

      const scales = ['scale(1)', 'scale(1.45)'];
      const header = document.querySelector('.home-nav');
      if (!reverse) play(header, {opacity:[1, 0]}, depart * .45, 'ease-out');
      const zoom = !reverse && play(map, {transformOrigin:[origin, origin], transform:scales}, depart, 'ease-in-out');
      play(cover, {backgroundColor:[entry ? from : 'transparent', from, to], offset:[0, .76, 1]}, depart, 'ease-in-out');
      // When the reader is deep in a list, bring the planet back from just above the viewport.
      const departure = outOfView
        ? {transform:[`translate(${root.clientWidth / 2}px, 0px) scale(.3)`, near], opacity:[0, 1]}
        : {transform:[start, near]};
      await play(planet, departure, depart, 'cubic-bezier(.36,0,.24,1)').finished;
      if (signal.aborted) return;

      if (zoom) zoom.cancel();
      if (!reverse) section.classList.remove('entered');
      if (location.hash !== hash) location.hash = hash;
      target.scrollIntoView({behavior:'instant'});
      update();
      const end = pose(destination);
      if (reverse) {
        play(header, {opacity:[0, 0, 1]}, arrive, 'ease-in');
        play(map, {transformOrigin:[origin, origin], transform:scales.reverse()}, arrive, 'ease-out');
      }
      play(cover, {backgroundColor:[to, 'transparent']}, arrive * .85, 'ease-out');
      await play(planet, {transform:[near, end]}, arrive, 'cubic-bezier(.5,0,.15,1)').finished;
    } catch (error) {
      if (!signal.aborted) {
        console.warn('Planet animation unavailable', error);
        location.hash = hash;
        target.scrollIntoView({behavior:'instant'});
      }
    } finally {
      cancel();
    }
  }
}

function initMobileNav() {
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  const nav = document.querySelector('.site-nav');
  if (!toggle || !links || !nav) return;
  document.documentElement.dataset.navReady = '';
  const compact = window.matchMedia('(max-width: 960px)');

  const close = (restoreFocus = false) => {
    const wasOpen = links.classList.contains('open');
    links.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    if (restoreFocus && wasOpen) toggle.focus();
  };
  close();
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  links.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => close()));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close(true);
  });
  document.addEventListener('click', (event) => {
    if (!nav.contains(event.target)) close();
  });
  document.addEventListener('focusin', (event) => {
    if (!nav.contains(event.target)) close();
  });
  compact.addEventListener('change', () => close());
}

function initSubscribe() {
  document.querySelectorAll('.subscribe-form').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = form.querySelector('input[type="email"]');
      const message = form.querySelector('.sub-message');
      const email = input?.value.trim() || '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (message) message.textContent = 'Please enter a valid email address.';
        input?.focus();
        return;
      }
      window.open(`${SITE.substackUrl}/subscribe?email=${encodeURIComponent(email)}`, '_blank', 'noopener');
      if (message) message.textContent = 'Substack opened in a new tab to confirm your subscription.';
    });
  });
}

function episodeCard(item, heading) {
  const videoId = getYouTubeId(item.link || item.guid);
  const link = item.link || item.url || `https://www.youtube.com/playlist?list=${SITE.youtubePlaylistId}`;
  const image = item.thumbnail || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '');
  const title = escapeHtml(item.title);
  const date = escapeHtml(item.date || formatDate(item.pubDate));

  return `
    <a class="episode-card" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">
      <div class="episode-thumb">
        ${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy">` : ''}
        <span class="episode-play"><i class="ph ph-play" aria-hidden="true"></i></span>
      </div>
      <div class="episode-copy">
        <${heading} class="episode-title">${title}</${heading}>
        <span class="episode-date">${date}</span>
      </div>
    </a>
  `;
}

async function loadPodcastCards() {
  const container = document.getElementById('podcast-cards');
  if (!container) return;
  const limit = Number(container.dataset.limit || 5);
  const heading = container.closest('.chapter') ? 'h4' : 'h3';
  const render = items => items.slice(0, limit).map(item => episodeCard(item, heading)).join('');
  // Lay out the episode list before the browser jumps to Writing or Contact.
  const initial = render(EPISODE_FALLBACK);
  container.innerHTML = initial;

  const loadItems = async (url) => {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Podcast feed unavailable');
    const data = await response.json();
    if (!Array.isArray(data.items) || !data.items.length) throw new Error('No episodes');
    return data.items;
  };

  for (const url of [SITE.podcastData, SITE.youtubeFeedProxy]) {
    try {
      const updated = render(await loadItems(url));
      if (updated !== initial) container.innerHTML = updated;
      return;
    } catch {
      // Keep the built-in list if neither source is available.
    }
  }
}

const PORTFOLIO_STATUSES = ['live', 'beta', 'exploring'];

function safeHttpUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
}

function validPortfolioPayload(payload) {
  if (!payload || payload.version !== 1 || !Array.isArray(payload.projects)) return null;
  const seen = new Set();
  const projects = [];
  for (const item of payload.projects) {
    if (!item || typeof item !== 'object') return null;
    const slug = typeof item.slug === 'string' ? item.slug.trim() : '';
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const description = typeof item.description === 'string' ? item.description.trim() : '';
    const status = item.status;
    const order = Number(item.order);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || seen.has(slug) || !name || !description || !PORTFOLIO_STATUSES.includes(status) || !Number.isFinite(order) || typeof item.waitlistEnabled !== 'boolean') return null;
    const productUrl = item.productUrl ? safeHttpUrl(item.productUrl) : '';
    if (item.productUrl && !productUrl) return null;
    let cta = null;
    if (item.cta != null) {
      if (!item.cta || typeof item.cta.label !== 'string' || !item.cta.label.trim() || !safeHttpUrl(item.cta.url)) return null;
      cta = { label: item.cta.label.trim(), url: safeHttpUrl(item.cta.url) };
    }
    seen.add(slug);
    projects.push({ slug, name, description, status, order, waitlistEnabled: item.waitlistEnabled, productUrl, cta });
  }
  return projects;
}

function waitlistForm(project) {
  const id = `waitlist-${project.slug}`;
  return `
    <form class="waitlist-form" data-product-slug="${escapeHtml(project.slug)}" novalidate>
      <label for="${id}">Email address</label>
      <div class="waitlist-fields">
        <input id="${id}" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>
        <input class="waitlist-honeypot" name="company" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button type="submit" disabled>Join waitlist</button>
      </div>
      <p class="waitlist-message" role="status" aria-live="polite"></p>
    </form>`;
}

function portfolioCard(project) {
  const action = project.status === 'beta' && project.waitlistEnabled
    ? waitlistForm(project)
    : project.cta
      ? `<a class="product-action" href="${escapeHtml(project.cta.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(project.cta.label)} <i class="ph ph-arrow-up-right" aria-hidden="true"></i></a>`
      : '';
  return `<article class="product-card"><div><span class="product-status ${project.status}">${escapeHtml(project.status)}</span><h4>${escapeHtml(project.name)}</h4><p>${escapeHtml(project.description)}</p></div>${action}</article>`;
}

function renderPortfolio(container, projects) {
  const groupCopy = {
    live: ['Live', 'Available now'],
    beta: ['Beta', 'Join the first testers'],
    exploring: ['Exploring', 'Early ideas'],
  };
  container.innerHTML = PORTFOLIO_STATUSES.map((status) => {
    const items = projects.filter((project) => project.status === status).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    if (!items.length) return '';
    const headingId = `products-${status}`;
    return `<section class="product-status-group" aria-labelledby="${headingId}"><div class="product-status-heading"><h3 id="${headingId}">${groupCopy[status][0]}</h3><span>${groupCopy[status][1]}</span></div><div class="product-list">${items.map(portfolioCard).join('')}</div></section>`;
  }).join('');
  initWaitlistForms(container);
}

async function fetchJsonWithTimeout(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('Request failed');
    return await response.json();
  } finally {
    window.clearTimeout(timeout);
  }
}

async function loadPublicPortfolio() {
  const container = document.getElementById('product-portfolio');
  if (!container) return;
  const endpoint = container.dataset.endpoint || SITE.orbitPortfolioUrl;
  const fallback = container.dataset.fallback || 'data/public-portfolio-fallback.json';
  for (const source of [endpoint, fallback]) {
    try {
      const projects = validPortfolioPayload(await fetchJsonWithTimeout(source));
      if (!projects || !projects.length) continue;
      renderPortfolio(container, projects);
      return;
    } catch {
      // The checked-in HTML remains the final no-network fallback.
    }
  }
  initWaitlistForms(container);
}

function initWaitlistForms(root = document) {
  root.querySelectorAll('.waitlist-form:not([data-ready])').forEach((form) => {
    form.dataset.ready = 'true';
    const email = form.querySelector('input[name="email"]');
    const company = form.querySelector('input[name="company"]');
    const button = form.querySelector('button[type="submit"]');
    const message = form.querySelector('.waitlist-message');
    const update = () => { button.disabled = !email.validity.valid || !email.value.trim(); };
    email.addEventListener('input', update);
    update();
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!email.validity.valid || !email.value.trim()) {
        message.textContent = 'Please enter a valid email address.';
        email.focus();
        return;
      }
      button.disabled = true;
      button.textContent = 'Joining…';
      message.className = 'waitlist-message';
      message.textContent = '';
      try {
        const response = await fetch(SITE.orbitWaitlistUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productSlug: form.dataset.productSlug, email: email.value, referralSource: 'building-page', company: company.value }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) throw new Error('Waitlist unavailable');
        message.classList.add('success');
        message.textContent = data.message || "You're on the waitlist.";
        email.disabled = true;
        button.textContent = 'Joined';
      } catch {
        message.classList.add('error');
        message.textContent = 'The waitlist is temporarily unavailable. Please try again later.';
        button.textContent = 'Join waitlist';
        update();
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initMobileNav();
  initChapters();
  initSubscribe();
  loadPodcastCards();
  loadPublicPortfolio();
});
