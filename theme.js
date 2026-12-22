// Runs before the page is drawn, so a visitor's own choice of light or dark never flashes.
document.documentElement.classList.add('js');
try { const m = localStorage.getItem('mode'); if (m === 'light' || m === 'dark') document.documentElement.dataset.theme = m; } catch (e) {}
// Only the front page supplies posters. An app link supplies its own picture.
(() => {
  const posters = document.currentScript?.dataset;
  if (!posters?.mac || location.hash) return;
  const android = navigator.userAgentData?.platform === 'Android' || /Android/i.test(navigator.userAgent);
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = android ? posters.android : posters.mac;
  link.fetchPriority = 'high';
  document.head.append(link);
})();
