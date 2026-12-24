// The moving photo row (photos are listed in photos.js) and sections that fade in on scroll.
(function () {
  'use strict';
  const track = document.querySelector('[data-strip]');
  // Two passes so the loop is seamless.
  [false, true].forEach((copy) => window.KAMSA_STRIP.forEach((p) => {
    const img = document.createElement('img');
    img.src = 'photos/' + p.file;
    img.alt = copy ? '' : p.alt;
    track.append(img);
  }));
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--w', i * 0.12 + 's');
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  });
  document.querySelectorAll('[data-rv]').forEach((n) => io.observe(n));
})();
