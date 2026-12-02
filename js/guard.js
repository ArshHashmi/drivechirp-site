// drivechirp.com can't be shown inside another site's frame (clickjacking). GitHub Pages can't send a
// frame-ancestors header, so the page hides itself and breaks out instead.
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location = window.location.href; } catch (e) { /* cross-origin parent: stay hidden */ }
}

// Phones: close the menu after a link in it is tapped (same-page links don't reload), or on Escape.
document.addEventListener('click', (e) => { const a = e.target.closest('.menu-panel a'); if (a) a.closest('details').open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('details.menu[open]').forEach((d) => (d.open = false)); });
