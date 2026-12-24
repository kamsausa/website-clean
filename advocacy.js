// Advocacy and K-Meds Talk: a moving row of every episode cover, and partner organizations.
(function () {
  'use strict';
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const row = document.querySelector('[data-episodes]');
  // Two passes so the loop is seamless. The episode list is in kmeds-episodes.js.
  [false, true].forEach((copy) => window.KAMSA_EPISODES.forEach((ep) => {
    const a = make('a', 'ep');
    a.href = 'https://youtu.be/' + ep.id;
    a.target = '_blank';
    a.rel = 'noreferrer';
    if (copy) { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); }
    const img = make('img');
    const small = 'https://i.ytimg.com/vi/' + ep.id + '/hqdefault.jpg';
    // YouTube sends a tiny gray picture when a video has no sharp cover; use the smaller one then.
    img.addEventListener('load', () => { if (img.naturalWidth <= 120 && img.src !== small) img.src = small; });
    img.addEventListener('error', () => { if (img.src !== small) img.src = small; });
    img.src = 'https://i.ytimg.com/vi/' + ep.id + '/maxresdefault.jpg';
    img.alt = '';
    a.append(img, make('strong', '', 'Episode ' + ep.n), make('span', '', ep.guest));
    row.append(a);
  }));
  const allies = ['APAMSA', 'NMDP', 'Minkwon'];
  Promise.resolve(window.__CHAPTERS).then((data) => data.PARTNERS.filter((p) => allies.includes(p.abbr)).forEach((p) => {
    const item = make('div');
    item.append(make('dt', '', p.name), make('dd', '', p.blurb));
    document.querySelector('[data-allies]').append(item);
  }));
})();
