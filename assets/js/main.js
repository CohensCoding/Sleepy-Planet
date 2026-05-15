/* =====================================================
   Sleepy Planet · 1× Moms Session 1 — Private library
   Search + render

   Search strategy:
   1. Try AI-powered search via /api/search (Groq, free tier).
      Used when the site is deployed and GROQ_API_KEY is set on Vercel.
   2. Fall back to local Fuse.js fuzzy search.
      Used when running from file:// or if the API call fails.
   ===================================================== */

(function () {
  'use strict';

  // ---------- Load data ----------
  if (!window.SP_DATA) {
    console.error('Sleepy Planet: data not loaded. Make sure assets/data/resources.js is included before main.js.');
    return;
  }
  const data       = window.SP_DATA;
  const resources  = data.resources;
  const driveUrl   = data.driveFolderUrl;
  const resourcesById = Object.fromEntries(resources.map(r => [r.id, r]));

  // Update the last-updated stamp in footer
  const lastUp = document.getElementById('last-updated');
  if (lastUp && data.lastUpdated) {
    const d = new Date(data.lastUpdated);
    lastUp.textContent = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  // Update the "Open the source folder" link
  const driveLink = document.getElementById('drive-link');
  if (driveLink && driveUrl && driveUrl !== 'REPLACE_WITH_DRIVE_FOLDER_SHARE_URL') {
    driveLink.href = driveUrl;
  } else if (driveLink) {
    driveLink.textContent = 'Drive folder link not yet configured';
    driveLink.removeAttribute('href');
    driveLink.style.opacity = '0.5';
  }

  // ---------- Resolve URL for a resource ----------
  function resolveUrl(resource) {
    if (resource.type === 'pdf') return resource.url;
    if (resource.url && resource.url !== 'DRIVE_PLACEHOLDER') return resource.url;
    if (driveUrl && driveUrl !== 'REPLACE_WITH_DRIVE_FOLDER_SHARE_URL') return driveUrl;
    return '#';
  }

  // ---------- Card rendering ----------
  const cardTpl = document.getElementById('card-tpl');

  function renderCard(resource) {
    const node = cardTpl.content.cloneNode(true);
    const card = node.querySelector('.card');
    const type = node.querySelector('.card-type');
    const meta = node.querySelector('.card-meta');
    const title = node.querySelector('.card-title');
    const desc = node.querySelector('.card-desc');
    const tags = node.querySelector('.card-tags');
    const open = node.querySelector('.card-open');
    const age = node.querySelector('.card-age');

    type.textContent = resource.type === 'video' ? 'Video' : 'PDF';
    type.dataset.type = resource.type;

    if (resource.type === 'pdf' && resource.pages) {
      meta.textContent = resource.pages + ' pages';
    } else if (resource.author) {
      meta.textContent = resource.author.split('·')[0].trim();
    } else if (resource.track) {
      meta.textContent = '';
    }

    title.textContent = resource.title;
    desc.textContent = resource.description;

    const showTags = (resource.tags || []).slice(0, 4);
    showTags.forEach(t => {
      const span = document.createElement('span');
      span.className = 'card-tag';
      span.textContent = t;
      tags.appendChild(span);
    });

    open.href = resolveUrl(resource);
    if (resource.needsContext) {
      card.classList.add('needs-context');
      open.textContent = 'Open in Drive';
    } else {
      open.textContent = resource.type === 'pdf' ? 'Read →' : 'Watch →';
    }

    age.textContent = resource.ageRange || '';

    return node;
  }

  // ---------- Populate sections ----------
  function fillTrack(track) {
    const containers = document.querySelectorAll(`[data-track="${track}"]`);
    if (!containers.length) return;
    const items = resources
      .filter(r => r.track === track)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    containers.forEach(c => {
      items.forEach(r => c.appendChild(renderCard(r)));
    });
  }
  fillTrack('Dream Lab · intro');
  fillTrack('Dream Lab · main series');
  fillTrack('Dream Lab · alternative methods');
  fillTrack('Dream Lab · bonus');
  fillTrack('Language milestones');
  fillTrack('Videos from class');

  function fillPillar(pillar) {
    const container = document.querySelector(`[data-pillar="${pillar}"]`);
    if (!container) return;
    resources
      .filter(r => r.pillar === pillar)
      .forEach(r => container.appendChild(renderCard(r)));
  }
  fillPillar('feeding');
  fillPillar('couple');

  // ---------- Group directory (home page only) ----------
  function initials(name) {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0].toUpperCase())
      .join('');
  }
  function telHref(n) {
    return 'tel:' + (n || '').replace(/[^0-9+]/g, '');
  }

  const group = data.group;
  if (group && document.getElementById('group-leader')) {
    const L = group.leader;
    const card = document.getElementById('group-leader');
    card.querySelector('.leader-avatar').textContent = initials(L.name);
    card.querySelector('.leader-role').textContent = L.role || 'Group leader';
    card.querySelector('.leader-name').textContent = L.name;
    card.querySelector('.leader-creds').textContent = L.credentials || '';
    const phone = card.querySelector('.leader-phone');
    if (L.phone) { phone.textContent = L.phone; phone.href = telHref(L.phone); }
    else { phone.remove(); }
    const email = card.querySelector('.leader-email');
    if (L.email) { email.textContent = L.email; email.href = 'mailto:' + L.email; }
    else { email.remove(); }
  }

  const momTpl = document.getElementById('mom-tpl');
  const momsGrid = document.getElementById('moms-grid');
  if (group && momTpl && momsGrid && Array.isArray(group.moms)) {
    group.moms.forEach(m => {
      const node = momTpl.content.cloneNode(true);
      node.querySelector('.mom-avatar').textContent = initials(m.momName);
      node.querySelector('.mom-name').textContent = m.momName;
      const babyLine = m.babyName + (m.babyAgeMonths ? ` · ${m.babyAgeMonths} mo` : '');
      node.querySelector('.mom-baby').textContent = babyLine;
      const phone = node.querySelector('.mom-phone');
      phone.textContent = m.phone;
      phone.href = telHref(m.phone);
      momsGrid.appendChild(node);
    });
  }

  // ===================================================
  //  SEARCH
  // ===================================================

  const fuse = new Fuse(resources, {
    includeScore: true,
    threshold: 0.42,
    ignoreLocation: true,
    minMatchCharLength: 2,
    keys: [
      { name: 'title',       weight: 4 },
      { name: 'tags',        weight: 3 },
      { name: 'subtitle',    weight: 2 },
      { name: 'description', weight: 1.5 },
      { name: 'track',       weight: 1 },
      { name: 'pillar',      weight: 0.5 }
    ]
  });

  const PILLAR_LABELS = {
    sleep:   'Sleep',
    feeding: 'Eat',
    play:    'Play',
    couple:  'Couples'
  };

  const searchInput  = document.getElementById('search');
  const searchClear  = document.getElementById('search-clear');
  const resultsSec   = document.getElementById('results-section');
  const resultsList  = document.getElementById('results-list');
  const resultsEmpty = document.getElementById('results-empty');
  const resultsSum   = document.getElementById('results-summary');
  const resultTpl    = document.getElementById('result-tpl');

  // ---------- AI search via /api/search ----------
  // Tracks whether AI is available. We try once on the first real search.
  // If it fails (file:// origin / not deployed / no API key), we fall back
  // to Fuse and stop trying for the rest of the session.
  let aiAvailable = true; // optimistic; flips to false on first failure
  let aiBadgeShown = false;

  function showAiBadge() {
    if (aiBadgeShown) return;
    aiBadgeShown = true;
    const wrap = document.querySelector('.search-wrap');
    if (!wrap) return;
    const badge = document.createElement('span');
    badge.className = 'ai-badge';
    badge.title = 'Search interprets your question with AI';
    badge.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" style="width:11px;height:11px;vertical-align:-1px;margin-right:5px"><path d="M8 1.5l1.4 3.5L13 6l-3.6 1L8 10.5 6.6 7 3 6l3.6-1L8 1.5z" fill="currentColor"/><circle cx="12.5" cy="11.5" r="0.9" fill="currentColor"/><circle cx="4" cy="12" r="0.7" fill="currentColor"/></svg>AI search';
    wrap.parentNode.insertBefore(badge, wrap.nextSibling);
  }

  async function aiSearch(query) {
    if (!aiAvailable) return null;
    // file:// won't have a serverless endpoint — skip immediately.
    if (location.protocol === 'file:') { aiAvailable = false; return null; }
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      });
      if (!res.ok) { aiAvailable = false; return null; }
      const data = await res.json();
      if (!data || !Array.isArray(data.results)) { aiAvailable = false; return null; }
      return data;
    } catch {
      aiAvailable = false;
      return null;
    }
  }

  // ---------- Render helpers ----------
  function clearResults() {
    resultsList.innerHTML = '';
    const oldInterp = document.getElementById('ai-interpretation');
    if (oldInterp) oldInterp.remove();
  }

  function renderResultRow(item, reason) {
    const node = resultTpl.content.cloneNode(true);
    const pillar = node.querySelector('.result-pillar');
    const title  = node.querySelector('.result-title');
    const desc   = node.querySelector('.result-desc');
    const open   = node.querySelector('.result-open');
    const meta   = node.querySelector('.result-meta');

    pillar.textContent = PILLAR_LABELS[item.pillar] || item.pillar;
    pillar.dataset.pillar = item.pillar;
    title.textContent = item.title;
    desc.textContent = reason || item.description;
    open.href = resolveUrl(item);
    open.textContent = item.type === 'pdf' ? 'Read →' : 'Watch →';
    meta.textContent = [
      item.type === 'pdf' ? 'PDF' : 'Video',
      item.ageRange,
      item.track
    ].filter(Boolean).join(' · ');

    resultsList.appendChild(node);
  }

  function renderInterpretation(text) {
    if (!text) return;
    const head = document.querySelector('.results-head');
    if (!head) return;
    const p = document.createElement('p');
    p.id = 'ai-interpretation';
    p.className = 'ai-interpretation';
    p.textContent = text;
    head.insertAdjacentElement('afterend', p);
  }

  // ---------- Main search entry point ----------
  // searchToken protects against out-of-order AI responses. If the user types
  // fast, a stale AI response shouldn't overwrite newer Fuse results.
  let searchToken = 0;

  async function runSearch(query) {
    const token = ++searchToken;
    query = (query || '').trim();
    if (query.length < 2) {
      resultsSec.hidden = true;
      searchClear.hidden = true;
      return;
    }
    searchClear.hidden = false;
    resultsSec.hidden = false;
    resultsSum.textContent = `Searching "${query}"…`;
    clearResults();
    resultsEmpty.hidden = true;

    // 1. Try AI first
    const ai = await aiSearch(query);
    if (token !== searchToken) return; // a newer search has started

    if (ai && ai.results && ai.results.length) {
      showAiBadge();
      const matched = ai.results
        .map(r => ({ item: resourcesById[r.id], reason: r.reason }))
        .filter(r => r.item);
      if (matched.length) {
        resultsSum.textContent = `${matched.length} result${matched.length === 1 ? '' : 's'} for "${query}"`;
        clearResults();
        renderInterpretation(ai.interpretation);
        matched.forEach(({ item, reason }) => renderResultRow(item, reason));
        return;
      }
    }
    if (ai && ai.results && ai.results.length === 0) {
      // AI explicitly said: nothing matches. Still fall back to Fuse in case it disagrees.
    }

    // 2. Fuse fallback
    const hits = fuse.search(query).slice(0, 8);
    clearResults();
    resultsEmpty.hidden = hits.length > 0;
    resultsSum.textContent = hits.length
      ? `${hits.length} result${hits.length === 1 ? '' : 's'} for "${query}"`
      : `No matches for "${query}"`;
    hits.forEach(({ item }) => renderResultRow(item));
  }

  // ---------- Input wiring ----------
  let searchTimer;
  searchInput.addEventListener('input', e => {
    clearTimeout(searchTimer);
    // Slightly longer debounce since AI takes ~500ms
    searchTimer = setTimeout(() => runSearch(e.target.value), 350);
  });

  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      searchInput.value = '';
      runSearch('');
      searchInput.blur();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(searchTimer);
      runSearch(searchInput.value).then(() => {
        if (!resultsSec.hidden) {
          resultsSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    runSearch('');
    searchInput.focus();
  });
  document.getElementById('results-close').addEventListener('click', () => {
    searchInput.value = '';
    runSearch('');
    document.getElementById('top').scrollIntoView({ behavior: 'smooth' });
  });

  // Suggestion chips
  document.querySelectorAll('.sug').forEach(btn => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.q;
      searchInput.value = q;
      runSearch(q);
    });
  });

  // ---------- Mobile menu ----------
  const navToggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.nav');
  if (navToggle) {
    navToggle.addEventListener('click', () => {
      const open = nav.classList.toggle('menu-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', e => {
      if (e.target.tagName === 'A') {
        nav.classList.remove('menu-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }
})();
