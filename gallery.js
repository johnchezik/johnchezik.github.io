/* After hours — progressive enhancement of the complete server-rendered collection. */
(async () => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHTML = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let projects;
  try {
    const response = await fetch(document.body.dataset.catalogue);
    if (!response.ok) return;
    projects = await response.json();
    if (!Array.isArray(projects) || projects.length !== document.querySelectorAll('article.project').length) return;
  } catch (_) { return; }
  const dialog = $('#project-dialog');
  const film = $('.screen-film');
  // Phones get the 720-wide film copies; nothing has loaded yet (preload is none).
  if (matchMedia('(max-width: 800px)').matches) $$('video[data-src-mobile]').forEach(video => { video.src = video.dataset.srcMobile; });
  const motionControl = $('#motion-control');
  const cards = $$('.project-card');
  const groups = $$('.project-group');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let filter = 'all', currentProject = 0, lastOpener = null, returnHash = '';
  let heroVisible = false, activeCardFilm = null, motionOverride = null;
  try {
    const saved = sessionStorage.getItem('chezik-motion');
    motionOverride = saved === 'playing' ? true : saved === 'paused' ? false : null;
  } catch (_) {}
  const ambientAllowed = () => motionOverride === true || (motionOverride !== false && !reducedMotion.matches && !connection?.saveData);
  const heroAllowed = () => heroVisible && ambientAllowed() && !dialog.open && !document.hidden && !activeCardFilm;
  const saveMotion = value => {
    motionOverride = value;
    try { sessionStorage.setItem('chezik-motion', value ? 'playing' : 'paused'); } catch (_) {}
  };
  function updateMotion() {
    motionControl.setAttribute('aria-pressed', String(!film.paused));
    motionControl.innerHTML = film.paused ? '<span aria-hidden="true">▶</span> Play film' : '<span aria-hidden="true">Ⅱ</span> Pause film';
  }
  async function syncHero() {
    if (!heroAllowed()) { film.pause(); return; }
    try {
      await film.play();
      if (!heroAllowed()) film.pause();
    } catch (_) { updateMotion(); }
  }
  film.addEventListener('playing', () => { film.classList.add('ready'); updateMotion(); });
  film.addEventListener('pause', updateMotion);
  film.addEventListener('error', () => { motionControl.textContent = 'Open full film ↗'; });
  motionControl.addEventListener('click', () => {
    if (film.error) { showProject($('#spotlight').dataset.id, motionControl); return; }
    if (film.paused) { saveMotion(true); stopCards(); syncHero(); }
    else { saveMotion(false); film.pause(); updateMotion(); }
  });
  new IntersectionObserver(entries => {
    heroVisible = entries[0].isIntersecting && entries[0].intersectionRatio >= .15;
    syncHero();
  }, {threshold:[0,.15]}).observe($('.render-stage'));
  function stopCards() {
    activeCardFilm = null;
    cards.forEach(card => $('video',card)?.pause());
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { film.pause(); stopCards(); $('video',dialog)?.pause(); }
    else syncHero();
  });
  reducedMotion.addEventListener('change', syncHero);
  connection?.addEventListener?.('change', syncHero);
  const cardVisibility = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || entry.intersectionRatio < .1) {
        const video = $('video',entry.target);
        if (activeCardFilm === video) activeCardFilm = null;
        video?.pause();
      }
    });
    syncHero();
  }, {threshold:[0,.1]});
  cards.forEach(card => {
    const video = $('video',card), button = $('[data-preview]',card);
    if (!video || !button) return;
    const p = projects.find(p => p.id === card.id);
    function updateButton() {
      button.setAttribute('aria-pressed',String(!video.paused));
      button.setAttribute('aria-label',`${video.paused ? 'Play' : 'Pause'} ${p.name} preview`);
      button.textContent = video.paused ? '▶ Play preview' : 'Ⅱ Pause preview';
    }
    video.addEventListener('playing', () => { video.classList.add('ready'); updateButton(); });
    video.addEventListener('pause', updateButton);
    video.addEventListener('error', () => {
      $('.film-status',card).innerHTML = `Preview unavailable. <a href="${escapeHTML(p.video)}">Open the film directly</a>.`;
      if (activeCardFilm === video) activeCardFilm = null;
      updateButton();
    });
    cardVisibility.observe(card);
    button.addEventListener('click', async () => {
      if (!video.paused) {
        video.pause(); activeCardFilm = null; updateButton(); syncHero(); return;
      }
      stopCards(); activeCardFilm = video; film.pause();
      $('.inline-footage',card).hidden = false;
      try {
        await video.play();
        if (activeCardFilm !== video || card.hidden || dialog.open || document.hidden) video.pause();
      } catch (_) {
        $('.film-status',card).innerHTML = `Use the full view to play this film. <a href="${escapeHTML(p.video)}">Open film</a>.`;
        activeCardFilm = null; updateButton();
      }
    });
  });
  function applyFilter(value, persist = true) {
    const valid = $$('.filters button').map(button => button.dataset.filter);
    filter = valid.includes(value) ? value : 'all';
    stopCards();
    cards.forEach(card => { card.hidden = filter !== 'all' && card.dataset.category !== filter; });
    groups.forEach(group => { group.hidden = filter !== 'all' && group.dataset.category !== filter; });
    $$('.filters button').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.filter === filter)));
    const selected = projects.filter(p => filter === 'all' || p.category === filter);
    $('#collection-count').textContent = `${selected.length} project${selected.length === 1 ? '' : 's'}`;
    if (persist) { try { localStorage.setItem('chezik.filter',filter); } catch (_) {} }
    syncHero();
  }
  $$('.filters button').forEach(button => button.addEventListener('click', () => applyFilter(button.dataset.filter)));
  function replaceHash(hash) {
    try { history.replaceState(null,'',location.pathname + location.search + hash); } catch (_) {}
  }
  function showProject(id, opener = null, changeHash = true) {
    const index = projects.findIndex(p => p.id === id);
    if (index < 0) return;
    const wasOpen = dialog.open;
    if (!wasOpen) {
      returnHash = projects.some(p => '#'+p.id === location.hash) ? '#collection' : location.hash;
      lastOpener = opener || $(`[data-open="${id}"]`);
    }
    const card = document.getElementById(id);
    if (card?.hidden || card?.closest('.project-group')?.hidden) applyFilter('all');
    currentProject = index;
    const p = projects[index];
    film.pause(); stopCards(); $('video',dialog)?.pause();
    $('.dialog-position').textContent = `${String(index+1).padStart(2,'0')} / ${projects.length} · THE COLLECTION`;
    $('.dialog-content').innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${escapeHTML(p.name)}</h2><p>${escapeHTML(p.meta)}</p></div>
      <div class="dialog-media">${p.video ? `<video controls playsinline preload="metadata" poster="${escapeHTML(p.poster)}" src="${escapeHTML(p.video)}" aria-label="${escapeHTML(p.name)} gameplay film"><track kind="captions" src="${escapeHTML(p.captions)}" srclang="en" label="English" default></video>` : `<img class="${p.fit==='icon'?'icon':''}" src="${escapeHTML(p.poster)}" width="${p.width}" height="${p.height}" alt="${escapeHTML(p.alt)}">`}</div>
      <p class="dialog-footage">${escapeHTML(p.footage || p.mediaCaption || (p.fit==='icon'?'Original app icon':p.id==='promail'?'Concept artwork':'Real interface · Sample content'))}</p>
      <div class="dialog-copy"><div><h3>${escapeHTML(p.short)}</h3><p>${escapeHTML(p.desc)}</p></div><div><ul>${p.bullets.map(b=>`<li>${escapeHTML(b)}</li>`).join('')}</ul><p class="project-note">${escapeHTML(p.note)}</p></div></div>
      ${p.video ? `<p class="dialog-direct"><a href="${escapeHTML(p.video)}">Open film directly ↗</a></p>`:''}`;
    if (!wasOpen) { dialog.showModal(); document.body.classList.add('body-locked'); }
    dialog.scrollTop = 0;
    if (changeHash) replaceHash('#'+id);
  }
  function closeProject() { dialog.close(); }
  document.addEventListener('click',e => {
    const button = e.target.closest('[data-open]');
    if (button) showProject(button.dataset.open,button);
  });
  $('#close-dialog').addEventListener('click',closeProject);
  const moveProject = delta => showProject(projects[(currentProject+delta+projects.length)%projects.length].id);
  $('#previous-project').addEventListener('click',()=>moveProject(-1));
  $('#next-project').addEventListener('click',()=>moveProject(1));
  dialog.addEventListener('click',e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeProject();
  });
  dialog.addEventListener('close',() => {
    $('video',dialog)?.pause(); document.body.classList.remove('body-locked');
    if (projects.some(p => '#'+p.id === location.hash)) replaceHash(returnHash);
    if (lastOpener?.isConnected) lastOpener.focus({preventScroll:true});
    syncHero();
  });
  dialog.addEventListener('keydown',e => {
    if (e.target.tagName === 'VIDEO') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); moveProject(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); moveProject(1); }
  });
  function followHash() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    if (projects.some(p => p.id === id)) showProject(id,null,false);
    else {
      if (dialog.open) dialog.close();
      if (['games','tools','android','concept','arcade'].includes(id)) {
        applyFilter(id === 'arcade' ? 'games' : id); $('#collection').scrollIntoView();
      }
    }
  }
  document.documentElement.classList.add('js');
  let saved = 'all';
  try { saved = localStorage.getItem('chezik.filter') || 'all'; } catch (_) {}
  applyFilter(saved); updateMotion(); followHash();
  addEventListener('hashchange',followHash);
})();
