// Home page hero photo slideshow: crossfades the photos in #heroSlides.
// The page template re-renders the body after load, so this (re)binds whenever a
// fresh #heroSlides appears.
(function () {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = null;

  function init() {
    const wrap = document.getElementById('heroSlides');
    const dotsBox = document.getElementById('heroDots');
    if (!wrap || !dotsBox || wrap.dataset.ready) return;
    const slides = Array.from(wrap.querySelectorAll('[data-slide]'));
    if (slides.length < 2) return;
    wrap.dataset.ready = '1';
    clearInterval(timer);
    let i = 0;

    const dots = slides.map((_, n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Photo ${n + 1} of ${slides.length}`);
      b.style.cssText = 'width:9px;height:9px;padding:0;border:0;border-radius:50%;cursor:pointer;background:#fff;transition:opacity .3s,transform .3s;box-shadow:0 1px 4px rgba(0,0,0,.35)';
      b.addEventListener('click', () => { show(n); restart(); });
      dotsBox.append(b);
      return b;
    });

    function show(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => {
        s.style.opacity = k === i ? '1' : '0';
        if (k === i) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
        if (k === (i + 1) % slides.length) s.loading = 'eager'; // warm up the next photo
      });
      dots.forEach((d, k) => {
        d.style.opacity = k === i ? '1' : '.55';
        d.style.transform = k === i ? 'scale(1.25)' : 'none';
        d.setAttribute('aria-current', k === i ? 'true' : 'false');
      });
    }
    function restart() {
      clearInterval(timer);
      if (!reduce && !document.hidden) timer = setInterval(() => (wrap.isConnected ? show(i + 1) : clearInterval(timer)), 5500);
    }
    const box = wrap.parentElement;
    box.addEventListener('mouseenter', () => clearInterval(timer));
    box.addEventListener('mouseleave', restart);
    document.addEventListener('visibilitychange', () => { if (wrap.isConnected) (document.hidden ? clearInterval(timer) : restart()); });
    show(0);
    restart();
  }

  new MutationObserver(init).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', init);
  init();
})();
