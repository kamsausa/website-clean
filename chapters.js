// Regional Chapters page: one card per chapter, from chapters-data.js.
(function () {
  'use strict';
  const list = document.querySelector('[data-chapters]');
  const make = (tag, text) => { const n = document.createElement(tag); if (text) n.textContent = text; return n; };
  Promise.resolve(window.__CHAPTERS).then((data) => data.CHAPTERS.forEach((c) => {
    const card = make('article');
    const link = make('a', 'Visit chapter');
    link.className = 'btn';
    link.href = 'chapter.html#' + c.slug;
    link.setAttribute('aria-label', 'Visit the ' + c.name + ' chapter');
    card.append(make('h2', c.name), make('p', c.schools.length + ' member schools'), link);
    list.append(card);
  }));
})();
