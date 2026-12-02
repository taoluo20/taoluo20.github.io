(() => {
  'use strict';
  const data = window.PORTFOLIO;
  const main = document.querySelector('#main');
  const footer = document.querySelector('#site-footer');
  const overlay = document.querySelector('#project-overlay');
  const overlayScroll = overlay.querySelector('.overlay-scroll');
  const photoOverlay = document.querySelector('#photo-overlay');
  const webInfoDialog = document.querySelector('#web-info-dialog');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
  const backArrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg>';
  const eye = '<span class="slash-mark" aria-hidden="true"></span>';
  let renderedRoute = '';
  let activeFilter = 'all';
  let photoFilter = 'all';
  let activePhoto = 0;
  let visiblePhotos = [];
  let overlayState = null;
  let closing = false;
  let toastTimeout;
  const hoverTimers = new Map();
  let siteInfoPromise;
  const asset = filename => `/assets/images/${filename}`;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tags = project => `<div class="project-tags">${project.tags.map(tag => `<span class="project-tag">${escape(tag)}</span>`).join('')}</div>`;
  const eyebrow = text => `<p class="eyebrow">${eye}${text}</p>`;
  const siteSections = new Set(['demo', 'vfx', 'photography', 'about', 'blog', 'contact']);
  const cleanRoute = value => {
    const url = new URL(value, location.origin);
    const pathname = url.pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') + '/';
    return (data.legacyBlogIndexPaths?.includes(pathname) ? '/blog/' : pathname) + url.search;
  };
  const getRoute = () => cleanRoute(location.pathname + location.search);
  const getProject = id => data.projects.find(project => project.id === id);
  // Keep VFX public for grading until the owner requests password protection again.
  const vfxPasswordRequired = false;
  // A static-site gate for casual access; public assets remain directly accessible.
  const vfxPasswordHash = '022f69d27708c8e55820eaa3d9bcdcec4b9039673d9a50109035e6f1e8ffe797';
  const vfxSessionKey = 'tao-vfx-access';
  let vfxUnlocked = !vfxPasswordRequired;
  try { vfxUnlocked ||= sessionStorage.getItem(vfxSessionKey) === vfxPasswordHash; } catch {}

  function migrateLegacyRoute() {
    if (location.hash.startsWith('#/')) {
      history.replaceState(history.state, '', cleanRoute(location.hash.slice(1)));
    } else {
      const canonical = getRoute() + location.hash;
      if (canonical !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', canonical);
    }
  }

  function navigate(route) {
    const target = cleanRoute(route);
    if (getRoute() !== target) history.pushState(null, '', target);
    renderRoute(target);
    main.focus({ preventScroll: true });
  }

  function socialLinks(className = 'social-links') {
    return `<div class="${className}">${data.socials.map(social => {
      const url = social.id === 'gmail' && data.email ? `mailto:${data.email}` : social.url;
      return `<a class="social-link" href="${escape(url || '/contact/')}" ${url && !url.startsWith('mailto:') ? 'target="_blank" rel="noopener noreferrer"' : ''} ${url ? '' : `data-placeholder="${social.name}"`} aria-label="${social.name}${url ? '' : ' — link coming soon'}" title="${social.name}${url ? '' : ' · Coming soon'}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="/assets/social-icons.svg#${social.id}"/></svg></a>`;
    }).join('')}</div>`;
  }

  function renderFooter() {
    footer.innerHTML = `${socialLinks()}<div class="footer-meta"><span class="footer-note">© ${new Date().getFullYear()} TAO LUO</span><span class="footer-note">VFX · PROCEDURAL ART · PHOTOGRAPHY</span><button class="web-info-trigger meta" data-web-info aria-haspopup="dialog" aria-controls="web-info-dialog">WEB INFO <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/></svg></button></div>`;
  }

  function returnToTop() {
    return `<div class="page-end"><button class="back-top-control" data-back-top aria-label="Back to top"><svg class="back-top-art" viewBox="0 0 112 140" aria-hidden="true"><defs><linearGradient id="back-top-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--back-top-start)"/><stop offset=".55" style="stop-color:var(--back-top-middle)"/><stop offset="1" style="stop-color:var(--back-top-end)"/></linearGradient></defs><path d="M15 121h24c27 0 49-22 49-49V17m-15 16 15-16 15 16"/></svg><span class="back-top-label meta">BACK TO TOP</span></button></div>`;
  }

  async function showWebInfo() {
    if (!webInfoDialog.open) {
      webInfoDialog.showModal();
      document.body.classList.add('modal-open');
    }
    try {
      siteInfoPromise ||= fetch('/site-info.json', { cache: 'no-store' }).then(response => {
        if (!response.ok) throw new Error('Site information unavailable');
        return response.json();
      });
      const info = await siteInfoPromise;
      const updated = new Date(info.updatedAt);
      if (Number.isNaN(updated.getTime())) throw new Error('Invalid update date');
      const time = webInfoDialog.querySelector('#web-info-updated');
      time.dateTime = info.updatedAt;
      time.textContent = `${new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).format(updated)} UTC`;
    } catch {
      siteInfoPromise = null;
      webInfoDialog.querySelector('#web-info-updated').textContent = 'Unavailable';
    }
  }

  function card(project, index, mode = 'page') {
    return `<article class="work-card" data-card="${project.id}">
      <a class="card-link" href="/vfx/${project.id}/" data-project="${project.id}" data-mode="${mode}" aria-label="View ${escape(project.title)} project">
        <div class="card-art"><div class="card-surface">
          <img class="card-image" src="${asset(project.image)}" alt="${escape(project.summary)}" loading="lazy" width="1600" height="1067" />
          <span class="card-corner" aria-hidden="true">${arrow}<svg class="hover-progress" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/></svg></span>
          <div class="card-details"><p>${escape(project.summary)}</p>${tags(project)}</div>
        </div></div>
        <div class="card-meta"><span class="card-title">${escape(project.title)}</span><span class="card-type meta">${escape(project.type)}</span></div>
      </a>
    </article>`;
  }

  function homePage() {
    return `<section class="hero" aria-labelledby="hero-title">
      <div class="hero-image" aria-hidden="true"><img src="${asset('landscape.jpg')}" alt="" fetchpriority="high" width="1600" height="1063" /></div>
      <div class="hero-topline meta"><span>ART, IN EVERY FORM.</span><span>VISUAL EFFECTS<br>PROCEDURAL EXPLORATIONS</span></div>
      <div class="hero-copy">${eyebrow('VISUAL EFFECTS & PROCEDURAL ART')}
        <h1 class="hero-name" id="hero-title"><span>TAO</span><span class="outlined">LUO</span></h1>
        <div class="hero-bottom"><p class="hero-description">Simulated worlds. Observed moments.<br>A collection of things I make and see.</p><a class="hero-link text-link" href="#selected-work" data-scroll-work>EXPLORE THE WORK</a></div>
      </div>
    </section>
    <section class="section-shell" id="selected-work" aria-labelledby="selected-heading">
      <div class="section-header"><div>${eyebrow('A FEW WORLDS IN THE MAKING')}<h2 class="section-heading" id="selected-heading">Selected work</h2></div><p class="section-aside">An ongoing collection of effects,<br>environments, and experiments.</p></div>
      <div class="work-grid">${data.projects.map((project, index) => card(project, index, 'overlay')).join('')}</div>
      <div class="section-bottom"><a class="text-link" href="/vfx/">ALL VFX PROJECTS ${arrow}</a><span class="preview-caption meta">FIRST LOOK · REFERENCE IMAGERY</span></div>
    </section>
    <section class="home-contact">${eyebrow('SOMETHING IN MIND?')}<a class="contact-callout" href="/contact/"><span>Let’s talk.</span><span class="callout-arrow">${arrow}</span></a></section>`;
  }

  function workInProgressPage(section = '') {
    const label = { demo: 'DEMO', vfx: 'VFX', photogrammetry: 'PHOTOGRAMMETRY', photography: 'PHOTOGRAPHY', about: 'ABOUT ME', contact: 'CONTACT' }[section] || 'TAO LUO / PORTFOLIO';
    return `<section class="wip-page" aria-labelledby="wip-title"><div class="wip-copy">${eyebrow(label)}<h1 class="wip-heading" id="wip-title">Work in <span>progress<span class="wip-period">.</span></span></h1><p class="wip-note">A few things are taking shape. Check back soon.</p><a class="text-link wip-blog-link" href="/blog/">VISIT THE BLOG ${arrow}</a></div><span class="wip-bottom meta">TAO LUO — VISUAL EFFECTS & PROCEDURAL ART</span></section>`;
  }

  function vfxCategory(value) {
    return String(value || '').toLowerCase() === 'photogrammetry' ? 'photogrammetry' : 'general';
  }

  function vfxAccessPage() {
    return `<section class="vfx-access-page" aria-labelledby="vfx-access-title"><div class="vfx-access-copy">
      ${eyebrow('VFX / PRIVATE ACCESS')}
      <h1 id="vfx-access-title">Protected work<span class="wip-period" aria-hidden="true">.</span></h1>
      <p class="vfx-access-note">Enter the password to view this section.</p>
      <form id="vfx-access-form" method="post" aria-label="Unlock VFX">
        <label class="meta" for="vfx-password">PASSWORD</label>
        <input id="vfx-password" name="password" type="password" autocomplete="current-password" required aria-describedby="vfx-access-status" />
        <p id="vfx-access-status" class="vfx-access-status" role="status" aria-live="polite" aria-atomic="true"></p>
        <button class="vfx-unlock-button" type="submit">UNLOCK VFX ${arrow}</button>
      </form>
    </div></section>`;
  }

  async function unlockVfx(form) {
    if (form.getAttribute('aria-busy') === 'true' || !form.reportValidity()) return;
    const input = form.querySelector('#vfx-password');
    const status = form.querySelector('#vfx-access-status');
    const button = form.querySelector('button[type="submit"]');
    const requestedRoute = renderedRoute;
    input.removeAttribute('aria-invalid');
    status.textContent = '';
    form.setAttribute('aria-busy', 'true');
    button.disabled = true;
    try {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.value));
      const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
      if (!form.isConnected || renderedRoute !== requestedRoute) return;
      if (hash !== vfxPasswordHash) {
        input.setAttribute('aria-invalid', 'true');
        status.textContent = 'Incorrect password. Please try again.';
        input.focus();
        input.select();
        return;
      }
      vfxUnlocked = true;
      try { sessionStorage.setItem(vfxSessionKey, vfxPasswordHash); } catch {}
      input.value = '';
      renderRoute(requestedRoute);
      main.focus({ preventScroll: true });
    } catch {
      if (form.isConnected) status.textContent = 'Unable to unlock this section. Please try a current browser using HTTPS.';
    } finally {
      form.removeAttribute('aria-busy');
      button.disabled = false;
    }
  }

  function vfxNavigation(category) {
    return `<nav class="blog-subnav" aria-label="VFX categories"><span class="blog-subnav-label meta">VFX</span><div class="blog-category-links">${[['general', 'General'], ['photogrammetry', 'Photogrammetry']].map(([key, label]) => `<a href="/vfx/?category=${key}" ${category === key ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</div></nav>`;
  }

  function vfxPage(category) {
    const navigation = vfxNavigation(category);
    if (category === 'photogrammetry') return navigation + photogrammetryPage();
    return navigation + window.Vfx.render();
  }

  function photogrammetryPage() {
    const scans = data.photogrammetry;
    return `<section class="photogrammetry-page" aria-labelledby="scans-title">
      <header class="scan-heading"><h1 id="scans-title">Photogrammetry<span class="wip-period" aria-hidden="true">.</span></h1><span class="meta">${String(scans.length).padStart(2, '0')} ${scans.length === 1 ? 'SCAN' : 'SCANS'}</span></header>
      <div class="scan-list">${scans.map((scan, index) => {
        const details = [
          ['Software', scan.software],
          ['Scan type', scan.scanType],
          ['Device', scan.device],
          ['Captured', scan.capturedLabel, scan.capturedAt],
          ['Source images', scan.images?.toLocaleString('en-US')],
          ['Vertices', scan.vertices],
          ['File size', scan.fileSize]
        ].filter(([, value]) => value !== undefined && value !== null && value !== '');
        return `<article class="scan-entry" data-scan="${escape(scan.id)}" aria-labelledby="scan-${escape(scan.id)}-title">
          <div class="scan-viewer"><iframe class="scan-embed" src="${escape(scan.embedUrl)}" title="${escape(scan.title)}${scan.location ? ` at ${escape(scan.location)}` : ''} - interactive 3D scan" loading="${index ? 'lazy' : 'eager'}" allow="autoplay; fullscreen; xr-spatial-tracking" allowfullscreen></iframe></div>
          <div class="scan-copy"><p class="scan-number meta">SCAN ${String(index + 1).padStart(2, '0')}</p><h2 id="scan-${escape(scan.id)}-title">${escape(scan.title)}</h2>
            ${scan.location ? `<p class="scan-location">${escape(scan.location)}${scan.region ? `<span>${escape(scan.region)}</span>` : ''}</p>` : ''}
            <dl class="scan-details">${details.map(([label, value, dateTime]) => `<div><dt>${escape(label)}</dt><dd>${dateTime ? `<time datetime="${escape(dateTime)}">${escape(value)}</time>` : escape(value)}</dd></div>`).join('')}</dl>
            <a class="text-link scan-source" href="${escape(scan.captureUrl)}" target="_blank" rel="noopener noreferrer">VIEW ON ${escape(scan.sourceLabel.toUpperCase())} ${arrow}</a>
          </div>
        </article>`;
      }).join('')}</div>
    </section>`;
  }

  function projectPage(project, isOverlay = false) {
    if (project.software) return window.Vfx.project(project);
    const next = data.projects[(data.projects.indexOf(project) + 1) % data.projects.length];
    return `<article class="project-page" data-project-content="${project.id}">
      ${isOverlay ? '' : `<a class="project-back meta" href="/vfx/">${backArrow} ALL VFX PROJECTS</a>`}
      <div class="project-cover"><img src="${asset(project.image)}" alt="${escape(project.summary)}" width="1600" height="1067" /><div class="project-cover-copy">${eyebrow(escape(project.type))}<h1 class="${project.title.length > 8 ? 'long-title' : project.title.length > 6 ? 'medium-title' : ''}">${escape(project.title)}</h1><p class="project-cover-type meta">A VISUAL STUDY · FIRST-LOOK PROJECT</p></div></div>
      <div class="project-content"><div class="project-overview"><div class="project-introduction"><h2>${escape(project.summary)}</h2><p>${escape(project.description)}</p></div><dl class="project-info"><div><dt class="meta">DISCIPLINE</dt><dd>${escape(project.type)}</dd></div><div><dt class="meta">FOCUS</dt><dd>${escape(project.focus)}</dd></div><div><dt class="meta">STATUS</dt><dd>Layout study</dd></div><div><dt class="meta">TOOLKIT</dt><dd>${tags(project)}</dd></div></dl></div>
      <figure class="project-process-image"><img src="${asset(project.secondary)}" alt="Reference image for ${escape(project.title)}" loading="lazy" /><figcaption class="meta"><span>VISUAL REFERENCES / PROCESS</span><span>PLACEHOLDER IMAGERY</span></figcaption></figure>
      <div class="breakdown-grid"><div>${eyebrow('THE IDEA')}<h3>Finding the feeling.</h3><p>A space for the references and creative decisions behind the shot. The final project can bring together composition studies, motion tests, and the overall visual direction.</p></div><div>${eyebrow('THE PROCESS')}<h3>From a system to a scene.</h3><p>Breakdown videos, working passes, and close-up details will live here. This layout keeps the finished image in focus while leaving room for the thinking behind it.</p></div></div>
      <div class="project-next"><a href="/vfx/${next.id}/" ${isOverlay ? `data-overlay-next="${next.id}"` : ''}><span class="meta">NEXT PROJECT</span><div class="next-project-title">${escape(next.title)} ↗</div></a><a class="text-link" href="/vfx/" ${isOverlay ? 'data-overlay-all' : ''}>ALL PROJECTS ${arrow}</a></div></div>
    </article>`;
  }

  function demoPage() {
    const reelContent = data.reel
      ? `<iframe src="${escape(data.reel)}" title="Tao Luo demo reel" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`
      : `<img src="${asset('ocean.jpg')}" alt="Ocean reference photograph" /><div class="demo-center"><span class="reel-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m8 4 13 8-13 8Z"/></svg></span><span class="meta">TAO LUO / DEMO REEL</span><h2>Moving worlds.</h2><p>The reel is on its way.</p><a class="text-link" href="/vfx/">EXPLORE THE PROJECTS ${arrow}</a></div>`;
    return `<section class="page-shell" style="padding-bottom:0"><div class="page-intro">${eyebrow('A COLLECTION IN MOTION')}<h1 class="page-heading">Demo reel.</h1><p class="page-subtitle">A little of everything, in motion.</p></div></section><section class="demo-layout"><div class="demo-frame">${reelContent}</div><div class="demo-meta"><span class="meta">VISUAL EFFECTS / PROCEDURAL ART</span><span class="meta">${data.reel ? 'TAO LUO' : 'REEL PLACEHOLDER · VIDEO TO FOLLOW'}</span></div></section>`;
  }

  function photographyPage() {
    return window.Photography.render(undefined, new URLSearchParams(location.search));
  }

  function blogCategory(value) {
    const category = String(value || data.blog?.defaultCategory || 'scad').toLowerCase();
    return category === 'personal' ? 'personal' : 'scad';
  }

  function blogNavigation(category) {
    return `<nav class="blog-subnav" aria-label="Blog categories"><span class="blog-subnav-label meta">JOURNAL</span><div class="blog-category-links">${['personal', 'scad'].map(key => `<a href="/blog/?category=${key}" ${category === key ? 'aria-current="page"' : ''}>${key === 'scad' ? 'SCAD' : 'Personal'}</a>`).join('')}</div></nav>`;
  }

  const journalEntryNumber = (post, entry) => entry.number ?? post.entries.indexOf(entry) + 1;
  const journalPostNumber = (post, entry) => `post #${String(journalEntryNumber(post, entry)).padStart(3, '0')}`;
  const journalPostTitle = (post, entry) => `${post.title} — ${journalPostNumber(post, entry)}${entry.title ? `: ${entry.title}` : ''}`;

  function journalDate(entry) {
    if (!entry?.publishedAt) return '';
    const label = new Intl.DateTimeFormat('en-US', { dateStyle: entry.showWeekday ? 'full' : 'long', timeZone: 'UTC' }).format(new Date(`${entry.publishedAt}T00:00:00Z`));
    return `<time class="journal-date" datetime="${escape(entry.publishedAt)}">${escape(label)}</time>`;
  }

  function journalCard(post, entry) {
    const title = entry ? journalPostTitle(post, entry) : post.title;
    const href = cleanRoute(`/blog/${post.id}${entry ? `/${entry.id}` : ''}`);
    const image = entry?.image || post.image;
    const excerpt = entry ? entry.excerpt : post.excerpt;
    const marker = entry ? `<span class="journal-cover-mark ${entry.final ? 'journal-final-ribbon' : 'journal-number-corner'}" aria-hidden="true">${entry.final ? 'Final' : escape(journalEntryNumber(post, entry))}</span>` : '';
    const label = entry ? `Read ${title}${entry.final ? ' (final post)' : ''}` : `Open project ${title}`;
    return `<a class="journal-card ${entry ? 'journal-post-card' : 'journal-project-card'}" href="${escape(href)}" aria-label="${escape(label)}"><div class="journal-card-image"><img src="${asset(image)}" alt="${escape(entry?.imageAlt || post.imageAlt || title)}" width="1600" height="1000" />${marker}</div><div class="journal-card-copy"><div class="journal-card-meta meta"><span>${escape(post.category)}</span>${entry ? journalDate(entry) : ''}<span class="journal-card-arrow" aria-hidden="true">${arrow}</span></div><h2>${escape(post.title)}${entry ? ` <span class="journal-post-number">${journalPostNumber(post, entry)}</span>` : ''}${entry?.title ? `<span class="journal-entry-title">${escape(entry.title)}</span>` : ''}</h2>${excerpt ? `<p>${escape(excerpt)}</p>` : ''}</div></a>`;
  }

  function blogPage(category) {
    const posts = data.posts.filter(post => blogCategory(post.category) === category);
    if (category === 'scad') {
      const ranks = new Map(data.projects.map((project, index) => [project.id, index]));
      ranks.set('magic-crystal-overload', data.projects.length + 1);
      const rank = post => ranks.get(post.id) ?? data.projects.length;
      posts.sort((a, b) => rank(a) - rank(b));
    }
    return `${blogNavigation(category)}<section class="journal-index"><header class="journal-index-heading journal-landing-heading"><div><span class="journal-kicker meta">A WORKING COLLECTION</span><h1>Blog / Documentation<span aria-hidden="true">.</span></h1></div><p>Notes, experiments,<br>and things in the making.</p></header>${posts.length ? `<div class="blog-grid journal-grid">${posts.map(post => journalCard(post)).join('')}</div>` : `<div class="journal-empty"><span class="meta">PERSONAL</span><p>A little more to come.</p><span>Work in progress.</span></div>`}</section>`;
  }

  function blogProjectPage(post) {
    const category = blogCategory(post.category);
    const software = [...new Set(post.entries.flatMap(entry => entry.software || []))];
    return `${blogNavigation(category)}<section class="journal-index journal-project-index"><a class="journal-breadcrumb journal-project-back meta" href="/blog/?category=${category}">${backArrow} ${escape(post.category)} / PROJECTS</a><header class="journal-index-heading journal-project-heading"><div><span class="journal-kicker meta">PROJECT JOURNAL</span><h1>${escape(post.title)}<span aria-hidden="true">.</span></h1></div><p class="meta">${String(post.entries.length).padStart(2, '0')} POSTS</p>${window.Vfx.softwareIcons(software)}</header><div class="blog-grid journal-grid journal-post-grid">${post.entries.map(entry => journalCard(post, entry)).join('')}</div></section>`;
  }

  function journalInline(content) {
    if (!Array.isArray(content)) return escape(content);
    return content.map(part => {
      const text = escape(part.text);
      if (!part.href || !/^(https:\/\/|\/(?!\/))/.test(part.href)) return text;
      return `<a href="${escape(part.href)}"${part.href.startsWith('https://') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
    }).join('');
  }

  function journalNetworkDetails(networks, group) {
    if (!networks?.length) return '';
    const entries = networks.map(network => {
      const image = asset(network.image);
      const children = journalNetworkDetails(network.networks, group + '-' + network.image.replace(/[^a-z0-9]/gi, '-'));
      return `<details class="journal-network" name="${escape(group)}"><summary>${escape(network.label)}</summary><div class="journal-network-content"><a class="journal-image-link" href="${image}" target="_blank" rel="noopener noreferrer" aria-label="${escape('Open full-size image: ' + network.alt)}"><img src="${image}" width="${network.width}" height="${network.height}" alt="${escape(network.alt)}" loading="lazy" decoding="async" /></a>${network.caption ? `<p>${escape(network.caption)}</p>` : ''}${children}</div></details>`;
    });
    return `<div class="journal-network-details">${entries.join('')}</div>`;
  }

  function journalBlock(block, index) {
    if (block.type === 'mediaRow') return `<div class="journal-media-row">${(block.items || []).map((item, itemIndex) => journalBlock(item, `${index}-${itemIndex}`)).join('')}</div>`;
    if (block.type === 'code') {
      return `<figure class="journal-code"><figcaption id="journal-code-${index}">${escape(block.label)}</figcaption><pre tabindex="0" role="region" aria-labelledby="journal-code-${index}"><code>${escape(block.code)}</code></pre></figure>`;
    }
    if (block.type === 'heading') return `<h2>${escape(block.text)}</h2>`;
    if (block.type === 'paragraph') return `<p>${journalInline(block.children || block.text)}</p>`;
    if (block.type === 'list') return `<ul>${block.items.map(item => `<li>${journalInline(item)}</li>`).join('')}</ul>`;
    if (block.type === 'table') return `<div class="journal-table-wrap"><table class="journal-table"><caption>${escape(block.caption)}</caption><thead><tr>${block.headers.map(header => `<th scope="col">${escape(header)}</th>`).join('')}</tr></thead><tbody>${block.rows.map(row => `<tr>${row.map(cell => `<td>${journalInline(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if (!['image', 'video', 'youtube'].includes(block.type)) return '';
    if (block.type === 'youtube' && !/^[A-Za-z0-9_-]{11}$/.test(block.videoId)) return '';
    const captionId = `journal-media-${index}`;
    if (block.disclosure) return journalNetworkDetails([{ ...block, label: block.disclosure }], captionId);
    const hasCaption = block.caption || block.credit || block.sourceUrl;
    const caption = hasCaption ? `<figcaption id="${captionId}">${block.caption ? `<span>${journalInline(block.caption)}</span>` : ''}${block.credit ? `<span class="journal-credit">${escape(block.credit)}</span>` : ''}${block.sourceUrl ? `<a href="${escape(block.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escape(block.sourceLabel || 'View original source')} ${arrow}</a>` : ''}</figcaption>` : '';
    const media = block.type === 'youtube'
      ? `<iframe src="https://www.youtube.com/embed/${block.videoId}" title="${escape(block.title)}" width="1600" height="900" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen${hasCaption ? ` aria-describedby="${captionId}"` : ''}></iframe>`
      : block.type === 'video'
      ? `<video controls playsinline preload="metadata" poster="${asset(block.poster)}" width="${block.width || 1920}" height="${block.height || 1080}" style="aspect-ratio: ${block.width || 1920} / ${block.height || 1080}" aria-label="${escape(block.title)}"${hasCaption ? ` aria-describedby="${captionId}"` : ''}><source src="${escape(block.src)}" type="video/mp4" /><a href="${escape(block.src)}">Open video</a></video>`
      : `<a class="journal-image-link" href="${asset(block.image)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(`Open full-size image: ${block.alt}`)}" title="Open full-size image"><img src="${asset(block.image)}" alt="${escape(block.alt)}" width="${block.width || 1600}" height="${block.height || 900}" loading="lazy" decoding="async" /></a>`;
    return `<figure class="journal-figure${block.size === 'wide' ? ' journal-figure-wide' : ''}">${media}${caption}${journalNetworkDetails(block.networks, captionId)}</figure>`;
  }

  function articlePage(post, entry) {
    const category = blogCategory(post.category);
    const entryIndex = post.entries.indexOf(entry);
    const previous = post.entries[entryIndex - 1];
    const next = post.entries[entryIndex + 1];
    const entryUrl = target => cleanRoute(`/blog/${post.id}/${target.id}`);
    const step = (target, direction) => target
      ? `<a class="journal-step journal-step-${direction}" href="${entryUrl(target)}" rel="${direction === 'previous' ? 'prev' : 'next'}"><span class="journal-step-label">${direction === 'previous' ? backArrow : arrow}<span>${direction === 'previous' ? 'Previous post' : 'Next post'}</span></span><span class="journal-step-title">${escape(journalPostTitle(post, target))}</span></a>`
      : `<button class="journal-step journal-step-${direction}" type="button" disabled><span class="journal-step-label">${direction === 'previous' ? backArrow : arrow}<span>${direction === 'previous' ? 'Previous post' : 'Next post'}</span></span><span class="journal-step-title">${direction === 'previous' ? 'You’re at the beginning' : 'More to come'}</span></button>`;
    const blocks = entry.blocks.map(journalBlock).join('');
    return `${blogNavigation(category)}<section class="journal-reading"><article class="journal-article"><header class="journal-article-heading"><a class="journal-breadcrumb meta" href="/blog/${escape(post.id)}/">${backArrow} ${escape(post.category)} / ${escape(post.title)}</a><h1>${escape(entry.title || post.title)} <span class="journal-article-post-number">${journalPostNumber(post, entry)}</span></h1><div class="journal-byline"><span><span class="brand-dot" aria-hidden="true"></span>Tao Luo</span><div class="journal-byline-details">${entry.publishedAt ? `<span class="journal-publication">Published ${journalDate(entry)}</span>` : ''}<span class="meta">PROJECT JOURNAL</span></div></div></header><div class="journal-body">${blocks}</div><nav class="journal-pagination" aria-label="Journal posts">${step(previous, 'previous')}<a class="journal-return" href="/blog/${escape(post.id)}/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h4v4H3zM10 3h4v4h-4zM17 3h4v4h-4zM3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4zM3 17h4v4H3zM10 17h4v4h-4zM17 17h4v4h-4z"/></svg><span>Back</span></a>${step(next, 'next')}</nav></article></section>`;
  }

  function contactPage() {
    return `<section class="contact-page" aria-label="Contact Tao Luo">
      <form class="contact-form" id="contact-form" aria-label="Write an email">
        <div class="form-row">
          <div class="field"><label for="contact-name">Name <span aria-hidden="true">*</span></label><input id="contact-name" name="name" autocomplete="name" placeholder="What should I call you?" required maxlength="120" /></div>
          <div class="field"><label for="contact-email">Email <span aria-hidden="true">*</span></label><input id="contact-email" name="email" type="email" autocomplete="email" placeholder="Your reply-to email" required maxlength="254" /></div>
        </div>
        <div class="field"><label for="contact-subject">Subject</label><input id="contact-subject" name="subject" placeholder="A project, an idea, or a question" maxlength="200" /></div>
        <div class="field"><label for="contact-message">Message <span aria-hidden="true">*</span></label><textarea id="contact-message" name="message" placeholder="Share what you're working on, or leave a note." required maxlength="8000"></textarea></div>
        <div class="form-bottom"><button class="send-button" type="submit">Write email ${arrow}</button><span class="contact-note">${data.email ? 'Continues in your email app' : 'Email will be available soon'}</span></div>
        <p id="form-status" class="form-status" role="status" aria-live="polite"></p>
      </form>
    </section>`;
  }

  function setNavigation(section) {
    document.querySelectorAll('[data-nav]').forEach(link => {
      if (link.dataset.nav === section) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const menu = document.querySelector('#primary-nav');
    menu.classList.remove('is-open');
    document.querySelector('.mobile-menu-toggle').setAttribute('aria-expanded', 'false');
  }

  function resetHover() {
    window.Vfx.cleanup();
    hoverTimers.forEach(timer => clearTimeout(timer));
    hoverTimers.clear();
    document.querySelectorAll('.work-card.is-expanded,.work-card.is-waiting').forEach(card => card.classList.remove('is-expanded', 'is-waiting'));
  }

  function bindCardHover() {
    if (!window.matchMedia('(hover: hover)').matches) return;
    main.querySelectorAll('.work-card').forEach(card => {
      card.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        const current = hoverTimers.get(card);
        if (current) clearTimeout(current);
        card.classList.add('is-waiting');
        hoverTimers.set(card, setTimeout(() => {
          card.classList.remove('is-waiting');
          card.classList.add('is-expanded');
          hoverTimers.delete(card);
        }, 2000));
      });
      card.addEventListener('pointerleave', () => {
        clearTimeout(hoverTimers.get(card));
        hoverTimers.delete(card);
        card.classList.remove('is-waiting', 'is-expanded');
      });
    });
  }

  function renderRoute(route = getRoute(), { preserveScroll = false } = {}) {
    route = cleanRoute(route);
    const normalizedPhotoRoute = window.Photography.normalizeRoute(route);
    if (normalizedPhotoRoute !== route) {
      route = normalizedPhotoRoute;
      history.replaceState(history.state, '', route);
    }
    window.Photography.cleanup();
    window.Showcase.cleanup();
    if (webInfoDialog.open) webInfoDialog.close();
    if (photoOverlay.open) photoOverlay.close();
    resetHover();
    const routeUrl = new URL(route, 'https://portfolio.local');
    const segments = routeUrl.pathname.split('/').filter(Boolean);
    const [section = '', id, entryId] = segments;
    const validPath = (!section || siteSections.has(section)) &&
      (section === 'about' ? segments.length === 1 || (segments.length === 2 && id === 'zh') : section === 'blog' ? segments.length <= 3 : section === 'demo' ? segments.length <= 2 && (!id || window.Showcase.category(id)) : section === 'vfx' ? segments.length <= 2 && (!id || getProject(id)) : section === 'photography' ? segments.length <= 2 && (!id || window.Photography.getPhoto(id)) : segments.length <= 1);
    main.classList.toggle('blog-main', section === 'blog');
    main.classList.toggle('vfx-main', section === 'vfx' && !id);
    main.classList.toggle('photography-main', section === 'photography');
    main.classList.toggle('reel-home-main', !section && validPath);
    main.classList.toggle('reel-demo-main', section === 'demo' && validPath);
    let title = '';
    let content;
    if (!validPath) {
      content = null;
    } else if (!section) {
      content = window.Showcase.home();
    } else if (section === 'demo') {
      content = id ? window.Showcase.reel(id) : window.Showcase.index();
      title = id ? `${window.Showcase.category(id).title} - Demo` : 'Demo';
    } else if (section === 'vfx' && !vfxUnlocked) {
      content = vfxAccessPage();
      title = 'VFX — Private access';
    } else if (section === 'vfx' && !id) {
      const category = vfxCategory(routeUrl.searchParams.get('category'));
      content = vfxPage(category);
      title = category === 'photogrammetry' ? 'Photogrammetry - VFX' : 'VFX';
    } else if (section === 'about') {
      content = window.AboutProfile.render(id);
      title = id === 'zh' ? '关于我' : 'About me';
    } else if (data.release === 'wip' && section !== 'blog' && section !== 'photography' && section !== 'contact' && section !== 'vfx') {
      content = workInProgressPage(section);
      title = { demo: 'Demo', vfx: 'VFX', photography: 'Photography', about: 'About me', contact: 'Contact' }[section] || '';
    } else if (section === 'photography' && id) {
      content = window.Photography.render(id, routeUrl.searchParams);
      title = window.Photography.getPhoto(id)?.title;
    } else if (section === 'vfx' && id) {
      const project = getProject(id);
      content = project ? projectPage(project) : null;
      title = project?.title;
    } else if (section === 'blog' && id) {
      const post = data.posts.find(post => post.id === id);
      if (!entryId) {
        content = post ? blogProjectPage(post) : null;
        title = post?.title;
      } else {
        const entry = post?.entries.find(item => item.id === entryId || item.aliases?.includes(entryId));
        if (entry && entry.id !== entryId) {
          route = cleanRoute(`/blog/${post.id}/${entry.id}${routeUrl.search}`);
          history.replaceState(history.state, '', route);
        }
        content = post && entry ? articlePage(post, entry) : null;
        title = entry ? journalPostTitle(post, entry) : '';
      }
    } else {
      const pages = { demo: demoPage, photography: photographyPage, blog: () => blogPage(blogCategory(routeUrl.searchParams.get('category'))), contact: contactPage };
      content = pages[section] ? pages[section]() : section ? null : homePage();
      title = { demo: 'Demo reel', vfx: 'VFX', photography: 'Photography', about: 'About me', blog: 'Blog / Documentation', contact: 'Contact' }[section] || '';
    }
    if (!content) {
      content = `<section class="page-shell">${eyebrow('A SMALL DETOUR')}<h1 class="page-heading">Not here.</h1><p class="page-subtitle">This page couldn’t be found.</p><p><a class="text-link" href="/">BACK HOME ${arrow}</a></p></section>`;
      title = 'Page not found';
    }
    main.innerHTML = content + returnToTop();
    renderedRoute = route;
    document.title = section ? `${title ? title + ' — ' : ''}Tao Luo` : 'Tao Luo';
    setNavigation(section);
    bindCardHover();
    window.Showcase.bind(main);
    if (section === 'vfx' && validPath && vfxUnlocked) window.Vfx.bind(main);
    if (section === 'photography' && validPath) window.Photography.bind(main, id, navigate);
    if (!preserveScroll) window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function toast(message) {
    const element = document.querySelector('#toast');
    clearTimeout(toastTimeout);
    element.textContent = message;
    element.classList.add('visible');
    toastTimeout = setTimeout(() => element.classList.remove('visible'), 3400);
  }

  function makeTransition(image, from, to, reverse = false) {
    if (!image || reducedMotion.matches || !from || !to) return Promise.resolve();
    const clone = document.createElement('img');
    clone.className = 'transition-image';
    clone.src = image.currentSrc || image.src;
    clone.alt = '';
    const host = overlay.open ? overlay : document.body;
    host.appendChild(clone);
    const dimensions = (rect, radius) => ({ left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: radius });
    const anim = clone.animate([dimensions(from, reverse ? '0px' : '16px'), dimensions(to, reverse ? '16px' : '0px')], { duration: 650, easing: 'cubic-bezier(.23,.8,.18,1)', fill: 'both' });
    return anim.finished.catch(() => {}).then(() => clone.remove());
  }

  async function openProject(id, sourceCard, { fromHistory = false } = {}) {
    if (overlay.open || closing) return;
    const project = getProject(id);
    if (!project) return;
    if (!vfxUnlocked) { navigate(`/vfx/${id}/`); return; }
    const sourceSurface = sourceCard?.querySelector('.card-surface');
    const sourceImage = sourceSurface?.querySelector('img');
    const origin = sourceSurface?.getBoundingClientRect();
    overlayState = { id, sourceCard, backgroundRoute: renderedRoute, backgroundTitle: document.title, scrollY: window.scrollY };
    if (!fromHistory) history.pushState({ overlayProject: id, backgroundRoute: renderedRoute, scrollY: window.scrollY }, '', cleanRoute(`/vfx/${id}`));
    overlayScroll.innerHTML = projectPage(project, true);
    overlay.classList.add('is-entering');
    overlay.showModal();
    overlayScroll.scrollTop = 0;
    document.body.classList.add('modal-open');
    const target = overlay.querySelector('.project-cover').getBoundingClientRect();
    sourceSurface?.classList.add('source-hidden');
    await makeTransition(sourceImage, origin, target);
    overlay.classList.remove('is-entering');
    overlay.querySelector('.overlay-close').focus({ preventScroll: true });
    document.title = `${project.title} — Tao Luo`;
  }

  async function finishClose() {
    if (!overlay.open || closing) return;
    closing = true;
    const previous = overlayState;
    const sourceSurface = previous?.sourceCard?.querySelector('.card-surface');
    const sourceRect = sourceSurface?.getBoundingClientRect();
    const image = overlay.querySelector('.project-cover>img');
    const coverRect = overlay.querySelector('.project-cover')?.getBoundingClientRect();
    const from = coverRect && coverRect.bottom > 0 ? coverRect : { top: 0, left: 0, width: innerWidth, height: innerHeight };
    overlay.classList.add('is-closing');
    if (sourceRect && sourceRect.bottom > 0 && sourceRect.top < innerHeight) await makeTransition(image, from, sourceRect, true);
    overlay.close();
    overlay.classList.remove('is-entering', 'is-closing');
    document.body.classList.remove('modal-open');
    sourceSurface?.classList.remove('source-hidden');
    previous?.sourceCard?.classList.remove('is-expanded', 'is-waiting');
    overlayScroll.innerHTML = '';
    overlayState = null;
    closing = false;
    if (previous && getRoute() === previous.backgroundRoute) {
      window.scrollTo({ top: previous.scrollY, behavior: 'instant' });
      previous.sourceCard?.querySelector('a')?.focus({ preventScroll: true });
      document.title = previous.backgroundTitle;
    } else renderRoute();
  }

  function requestClose() {
    if (!overlay.open || closing) return;
    if (history.state?.overlayProject) history.back();
    else {
      history.replaceState(null, '', cleanRoute(overlayState?.backgroundRoute || '/'));
      finishClose();
    }
  }

  function showPhoto(index) {
    activePhoto = (index + visiblePhotos.length) % visiblePhotos.length;
    const photo = visiblePhotos[activePhoto];
    if (!photo) return;
    const img = photoOverlay.querySelector('figure img');
    img.src = asset(photo.image);
    img.alt = photo.alt;
    photoOverlay.querySelector('figcaption').className = 'photo-caption';
    photoOverlay.querySelector('figcaption').textContent = `${photo.title} / ${photo.category} — ${activePhoto + 1} of ${visiblePhotos.length}`;
    if (!photoOverlay.open) { photoOverlay.showModal(); document.body.classList.add('modal-open'); }
  }

  document.addEventListener('click', event => {
    const skipLink = event.target.closest('.skip-link');
    if (skipLink) { event.preventDefault(); main.focus(); return; }
    const placeholder = event.target.closest('[data-placeholder]');
    if (placeholder) { event.preventDefault(); toast(`${placeholder.dataset.placeholder} — Tao’s link will be added soon.`); return; }
    const backTop = event.target.closest('[data-back-top]');
    if (backTop) { event.preventDefault(); main.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' }); return; }
    if (event.target.closest('[data-web-info]')) { showWebInfo(); return; }
    if (event.target.closest('[data-scroll-work]')) { event.preventDefault(); document.querySelector('#selected-work')?.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' }); return; }
    const projectLink = event.target.closest('[data-project]');
    if (projectLink && projectLink.dataset.mode === 'overlay' && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
      event.preventDefault();
      openProject(projectLink.dataset.project, projectLink.closest('.work-card'));
      return;
    }
    const filter = event.target.closest('[data-filter]');
    if (filter) {
      activeFilter = filter.dataset.filter;
      const y = window.scrollY;
      renderRoute('/vfx', { preserveScroll: true });
      window.scrollTo({ top: y, behavior: 'instant' });
      main.querySelector(`[data-filter="${activeFilter}"]`)?.focus({ preventScroll: true });
      return;
    }
    const photographyFilter = event.target.closest('[data-photo-filter]');
    if (photographyFilter) {
      photoFilter = photographyFilter.dataset.photoFilter;
      renderRoute('/photography', { preserveScroll: true });
      main.querySelector(`[data-photo-filter="${photoFilter}"]`)?.focus({ preventScroll: true });
      return;
    }
    const photo = event.target.closest('[data-photo]');
    if (photo) { showPhoto(Number(photo.dataset.photo)); return; }
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin || target.hash) return;
    const section = target.pathname.split('/').filter(Boolean)[0];
    if (section && !siteSections.has(section)) return;
    event.preventDefault();
    navigate(target.pathname + target.search);
  });

  document.addEventListener('submit', event => {
    if (event.target.id === 'vfx-access-form') {
      event.preventDefault();
      unlockVfx(event.target);
      return;
    }
    if (event.target.id !== 'contact-form') return;
    event.preventDefault();
    const form = event.target;
    if (!form.reportValidity()) return;
    const status = form.querySelector('#form-status');
    if (!data.email) {
      status.textContent = 'This preview isn’t connected to an email address yet. Your message has not been sent.';
      return;
    }
    const values = new FormData(form);
    const subject = values.get('subject') || `Portfolio inquiry from ${values.get('name')}`;
    const body = `${values.get('message')}\n\nFrom: ${values.get('name')}\nEmail: ${values.get('email')}`;
    location.href = `mailto:${data.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    status.textContent = 'Continue in your email app to review and send your message.';
  });

  overlay.querySelector('.overlay-close').addEventListener('click', requestClose);
  overlay.addEventListener('cancel', event => { event.preventDefault(); requestClose(); });
  overlay.addEventListener('click', event => {
    const next = event.target.closest('[data-overlay-next]');
    if (next) {
      event.preventDefault();
      const project = getProject(next.dataset.overlayNext);
      if (!project) return;
      overlayState.id = project.id;
      history.replaceState({ ...history.state, overlayProject: project.id }, '', cleanRoute(`/vfx/${project.id}`));
      overlayScroll.innerHTML = projectPage(project, true);
      overlayScroll.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      document.title = `${project.title} — Tao Luo`;
    }
    if (event.target.closest('[data-overlay-all]')) {
      event.preventDefault();
      history.replaceState(null, '', '/vfx/');
      finishClose();
    }
  });
  photoOverlay.querySelector('.photo-close').addEventListener('click', () => photoOverlay.close());
  photoOverlay.querySelector('.photo-prev').addEventListener('click', () => showPhoto(activePhoto - 1));
  photoOverlay.querySelector('.photo-next').addEventListener('click', () => showPhoto(activePhoto + 1));
  photoOverlay.addEventListener('close', () => document.body.classList.remove('modal-open'));
  webInfoDialog.querySelector('.web-info-close').addEventListener('click', () => webInfoDialog.close());
  webInfoDialog.addEventListener('close', () => {
    if (!overlay.open && !photoOverlay.open) document.body.classList.remove('modal-open');
  });
  webInfoDialog.addEventListener('click', event => {
    if (event.target !== webInfoDialog) return;
    const bounds = webInfoDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) webInfoDialog.close();
  });
  photoOverlay.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); showPhoto(activePhoto - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); showPhoto(activePhoto + 1); }
  });

  const themeToggle = document.querySelector('#theme-toggle');
  function syncTheme() {
    const isDark = document.documentElement.dataset.theme === 'dark';
    themeToggle.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
    themeToggle.title = `Switch to ${isDark ? 'light' : 'dark'} mode`;
    themeToggle.setAttribute('aria-pressed', String(!isDark));
    document.querySelector('meta[name="theme-color"]').content = isDark ? '#0a0a0b' : '#f0eee8';
  }
  themeToggle.addEventListener('click', () => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('tao-theme', document.documentElement.dataset.theme); } catch {}
    syncTheme();
  });
  document.querySelector('.mobile-menu-toggle').addEventListener('click', event => {
    const button = event.currentTarget;
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    document.querySelector('#primary-nav').classList.toggle('is-open', open);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      document.querySelector('#primary-nav').classList.remove('is-open');
      document.querySelector('.mobile-menu-toggle').setAttribute('aria-expanded', 'false');
    }
  });

  window.addEventListener('popstate', async () => {
    if (overlay.open) { await finishClose(); return; }
    if (history.state?.overlayProject) {
      const state = history.state;
      renderRoute(state.backgroundRoute || '/');
      window.scrollTo({ top: state.scrollY || 0, behavior: 'instant' });
      const source = main.querySelector(`[data-card="${state.overlayProject}"]`);
      openProject(state.overlayProject, source, { fromHistory: true });
      return;
    }
    if (getRoute() !== renderedRoute) renderRoute();
  });
  window.addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/')) return;
    migrateLegacyRoute();
    if (overlay.open || closing || history.state?.overlayProject) return;
    if (getRoute() !== renderedRoute) renderRoute();
  });

  migrateLegacyRoute();
  renderFooter();
  syncTheme();
  renderRoute();
})();
