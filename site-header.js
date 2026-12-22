// Shared header and footer behavior for every page.
// The header stays pinned at the top; once the visitor scrolls down a little it
// eases into a slimmer version (smaller logo, less padding), and grows back at the top.
(function () {
  'use strict';
  if (window.__kamsaHeader) return;
  window.__kamsaHeader = true;

  const style = document.createElement('style');
  style.id = 'kamsa-header-style';
  style.textContent = `
    header.kh, header.site-header { transition: padding .38s cubic-bezier(.16,1,.3,1), min-height .38s cubic-bezier(.16,1,.3,1); }
    header.kh img, header.site-header > .logo img { transition: width .38s cubic-bezier(.16,1,.3,1); }
    html.kamsa-scrolled header.kh, html.kamsa-scrolled header.site-header { padding-top: 8px !important; padding-bottom: 8px !important; min-height: 0; }
    html.kamsa-scrolled header.kh img, html.kamsa-scrolled header.site-header > .logo img { width: 180px !important; height: auto !important; }
    @media (max-width: 1100px) {
      html.kamsa-scrolled header.kh img, html.kamsa-scrolled header.site-header > .logo img { width: 140px !important; }
    }
    @media (prefers-reduced-motion: reduce) {
      header.kh, header.site-header, header.kh img, header.site-header > .logo img { transition: none; }
    }
  `;
  document.head.appendChild(style);

  // Menus: tap to open on touch screens; the phone menu button opens the whole list.
  // Listening on the document works even when a page draws its header late.
  document.addEventListener('click', (e) => {
    const top = e.target.closest('.kh-top');
    document.querySelectorAll('.kh-dd').forEach((d) => {
      const open = Boolean(top) && d.contains(top) && !d.classList.contains('open');
      d.classList.toggle('open', open);
      d.firstElementChild.setAttribute('aria-expanded', String(open));
    });
    const menu = e.target.closest('.kh-menu');
    const header = document.querySelector('header.kh');
    if (!header) return;
    if (menu) menu.setAttribute('aria-expanded', String(header.classList.toggle('open')));
    else if (e.target.closest('header.kh nav a')) header.classList.remove('open');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.kh-dd.open, header.kh.open').forEach((n) => n.classList.remove('open'));
    if (document.activeElement && document.activeElement.closest('.kh-dd')) document.activeElement.blur();
  });

  // Two thresholds so the header doesn't flicker when the page sits right at the edge.
  const ON = 48;
  const OFF = 8;
  const root = document.documentElement;
  let ticking = false;
  function update() {
    ticking = false;
    const y = window.scrollY || root.scrollTop || 0;
    if (y > ON) root.classList.add('kamsa-scrolled');
    else if (y < OFF) root.classList.remove('kamsa-scrolled');
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();

  // A link such as index.html#chapters arrives before the page template has drawn that
  // section, so go to it once it exists, and again after the photos above it have loaded.
  const id = decodeURIComponent(window.location.hash.slice(1));
  let moved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((type) => window.addEventListener(type, () => { moved = true; }, { passive: true, once: true }));
  function goToSection() {
    const el = id && document.getElementById(id);
    if (!el || el.closest('x-dc') || moved) return false;
    el.scrollIntoView({ behavior: 'instant', block: 'start' });
    return true;
  }
  if (id) {
    const wait = new MutationObserver(() => { if (goToSection()) wait.disconnect(); });
    wait.observe(root, { childList: true, subtree: true });
    window.setTimeout(() => wait.disconnect(), 10000);
    window.addEventListener('load', () => window.setTimeout(goToSection, 300));
  }
})();
