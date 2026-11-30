// opportunities.html — the members-only Opportunities Database.
// list_opportunities() only answers active members and admins, and only returns
// published listings with their public fields.
(function () {
  'use strict';
  const K = window.KAMSA;
  const { $, el } = K;
  const sb = K.sb();
  const msg = $('#message');
  let items = [];

  $('#logout').addEventListener('click', K.signOut);
  sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') K.go(K.PAGES.login); });

  const DAY = 864e5;
  function today() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function parseDay(iso) { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
  const fmt = (d, opts) => d.toLocaleDateString('en-US', opts || { month: 'short', day: 'numeric', year: 'numeric' });

  // Whether a listing's deadline has passed (only fixed deadlines close).
  function isClosed(o) {
    const d = parseDay(o.deadline);
    return o.deadline_type === 'Fixed' && d && d < today();
  }
  function dueBadge(o) {
    const d = parseDay(o.deadline);
    if (o.deadline_type === 'Rolling') return el('span', { class: 'due' }, 'Rolling', el('small', {}, 'apply anytime'));
    if (!d || o.deadline_type === 'TBD') return el('span', { class: 'due' }, 'Deadline TBA');
    if (o.deadline_type === 'Estimated (prior cycle)') {
      return el('span', { class: 'due' }, `Next cycle · ~${fmt(d, { month: 'short', year: 'numeric' })}`, el('small', {}, 'estimated from last year'));
    }
    const days = Math.round((d - today()) / DAY);
    if (days < 0) return el('span', { class: 'due closed' }, `Closed ${fmt(d)}`);
    const left = days === 0 ? 'due today' : days === 1 ? '1 day left' : `${days} days left`;
    return el('span', { class: 'due' + (days <= 14 ? ' soon' : '') }, `Due ${fmt(d)}`, el('small', {}, left));
  }

  function sortKey(o) {
    // Open fixed deadlines first by date, then estimated, rolling, TBA, closed last.
    const d = parseDay(o.deadline);
    if (isClosed(o)) return [4, -d];
    if (o.deadline_type === 'Fixed' && d) return [0, +d];
    if (o.deadline_type === 'Estimated (prior cycle)' && d) return [1, +d];
    if (o.deadline_type === 'Rolling') return [2, 0];
    return [3, 0];
  }

  function filtered() {
    const q = $('#q').value.trim().toLowerCase();
    const cat = $('#fCat').value;
    const aud = $('#fAud').value;
    const showClosed = $('#fClosed').checked;
    const sort = $('#fSort').value;
    const rows = items.filter((o) => {
      if (!showClosed && isClosed(o)) return false;
      if (cat && o.category !== cat) return false;
      if (aud && !(o.audience || []).includes(aud)) return false;
      if (!q) return true;
      return [o.title, o.organization, o.description, o.eligibility, o.benefit, o.category].join(' ').toLowerCase().includes(q);
    });
    if (sort === 'title') rows.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === 'new') rows.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    else rows.sort((a, b) => { const x = sortKey(a); const y = sortKey(b); return x[0] - y[0] || x[1] - y[1] || a.title.localeCompare(b.title); });
    return rows;
  }

  function render() {
    const rows = filtered();
    const closed = items.filter(isClosed).length;
    $('#count').textContent = `${rows.length} ${rows.length === 1 ? 'opportunity' : 'opportunities'}` +
      (!$('#fClosed').checked && closed ? ` · ${closed} past deadline hidden` : '');
    const list = $('#list');
    if (!rows.length) {
      list.replaceChildren(el('div', { class: 'card', style: 'grid-column:1/-1' },
        el('p', { style: 'margin:0' }, items.length ? 'Nothing matches these filters. Try clearing the search or choosing another category.' : 'No opportunities are posted yet.')));
      return;
    }
    list.replaceChildren(...rows.map((o) => {
      const link = K.safeHttpsUrl(o.link_url);
      return el('article', { class: 'opp' },
        el('div', { class: 'opp-top' },
          el('div', {}, el('span', { class: 'opp-cat' }, o.category)),
          dueBadge(o)),
        el('h2', {}, o.title),
        o.organization ? el('p', { class: 'org' }, o.organization) : null,
        o.benefit ? el('p', { class: 'benefit' }, o.benefit) : null,
        o.description ? el('p', { class: 'desc' }, o.description) : null,
        o.eligibility ? el('details', {}, el('summary', {}, 'Eligibility & requirements'), el('p', {}, o.eligibility)) : null,
        (o.audience || []).length ? el('div', { class: 'opp-tags' }, ...o.audience.map((a) => el('span', { class: 'tag' }, a))) : null,
        link ? el('div', { class: 'actions' }, el('a', { class: 'btn btn-primary btn-small', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Learn more ↗')) : null);
    }));
  }

  ['#q'].forEach((s) => $(s).addEventListener('input', render));
  ['#fCat', '#fAud', '#fSort', '#fClosed'].forEach((s) => $(s).addEventListener('change', render));

  (async function init() {
    const state = await K.getState({ verify: true });
    if (state.stage === 'signed_out' || state.stage === 'unconfirmed' || state.stage === 'needs_profile') {
      return K.go(K.pageForStage(state.stage));
    }
    $('#loading').hidden = true;
    $('#adminLink').hidden = !state.isAdmin;
    if (state.stage !== 'active' && !state.isAdmin) {
      $('#lockedText').textContent = state.stage === 'pending'
        ? "The Opportunities Database opens as soon as the national board approves your membership."
        : state.stage === 'lapsed'
          ? 'Your membership has lapsed. Renew from the member portal to get the Opportunities Database back.'
          : 'The Opportunities Database is for active KAMSA members.';
      $('#locked').hidden = false;
      return;
    }
    const { data, error } = await sb.rpc('list_opportunities');
    if (error) throw error;
    items = data || [];
    const cats = Array.from(new Set(items.map((o) => o.category))).sort();
    $('#fCat').append(...cats.map((c) => el('option', { value: c }, c)));
    const auds = ['All medical students', 'MS1–MS2', 'MS3–MS4', 'Premed / Undergrad', 'Residents / Alumni', 'Regional chapter leaders', 'National Board']
      .filter((a) => items.some((o) => (o.audience || []).includes(a)));
    $('#fAud').append(...auds.map((a) => el('option', { value: a }, a)));
    $('#oppArea').hidden = false;
    render();
  })().catch((err) => {
    $('#loading').hidden = true;
    K.showMessage(msg, K.friendlyError(err, 'Opportunities could not be loaded. Please refresh the page.'), 'error');
  });
})();
