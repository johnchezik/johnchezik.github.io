{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const night = matchMedia('(prefers-color-scheme: dark)'), tiny = matchMedia('(max-width: 700px)'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const on = (mq, f) => mq.addEventListener ? mq.addEventListener('change', f) : mq.addListener(f);
const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches;

/* Films: a closer, smaller one on a phone; playing only while it can be seen. */
const play = v => { if (!calm && !v.dataset.held) { const p = v.play(); if (p) p.catch(() => {}); } };
const films = () => $$('video[data-wide]').forEach(v => {
  const src = tiny.matches ? v.dataset.small : v.dataset.wide;
  if (v.dataset.now === src) return;
  v.dataset.now = src;
  v.poster = tiny.matches ? v.dataset.posterSmall : v.dataset.posterWide;
  v.src = src;
  if (v.dataset.seen) play(v);
});
/* While the other theme's picture is on its way, show nothing rather than a white picture on a dark page. */
const swap = () => $$('picture').forEach(p => {
  const i = p.querySelector('img');
  if (!p.querySelector('source[data-auto]') || i.complete || !i.currentSrc || i.classList.contains('swap')) return;
  const show = () => i.classList.remove('swap');
  i.classList.add('swap');
  i.addEventListener('load', show, { once: true });
  i.addEventListener('error', show, { once: true });
});
let painted = false;
/* A chosen theme overrides the device's own, so the night pictures are switched by hand. */
const paint = () => {
  $$('source[data-auto]').forEach(s => { s.media = !root.dataset.theme ? s.dataset.auto : dark() ? s.dataset.shape || 'all' : 'not all'; });
  $$('meta[name=theme-color]').forEach(m => { m.removeAttribute('media'); m.content = dark() ? '#090b0f' : '#ffffff'; });
  films();
  if (painted) { setTimeout(swap); requestAnimationFrame(swap); }
  painted = true;
};
if ('IntersectionObserver' in window) {
  const seen = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) { v.dataset.seen = 1; play(v); } else { delete v.dataset.seen; v.pause(); } }), { rootMargin: '80px' });
  $$('video[data-wide]').forEach(v => seen.observe(v));
  const spot = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$('#nav a').forEach(a => a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-30% 0px -60% 0px' });
  $$('.app,.hero').forEach(s => spot.observe(s));
}
const button = (st, held) => { st.setAttribute('aria-label', held ? 'Play the film' : 'Pause the film'); st.querySelector('path').setAttribute('d', held ? 'M4 2l11 7-11 7z' : 'M4 2h3.6v14H4zM10.4 2H14v14h-3.6z'); };
if (calm) $$('.stop').forEach(s => { s.closest('figure').querySelector('video').dataset.held = 1; button(s, true); });

const menu = $('#menu'), big = $('#big'), opener = $('#open'), mode = $('#mode');
if (opener && menu.showModal) {
  opener.addEventListener('click', () => { menu.showModal(); menu.focus(); });
  menu.addEventListener('click', e => { if (e.target.closest('a')) menu.close(); });
}
if (mode) mode.addEventListener('click', () => {
  const f = () => { const m = dark() ? 'light' : 'dark'; root.dataset.theme = m; try { localStorage.setItem('mode', m); } catch (e) {} paint(); };
  document.startViewTransition && !calm ? document.startViewTransition(f) : f();
});
document.addEventListener('click', e => {
  const z = e.target.closest('[data-full]'), st = e.target.closest('.stop');
  if (st) {
    const v = st.closest('figure').querySelector('video'), hold = !v.paused;
    if (hold) { v.dataset.held = 1; v.pause(); } else { delete v.dataset.held; const p = v.play(); if (p) p.catch(() => {}); }
    button(st, hold);
  }
  if (z) {
    const url = dark() && z.dataset.fullDark ? z.dataset.fullDark : z.dataset.full;
    if (!big.showModal) { location.href = url; return; }
    const i = big.querySelector('img'), small = z.querySelector('img');
    i.src = small.currentSrc || small.src; i.alt = z.dataset.caption;
    big.querySelector('p').textContent = z.dataset.caption;
    big.showModal(); big.focus();
    const full = new Image();
    full.onload = () => { if (big.open && i.alt === z.dataset.caption) i.src = url; };
    full.src = url;
  }
  if (big && e.target === big) big.close();
});
/* Links to the old website's sections still land in the right place. */
const OLD = { promail: 'mailman', 'mailman-android': 'mailman', 'clearflow-android': 'clearflow', barrack: 'barrack-nova', jezzball: 'corral', 'classic-jazz-ball': 'corral-classic', collection: 'mailman', apps: 'mailman' };
const old = () => { const id = OLD[location.hash.slice(1)]; if (id && $('#' + id)) location.replace('#' + id); };
addEventListener('hashchange', old); old();
on(night, paint); on(tiny, films); paint();
}
