// opportunities.html — the members-only Opportunities Database, laid out as an index
// grouped by when each listing closes. list_opportunities() only answers active members
// and admins, and only returns published listings with their public fields.
(function () {
  'use strict';
  const K = window.KAMSA;
  const { $, el } = K;
  const sb = K.sb();
  const msg = $('#message');
  const DAY = 864e5;
  let items = [];
  let category = '';
  let order = 'date';
  const open = new Set();

  // Keep the filter bar just under the sticky site header.
  const hdr = document.querySelector('.site-header');
  const setHdr = () => document.documentElement.style.setProperty('--hdr', `${hdr ? hdr.offsetHeight : 0}px`);
  setHdr();
  addEventListener('resize', setHdr);

  $('#logout').addEventListener('click', K.signOut);
  sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') K.go(K.PAGES.login); });

  // ---- Dates ----
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const parseDay = (iso) => { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const mon = (d) => d.toLocaleDateString('en-US', { month: 'short' });
  const daysLeft = (o) => Math.round((parseDay(o.deadline) - today()) / DAY);
  const isClosed = (o) => o.deadline_type === 'Fixed' && o.deadline && daysLeft(o) < 0;
  const isOpenFixed = (o) => o.deadline_type === 'Fixed' && o.deadline && daysLeft(o) >= 0;
  function leftLabel(n) { return n === 0 ? 'Due today' : n === 1 ? '1 day left' : `${n} days left`; }

  // Which group a listing belongs to, and the order groups appear in.
  function groupOf(o) {
    if (isClosed(o)) return { key: 'z-past', label: 'Deadline passed' };
    if (isOpenFixed(o)) {
      const d = parseDay(o.deadline);
      return { key: `a-${o.deadline.slice(0, 7)}`, label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
    }
    if (o.deadline_type === 'Estimated (prior cycle)' && o.deadline) return { key: 'b-est', label: 'Next cycle · estimated from last year' };
    if (o.deadline_type === 'Rolling') return { key: 'c-roll', label: 'Rolling · apply anytime' };
    return { key: 'd-tba', label: 'Dates not announced yet' };
  }
  function dateCell(o) {
    const d = parseDay(o.deadline);
    if (isOpenFixed(o)) {
      return el('div', { class: 'od-date num' + (daysLeft(o) <= 14 ? ' soon' : '') },
        el('b', {}, String(d.getDate())), el('i', {}, `${mon(d)} ${d.getFullYear()}`));
    }
    if (isClosed(o)) return el('div', { class: 'od-date past num' }, el('b', {}, String(d.getDate())), el('i', {}, `${mon(d)} ${d.getFullYear()}`));
    if (o.deadline_type === 'Estimated (prior cycle)' && d) return el('div', { class: 'od-date word' }, el('b', {}, `~${mon(d)}`), el('i', {}, `${d.getFullYear()} · est.`));
    if (o.deadline_type === 'Rolling') return el('div', { class: 'od-date word' }, el('b', {}, 'Rolling'), el('i', {}, 'Anytime'));
    return el('div', { class: 'od-date word' }, el('b', {}, 'TBA'), el('i', {}, 'Watch'));
  }
  function deadlineSentence(o) {
    const d = parseDay(o.deadline);
    const long = d ? d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '';
    if (isOpenFixed(o)) return `Deadline ${long} · ${leftLabel(daysLeft(o)).toLowerCase()}`;
    if (isClosed(o)) return `Closed ${long}`;
    if (o.deadline_type === 'Estimated (prior cycle)' && d) return `Last cycle closed around ${d.toLocaleDateString('en-US', { month: 'long' })}. Confirm the new date on the organization's site.`;
    if (o.deadline_type === 'Rolling') return 'Rolling: apply anytime.';
    return 'Dates not announced yet.';
  }

  // ---- Filtering ----
  function matches(o, { ignoreCategory = false } = {}) {
    const q = $('#q').value.trim().toLowerCase();
    const aud = $('#fAud').value;
    if (!$('#fClosed').checked && isClosed(o)) return false;
    if (!ignoreCategory && category && o.category !== category) return false;
    if (aud && !(o.audience || []).includes(aud)) return false;
    if (!q) return true;
    return [o.title, o.organization, o.description, o.eligibility, o.benefit, o.category].join(' ').toLowerCase().includes(q);
  }

  // ---- Masthead figures and "Closing soon" ----
  function renderFigures() {
    const live = items.filter((o) => !isClosed(o));
    $('#figSoon').textContent = items.filter((o) => isOpenFixed(o) && daysLeft(o) <= 30).length;
    $('#figOpen').textContent = live.length;
    $('#figRolling').textContent = items.filter((o) => o.deadline_type === 'Rolling').length;
  }
  function renderSoon() {
    const soon = items.filter((o) => isOpenFixed(o) && daysLeft(o) <= 45)
      .sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 3);
    const box = $('#soon');
    if (!soon.length) { box.hidden = true; return; }
    const [lead, ...next] = soon;
    const leadD = parseDay(lead.deadline);
    const jump = (o) => (e) => { e.preventDefault(); revealItem(o.id); };
    const leadEl = el('a', { class: 'od-soon-lead', href: `#opp-${lead.id}` },
      el('div', { class: 'od-bigdate num' }, el('b', {}, String(leadD.getDate())), el('i', {}, `${mon(leadD)} · ${leftLabel(daysLeft(lead))}`)),
      el('div', {},
        el('p', { class: 'lbl' }, 'Closing soonest'),
        el('h2', {}, lead.title),
        el('p', {}, [lead.organization, lead.benefit].filter(Boolean).join(' · ') || (lead.description || ''))));
    leadEl.addEventListener('click', jump(lead));
    const nextEl = el('div', { class: 'od-soon-next' }, ...next.map((o) => {
      const d = parseDay(o.deadline);
      const a = el('a', { class: 'od-soon-item', href: `#opp-${o.id}` },
        el('div', { class: 'd num' }, el('b', {}, String(d.getDate())), el('i', {}, mon(d))),
        el('div', {}, el('strong', {}, o.title), el('small', {}, o.organization || o.category)),
        el('span', { class: 'od-left num' }, leftLabel(daysLeft(o))));
      a.addEventListener('click', jump(o));
      return a;
    }));
    if (!next.length) nextEl.append(el('div', { class: 'od-soon-item', style: 'cursor:default' }, el('div', {}), el('div', {}, el('small', {}, 'Nothing else closes in the next six weeks.'))));
    box.replaceChildren(leadEl, nextEl);
    box.hidden = false;
  }
  function revealItem(id) {
    open.add(id);
    if (category && !items.find((o) => o.id === id && o.category === category)) { category = ''; renderTabs(); }
    renderList();
    const node = document.getElementById(`opp-${id}`);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---- Category tabs (with live counts) ----
  function renderTabs() {
    const pool = items.filter((o) => matches(o, { ignoreCategory: true }));
    const cats = Array.from(new Set(items.map((o) => o.category))).sort();
    const tab = (value, label, n) => {
      const b = el('button', { type: 'button', role: 'tab', 'aria-selected': String(category === value) }, label, el('sup', { class: 'num' }, String(n)));
      b.addEventListener('click', () => { category = value; renderTabs(); renderList(); });
      return b;
    };
    $('#tabs').replaceChildren(tab('', 'All', pool.length),
      ...cats.map((c) => tab(c, c, pool.filter((o) => o.category === c).length)));
  }

  // ---- The index ----
  function row(o, i) {
    const id = `opp-${o.id}`;
    const isOpen = open.has(o.id);
    const link = K.safeHttpsUrl(o.link_url);
    const line = el('button', { type: 'button', class: 'od-line', 'aria-expanded': String(isOpen), 'aria-controls': `${id}-more` },
      dateCell(o),
      el('div', {},
        el('span', { class: 'od-cat' }, o.category),
        el('span', { class: 'od-title' }, o.title),
        (o.organization || o.benefit) ? el('span', { class: 'od-sub' }, o.organization || '', o.organization && o.benefit ? ' · ' : '', o.benefit ? el('b', {}, o.benefit) : '') : null,
        o.description ? el('span', { class: 'od-desc' }, o.description) : null),
      el('div', { class: 'od-aud' }, ...(o.audience || []).map((a) => el('span', {}, a))),
      el('span', { class: 'od-chev', 'aria-hidden': 'true' }, svgPlus()));
    const more = el('div', { class: 'od-more', id: `${id}-more` }, el('div', {},
      el('div', { class: 'od-more-in' },
        el('div', {}),
        el('div', {},
          o.eligibility ? el('h4', {}, 'Eligibility & requirements') : null,
          o.eligibility ? el('p', {}, o.eligibility) : null,
          el('p', { class: 'od-dl' }, deadlineSentence(o)),
          (o.audience || []).length ? el('p', { class: 'od-dl' }, `For: ${o.audience.join(', ')}`) : null),
        link ? el('a', { class: 'od-go', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Open listing', svgArrow()) : el('span', {}))));
    const item = el('article', { class: 'od-item' + (isOpen ? ' open' : ''), id, style: `--i:${Math.min(i, 14)}` }, line, more);
    line.addEventListener('click', () => {
      const now = !item.classList.contains('open');
      item.classList.toggle('open', now);
      line.setAttribute('aria-expanded', String(now));
      if (now) open.add(o.id); else open.delete(o.id);
    });
    return item;
  }
  function svgPlus() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', '12'); s.setAttribute('height', '12'); s.setAttribute('viewBox', '0 0 24 24');
    s.innerHTML = '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>';
    return s;
  }
  function svgArrow() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', '14'); s.setAttribute('height', '14'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<path d="M7 17 17 7M8 7h9v9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    return s;
  }

  function renderList() {
    const rows = items.filter((o) => matches(o));
    const closed = items.filter(isClosed).length;
    $('#count').textContent = `${rows.length} ${rows.length === 1 ? 'listing' : 'listings'}` +
      (!$('#fClosed').checked && closed ? ` · ${closed} past deadline hidden` : '');
    const list = $('#list');
    if (!rows.length) {
      const clear = el('button', { type: 'button', class: 'od-link', style: 'background:none;border-top:0;border-left:0;border-right:0;cursor:pointer;font:inherit;font-size:13px;font-weight:700' }, 'Clear filters');
      clear.addEventListener('click', () => { $('#q').value = ''; $('#fAud').value = ''; category = ''; renderTabs(); renderList(); });
      list.replaceChildren(el('div', { class: 'od-empty' }, el('b', { class: 'num' }, '0'),
        el('div', {}, el('h3', {}, items.length ? 'Nothing matches these filters' : 'No listings yet'),
          el('p', {}, items.length ? 'Try a broader search, another category, or include listings whose deadline has passed.' : 'The board is adding opportunities. Check back soon, or suggest one below.'),
          items.length ? clear : null)));
      return;
    }
    let i = 0;
    if (order === 'new') {
      const sorted = rows.slice().sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
      list.replaceChildren(el('section', { class: 'od-group' },
        el('div', { class: 'od-group-head' }, el('h3', {}, 'Recently added or updated'), el('span', { class: 'num' }, `${sorted.length}`)),
        ...sorted.map((o) => row(o, i++))));
      return;
    }
    const groups = new Map();
    rows.forEach((o) => {
      const g = groupOf(o);
      if (!groups.has(g.key)) groups.set(g.key, { label: g.label, rows: [] });
      groups.get(g.key).rows.push(o);
    });
    const keys = Array.from(groups.keys()).sort();
    list.replaceChildren(...keys.map((k) => {
      const g = groups.get(k);
      g.rows.sort((a, b) => (k === 'z-past' ? b.deadline.localeCompare(a.deadline)
        : (a.deadline || '').localeCompare(b.deadline || '') || a.title.localeCompare(b.title)));
      return el('section', { class: 'od-group' },
        el('div', { class: 'od-group-head' }, el('h3', {}, g.label), el('span', { class: 'num' }, `${g.rows.length}`)),
        ...g.rows.map((o) => row(o, i++)));
    }));
  }

  function rerender() { renderTabs(); renderList(); }
  $('#q').addEventListener('input', rerender);
  $('#fAud').addEventListener('change', rerender);
  $('#fClosed').addEventListener('change', rerender);
  [['#byDate', 'date'], ['#byNew', 'new']].forEach(([sel, val]) => $(sel).addEventListener('click', () => {
    order = val;
    $('#byDate').setAttribute('aria-pressed', String(val === 'date'));
    $('#byNew').setAttribute('aria-pressed', String(val === 'new'));
    renderList();
  }));

  (async function init() {
    const state = await K.getState({ verify: true });
    if (state.stage === 'signed_out' || state.stage === 'unconfirmed' || state.stage === 'needs_profile') {
      return K.go(K.pageForStage(state.stage));
    }
    $('#adminLink').hidden = !state.isAdmin;
    if (state.stage !== 'active' && !state.isAdmin) {
      $('#oppArea').hidden = true;
      $('#figs').hidden = true;
      $('#lockedTitle').textContent = state.stage === 'pending' ? 'Almost there' : state.stage === 'lapsed' ? 'Your membership has lapsed' : 'For active KAMSA members';
      $('#lockedText').textContent = state.stage === 'pending'
        ? 'The Opportunities Database opens as soon as the national board approves your membership.'
        : state.stage === 'lapsed'
          ? 'Renew from the member portal to get the Opportunities Database back.'
          : 'The Opportunities Database is for active KAMSA members.';
      $('#locked').hidden = false;
      return;
    }
    const { data, error } = await sb.rpc('list_opportunities');
    if (error) throw error;
    items = data || [];
    const auds = ['All medical students', 'MS1–MS2', 'MS3–MS4', 'Premed / Undergrad', 'Residents / Alumni', 'Regional chapter leaders', 'National Board']
      .filter((a) => items.some((o) => (o.audience || []).includes(a)));
    $('#fAud').append(...auds.map((a) => el('option', { value: a }, `For ${a}`)));
    $('#skel').hidden = true;
    renderFigures();
    renderSoon();
    rerender();
  })().catch((err) => {
    $('#skel').hidden = true;
    K.showMessage(msg, K.friendlyError(err, 'Opportunities could not be loaded. Please refresh the page.'), 'error');
  });
})();
