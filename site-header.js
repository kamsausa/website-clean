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
    header[data-r~="hdr"], header.site-header {
      transition: padding .38s cubic-bezier(.16,1,.3,1);
    }
    header[data-r~="hdr"] > a:first-child img, header.site-header > .logo img {
      transition: width .38s cubic-bezier(.16,1,.3,1), height .38s cubic-bezier(.16,1,.3,1);
    }
    html.kamsa-scrolled header[data-r~="hdr"], html.kamsa-scrolled header.site-header {
      padding-top: 10px !important; padding-bottom: 10px !important;
    }
    html.kamsa-scrolled header[data-r~="hdr"] > a:first-child img,
    html.kamsa-scrolled header.site-header > .logo img { width: 148px !important; height: auto !important; }
    @media (max-width: 760px) {
      html.kamsa-scrolled header[data-r~="hdr"], html.kamsa-scrolled header.site-header { padding-top: 7px !important; padding-bottom: 7px !important; gap: 4px !important; }
      html.kamsa-scrolled header[data-r~="hdr"] > a:first-child img,
      html.kamsa-scrolled header.site-header > .logo img { width: 104px !important; }
    }
    /* Site footer */
    footer.kfoot { margin-top: auto; background: transparent; font-family: inherit; }
    footer.kfoot a { text-decoration: none; transition: color .2s ease; }
    footer.kfoot a:hover { color: #c8102e !important; text-decoration: none; }
    @media (max-width: 1024px) {
      footer.kfoot [data-r~="kfgrid"] { grid-template-columns: repeat(4, minmax(0,1fr)) !important; row-gap: 36px !important; }
      footer.kfoot [data-r~="kfgrid"] > div:first-child { grid-column: 1 / -1; }
    }
    @media (max-width: 760px) {
      footer.kfoot { padding: 44px 18px 26px !important; }
      footer.kfoot [data-r~="kfgrid"] { grid-template-columns: repeat(2, minmax(0,1fr)) !important; gap: 30px 20px !important; }
      footer.kfoot [data-r~="kfbar"] { flex-direction: column-reverse; align-items: flex-start !important; }
    }
    @media (prefers-reduced-motion: reduce) {
      header[data-r~="hdr"], header.site-header, header[data-r~="hdr"] > a:first-child img, header.site-header > .logo img { transition: none; }
    }
  `;
  document.head.appendChild(style);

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
