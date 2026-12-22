// Every photo of KAMSA members on the site is chosen here.
//
// To add or change a photo:
//   1. Upload the picture to the "photos" folder. Best: a JPG at least 1600 pixels wide.
//   2. Find its spot below and put the file name between the quotes after "file".
//   3. Describe the photo after "alt" (read aloud to people who can't see it).
//   "focus" is the part to keep when the photo is cropped: across, then down. "50% 50%" is the middle.
//
// To see the name of every photo spot on a page, add ?photos to its address,
// for example kamsaus.org/research.html?photos
//
// A spot with file: "" shows as a plain colored piece until you add a photo.
(function () {
  'use strict';

  const CONFERENCE = { file: 'home-01.jpg', alt: 'KAMSA members at the 2025 national conference', focus: '50% 75%' };
  const TALKING = { file: 'home-02.jpg', alt: 'KAMSA members talking at the KAMA 47th Annual Scientific Convention', focus: '50% 40%' };
  const VOLUNTEERS = { file: 'home-03.jpg', alt: 'KAMSA members volunteering at a health screening', focus: '50% 50%' };
  const WHITE_COATS = { file: 'home-04.jpg', alt: 'KAMSA members in white coats at the KAMA 51st Scientific Convention', focus: '45% 80%' };
  const BOSTON = { file: 'home-05.jpg', alt: 'KAMSA members at the KAMA 51st Scientific Convention in Boston', focus: '50% 60%' };
  const CHICAGO = { file: 'home-chicago-welcome.jpg', alt: 'KAMSA members at a Chicago welcome event on a rooftop at night', focus: '50% 62%' };
  const COMMUNITY = { file: 'home-community-event.jpg', alt: 'A KAMSA member in a white coat talking with a visitor at an outdoor community event', focus: '60% 40%' };
  const HEALTH_FAIR = { file: 'home-nynj-health-fair.jpg', alt: 'KAMSA members with KAMPANY and NYKNA at a New York and New Jersey health fair', focus: '50% 40%' };
  const BOOTH = { file: 'conference-booth.jpg', alt: 'KAMSA members at a conference table', focus: '60% 50%' };
  const FIVE = { file: 'group-of-five.jpg', alt: 'Five people with conference badges, arms around each other', focus: '35% 50%' };
  const EMPTY = { file: '', alt: '' };

  // The moving row of photos at the top of the home page, in this order. Add as many as you like.
  const STRIP = [CONFERENCE, BOSTON, WHITE_COATS, HEALTH_FAIR, VOLUNTEERS, TALKING, COMMUNITY, CHICAGO];
  window.KAMSA_STRIP = STRIP;

  const PHOTOS = {
    // Home page
    'home-hero-1': TALKING,
    'home-hero-2': { ...VOLUNTEERS, focus: '70% 50%' },
    'home-hero-3': CONFERENCE,
    'home-hero-4': COMMUNITY,
    'home-research-1': BOOTH,
    'home-research-2': EMPTY,
    'home-research-3': { ...VOLUNTEERS, focus: '40% 60%' },
    'join-1': WHITE_COATS,
    'join-2': FIVE,
    'join-3': { ...CHICAGO, focus: '42% 62%' },
    // Inside the letters A, M, and A at the bottom of the home page
    'footer-1': { ...CONFERENCE, focus: '50% 80%' },
    'footer-2': { ...BOSTON, focus: '50% 75%' },
    'footer-3': { ...WHITE_COATS, focus: '45% 85%' },

    // Research page
    'research-hero-1': BOSTON,
    'research-hero-2': BOOTH,
    'research-hero-3': TALKING,
    'research-hero-4': CHICAGO,
    'research-band-1': EMPTY,
    'research-band-2': EMPTY,
    'research-band-3': EMPTY,

    // Advocacy page
    'advocacy-hero-1': COMMUNITY,
    'advocacy-hero-2': VOLUNTEERS,
    'advocacy-hero-3': HEALTH_FAIR,
    'advocacy-hero-4': TALKING,
    'advocacy-band-1': EMPTY,
    'advocacy-band-2': EMPTY,
    'advocacy-band-3': EMPTY,

    // Leadership, Partners, and Membership pages
    'leadership-1': BOSTON,
    'leadership-2': FIVE,
    'leadership-3': TALKING,
    'partners-1': WHITE_COATS,
    'partners-2': BOOTH,
    'partners-3': TALKING,
    'membership-1': CONFERENCE,
    'membership-2': CHICAGO,
    'membership-3': COMMUNITY,

    // Chapter pages. Each chapter has three spots: "chapter-<name>-1", "-2", and "-3".
    // <name> is the last part of that chapter's address, such as texas or southern-california.
    // Example: 'chapter-texas-1': { file: 'texas-dinner.jpg', alt: 'Texas chapter dinner', focus: '50% 50%' },
  };

  // ---------------------------------------------------------------------------
  // Nothing below needs editing to change photos.
  // ---------------------------------------------------------------------------
  const showNames = new URLSearchParams(window.location.search).has('photos');
  document.documentElement.classList.toggle('show-photo-names', showNames);

  function image(photo, decorative) {
    const img = document.createElement('img');
    img.alt = decorative ? '' : photo.alt;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.style.objectPosition = photo.focus || '50% 50%';
    img.src = 'photos/' + photo.file;
    return img;
  }

  // What each spot shows now. Kept here, not on the element, because the page
  // template removes attributes it doesn't know when it redraws.
  const shown = new WeakMap();

  function fillSpot(el) {
    const key = el.dataset.photo;
    if (shown.get(el) === key) return;
    shown.set(el, key);
    el.replaceChildren();
    const photo = PHOTOS[key];
    if (photo && photo.file) el.append(image(photo, el.closest('[role="img"]')));
    if (showNames && key) {
      const name = document.createElement('span');
      name.className = 'photo-name';
      name.textContent = key;
      el.append(name);
    }
  }

  function fillStrip(strip) {
    if (strip.childElementCount) return;
    STRIP.forEach((photo) => {
      const item = document.createElement('div');
      item.append(image(photo));
      strip.append(item);
    });
    const nav = document.querySelector('[data-photo-strip-nav]');
    if (!nav) return;
    const buttons = Array.from(nav.querySelectorAll('button'));
    const update = () => {
      buttons[0].disabled = strip.scrollLeft < 8;
      buttons[1].disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8;
    };
    buttons.forEach((b) => b.addEventListener('click', () => {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      strip.scrollBy({ left: Number(b.dataset.dir) * strip.clientWidth * 0.6, behavior: calm ? 'auto' : 'smooth' });
    }));
    strip.addEventListener('scroll', update, { passive: true });
    strip.addEventListener('load', update, true); // the row grows as its photos arrive
    window.addEventListener('resize', update);
    update();
  }

  // Skip the <x-dc> template: the page is drawn from it, so photos put there would be drawn twice.
  function fill() {
    document.querySelectorAll('[data-photo]').forEach((el) => { if (!el.closest('x-dc')) fillSpot(el); });
    document.querySelectorAll('[data-photo-strip]').forEach((el) => { if (!el.closest('x-dc')) fillStrip(el); });
  }

  // The page template draws the page after load, and chapter pages change without reloading.
  new MutationObserver(fill).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-photo'] });
  fill();
})();
