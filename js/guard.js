// drivechirp.com can't be shown inside another site's frame (clickjacking). GitHub Pages can't send a
// frame-ancestors header, so the page hides itself and breaks out instead.
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location = window.location.href; } catch (e) { /* cross-origin parent: stay hidden */ }
}
