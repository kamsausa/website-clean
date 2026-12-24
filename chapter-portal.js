// chapter-portal.html — tools for regional chapter leaders approved by the national board.
// The database decides who sees what (is_chapter_leader / is_admin in every policy and RPC);
// this page only displays it.
(function () {
  'use strict';
  const K = window.KAMSA;
  const { $, $$, el } = K;
  const sb = K.sb();
  const msg = $('#message');
  const BUCKET = 'chapter-flyers';
  const MAX_FLYER = 5 * 1024 * 1024;

  let state = null;
  let chapters = [];
  let chapter = null;
  let members = [];
  let events = [];

  $('#logout').addEventListener('click', K.signOut);
  sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') K.go(K.PAGES.login); });

  // Same rule as public.kamsa_chapter_slug() in the database.
  const slugOf = (c) => (c === 'NY/NJ' ? 'ny-nj' : c === 'SoCal' ? 'southern-california' : c.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  const LEADER_CHAPTERS = K.CHAPTERS.filter((c) => c !== 'Not sure yet');
  const fullName = (m) => [m.first_name, m.last_name].filter(Boolean).join(' ') || '(no name)';
  const flyerUrl = (path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  function fmtDay(iso) {
    if (!iso) return '—';
    const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }
  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // ---------------------------------------------------------------------------
  // Tabs
  // ---------------------------------------------------------------------------
  const TABS = ['members', 'events', 'team', 'grant'];
  function showTab(name) {
    TABS.forEach((t) => {
      $(`#tab-${t}`).setAttribute('aria-selected', String(t === name));
      $(`#panel-${t}`).hidden = t !== name;
    });
    history.replaceState(null, '', `?chapter=${encodeURIComponent(slugOf(chapter))}#${name}`);
  }
  TABS.forEach((t) => $(`#tab-${t}`).addEventListener('click', () => showTab(t)));
  $('.cp-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = TABS.findIndex((t) => $(`#tab-${t}`).getAttribute('aria-selected') === 'true');
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    showTab(next);
    $(`#tab-${next}`).focus();
  });

  // ---------------------------------------------------------------------------
  // Members
  // ---------------------------------------------------------------------------
  async function loadMembers() {
    const { data, error } = await sb.rpc('get_chapter_members', { p_chapter: chapter });
    if (error) throw error;
    members = data || [];
    renderMembers();
  }
  function filteredMembers() {
    const q = $('#memberSearch').value.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => [fullName(m), m.email, m.school, m.current_status, (m.specialty_interest || []).join(' '), m.chapter_role]
      .join(' ').toLowerCase().includes(q));
  }
  function renderMembers() {
    const rows = filteredMembers();
    $('#memberCount').textContent = rows.length === members.length ? `${members.length} active` : `${rows.length} of ${members.length} shown`;
    const body = $('#memberRows');
    if (!rows.length) {
      body.replaceChildren(el('tr', { class: 'empty-row' }, el('td', { colspan: '5' },
        members.length ? 'No members match your search.' : 'No active members have chosen this chapter yet.')));
      return;
    }
    body.replaceChildren(...rows.map((m) => {
      const li = K.safeHttpsUrl(m.linkedin_profile);
      return el('tr', {},
        el('td', {}, el('strong', {}, fullName(m)),
          el('span', { class: 'sub' }, m.email ? el('a', { href: `mailto:${m.email}` }, m.email) : ''),
          m.chapter_role ? el('span', { class: 'sub', style: 'color:var(--red);font-weight:700' }, m.chapter_role) : null,
          li ? el('span', { class: 'sub' }, el('a', { href: li, target: '_blank', rel: 'noopener noreferrer' }, 'LinkedIn')) : null),
        el('td', {}, m.school || '—', m.graduation_year ? el('span', { class: 'sub' }, `Class of ${m.graduation_year}`) : null),
        el('td', {}, m.current_status || '—'),
        el('td', {}, (m.specialty_interest || []).join(', ') || '—'),
        el('td', {}, fmtDay(m.joined)));
    }));
  }
  $('#memberSearch').addEventListener('input', renderMembers);

  function csvCell(v) {
    let s = Array.isArray(v) ? v.join('; ') : String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  $('#exportMembers').addEventListener('click', () => {
    const cols = [['First name', 'first_name'], ['Last name', 'last_name'], ['Email', 'email'], ['School', 'school'],
      ['Graduation year', 'graduation_year'], ['Status', 'current_status'], ['Specialty interests', 'specialty_interest'],
      ['LinkedIn', 'linkedin_profile'], ['Chapter role', 'chapter_role'], ['Membership ID', 'membership_id'], ['Joined', 'joined']];
    const lines = [cols.map((c) => csvCell(c[0])).join(',')]
      .concat(filteredMembers().map((m) => cols.map((c) => csvCell(m[c[1]])).join(',')));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `kamsa-${slugOf(chapter)}-members-${todayIso()}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
  });

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------
  async function loadEvents() {
    const { data, error } = await sb.from('chapter_events').select('*')
      .eq('chapter', chapter).eq('status', 'published').order('event_date', { ascending: false });
    if (error) throw error;
    events = data || [];
    renderEvents();
  }
  function renderEvents() {
    const list = $('#eventList');
    if (!events.length) {
      list.replaceChildren(el('div', { class: 'card', style: 'grid-column:1/-1' },
        el('p', { style: 'margin:0;font-size:15.5px;line-height:1.6' }, 'No events posted yet. Post your next event and it shows up on your chapter page right away.')));
      return;
    }
    const today = todayIso();
    const upcoming = events.filter((e) => e.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date));
    const past = events.filter((e) => e.event_date < today);
    list.replaceChildren(...upcoming.concat(past).map((e) => {
      const edit = el('button', { type: 'button', class: 'btn btn-secondary btn-small' }, 'Edit');
      edit.addEventListener('click', () => openEvent(e));
      const link = K.safeHttpsUrl(e.link_url);
      return el('article', { class: 'event-card' },
        e.flyer_path ? el('img', { src: flyerUrl(e.flyer_path), alt: `Flyer for ${e.title}`, loading: 'lazy' }) : null,
        el('div', { class: 'body' },
          e.event_date < today ? el('span', { class: 'past' }, 'Past · hidden from chapter page') : null,
          el('span', { class: 'date' }, fmtDay(e.event_date)),
          el('h3', {}, e.title),
          [e.time_label, e.location].filter(Boolean).length ? el('p', { style: 'font-weight:600;color:var(--navy)' }, [e.time_label, e.location].filter(Boolean).join(' · ')) : null,
          e.description ? el('p', { style: 'white-space:pre-line' }, e.description.length > 220 ? e.description.slice(0, 220) + '…' : e.description) : null,
          link ? el('p', {}, el('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, `${e.link_label || 'Details & RSVP'} ↗`)) : null,
          el('div', { class: 'row-actions' }, edit)));
    }));
  }

  // Event dialog
  const dialog = $('#eventDialog');
  const emsg = $('#eventMessage');
  let editing = null; // the event being edited, or null for a new one
  let flyerFile = null; // a new file waiting to upload
  let flyerRemoved = false;

  function setPreview(src) {
    const img = $('#evFlyerPreview');
    img.hidden = !src;
    if (src) img.src = src; else img.removeAttribute('src');
    $('#evFlyerRemove').hidden = !src;
    $('#evFlyerLabel').textContent = src ? 'Change flyer' : 'Upload flyer';
  }
  function openEvent(e = null) {
    editing = e;
    flyerFile = null;
    flyerRemoved = false;
    K.showMessage(emsg, '');
    K.clearInvalid($('#eventForm'));
    $('#eventDialogTitle').textContent = e ? 'Edit event' : 'Post an event';
    $('#eventDialogChapter').textContent = `${K.chapterName(chapter)} chapter`;
    $('#saveEvent').textContent = e ? 'Save changes' : 'Post event';
    $('#deleteEvent').hidden = !e;
    $('#evTitle').value = e ? e.title : '';
    $('#evDate').value = e ? e.event_date : '';
    $('#evTime').value = e ? e.time_label || '' : '';
    $('#evLocation').value = e ? e.location || '' : '';
    $('#evDescription').value = e ? e.description || '' : '';
    $('#evLink').value = e ? e.link_url || '' : '';
    $('#evLinkLabel').value = e ? e.link_label || '' : '';
    setPreview(e && e.flyer_path ? flyerUrl(e.flyer_path) : null);
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    $('#evTitle').focus();
  }
  function closeEvent() {
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
  }
  $('#newEvent').addEventListener('click', () => openEvent());
  $('#closeEvent').addEventListener('click', closeEvent);
  $('#cancelEvent').addEventListener('click', closeEvent);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeEvent(); });
  $('#evFlyerLabel').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#evFlyer').click(); }
  });
  $('#evFlyer').addEventListener('change', () => {
    const f = $('#evFlyer').files && $('#evFlyer').files[0];
    $('#evFlyer').value = '';
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return K.showMessage(emsg, 'Please choose a JPG, PNG, or WebP image.', 'error');
    if (f.size > MAX_FLYER) return K.showMessage(emsg, 'That image is over 5 MB. Please export a smaller version.', 'error');
    K.showMessage(emsg, '');
    flyerFile = f;
    flyerRemoved = false;
    setPreview(URL.createObjectURL(f));
  });
  $('#evFlyerRemove').addEventListener('click', () => {
    flyerFile = null;
    flyerRemoved = true;
    setPreview(null);
  });

  function readEventForm() {
    K.clearInvalid($('#eventForm'));
    let firstBad = null;
    const bad = (input, text) => { K.markInvalid(input, text); firstBad = firstBad || input; };
    const title = $('#evTitle').value.trim();
    const date = $('#evDate').value;
    let link = $('#evLink').value.trim();
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    if (/^http:\/\//i.test(link)) link = 'https://' + link.slice(7);
    if (title.length < 3) bad($('#evTitle'), 'Please enter the event name.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) bad($('#evDate'), 'Please choose the date.');
    if (link && !K.safeHttpsUrl(link)) bad($('#evLink'), 'Enter a full link that starts with https://');
    if (firstBad) { firstBad.focus(); return null; }
    return {
      title,
      event_date: date,
      time_label: $('#evTime').value.trim() || null,
      location: $('#evLocation').value.trim() || null,
      description: $('#evDescription').value.trim() || null,
      link_url: link || null,
      link_label: link ? ($('#evLinkLabel').value.trim() || null) : null,
    };
  }

  $('#eventForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    K.showMessage(emsg, '');
    const row = readEventForm();
    if (!row) return K.showMessage(emsg, 'A few fields need your attention.', 'error');
    const btn = $('#saveEvent');
    K.setBusy(btn, true, editing ? 'Saving…' : 'Posting…');
    let uploaded = null;
    try {
      const oldPath = editing ? editing.flyer_path : null;
      let flyerPath = flyerRemoved ? null : oldPath;
      if (flyerFile) {
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[flyerFile.type];
        const rand = Math.random().toString(36).slice(2, 10);
        uploaded = `${slugOf(chapter)}/${Date.now()}-${rand}.${ext}`;
        const up = await sb.storage.from(BUCKET).upload(uploaded, flyerFile, { contentType: flyerFile.type, upsert: false, cacheControl: '3600' });
        if (up.error) throw up.error;
        flyerPath = uploaded;
      }
      const payload = { ...row, flyer_path: flyerPath };
      const res = editing
        ? await sb.from('chapter_events').update(payload).eq('id', editing.id).select().single()
        : await sb.from('chapter_events').insert({ ...payload, chapter }).select().single();
      if (res.error) throw res.error;
      if (oldPath && oldPath !== flyerPath) await sb.storage.from(BUCKET).remove([oldPath]);
      K.setBusy(btn, false);
      closeEvent();
      const upcoming = row.event_date >= todayIso();
      K.showMessage(msg, editing
        ? 'Event updated.'
        : upcoming ? 'Event posted. It now shows on your chapter page.' : 'Event saved. Its date has passed, so it won\'t show on the chapter page.', 'success');
      await loadEvents();
    } catch (err) {
      if (uploaded) await sb.storage.from(BUCKET).remove([uploaded]);
      K.setBusy(btn, false);
      K.showMessage(emsg, K.friendlyError(err, 'The event could not be saved. Please try again.'), 'error');
    }
  });

  $('#deleteEvent').addEventListener('click', async () => {
    if (!editing) return;
    if (!confirm(`Delete “${editing.title}”? It will be removed from the chapter page.`)) return;
    const e = editing;
    const { error } = await sb.from('chapter_events').delete().eq('id', e.id);
    if (error) return K.showMessage(emsg, K.friendlyError(error, 'The event could not be deleted.'), 'error');
    if (e.flyer_path) await sb.storage.from(BUCKET).remove([e.flyer_path]);
    closeEvent();
    K.showMessage(msg, 'Event deleted.', 'success');
    await loadEvents();
  });

  // ---------------------------------------------------------------------------
  // Leadership team
  // ---------------------------------------------------------------------------
  async function loadTeam() {
    const { data, error } = await sb.rpc('get_chapter_leaders', { p_chapter: chapter });
    if (error) throw error;
    const grid = $('#teamGrid');
    const rows = data || [];
    if (!rows.length) {
      grid.replaceChildren(el('div', { class: 'card' }, el('p', { style: 'margin:0' }, 'No approved leaders yet.')));
      return;
    }
    grid.replaceChildren(...rows.map((l) => el('div', { class: 'card' },
      el('span', { class: 'role' }, l.leader_position),
      el('h3', {}, [l.first_name, l.last_name].filter(Boolean).join(' ')),
      el('p', {}, l.school || ''),
      l.email ? el('p', { style: 'margin-top:6px' }, el('a', { href: `mailto:${l.email}` }, l.email)) : null)));
  }

  // ---------------------------------------------------------------------------
  // Chapter switching and start
  // ---------------------------------------------------------------------------
  async function selectChapter(c, tab) {
    chapter = c;
    $('#chapterTitle').textContent = `${K.chapterName(c)} chapter`;
    $('#chapterPick').value = c;
    $('#chapterPageLink').href = `chapter.html#${slugOf(c)}`;
    const roles = state.chapterLeader.filter((l) => l.chapter === c && l.status === 'approved').map((l) => l.position);
    $('#chapterSub').textContent = roles.length ? `You're the chapter's ${roles.join(' and ')}.` : state.isAdmin ? 'Viewing as a national board admin.' : '';
    showTab(tab || 'members');
    await Promise.all([loadMembers(), loadEvents(), loadTeam()]);
  }
  $('#chapterPick').addEventListener('change', () => {
    const tab = TABS.find((t) => $(`#tab-${t}`).getAttribute('aria-selected') === 'true');
    selectChapter($('#chapterPick').value, tab).catch((err) => K.showMessage(msg, K.friendlyError(err, 'That chapter could not be loaded.'), 'error'));
  });

  function noAccess(text) {
    $('#loading').hidden = true;
    if (text) $('#noAccessText').textContent = text;
    $('#noAccess').hidden = false;
  }

  (async function init() {
    state = await K.getState({ verify: true });
    if (state.stage === 'signed_out' || state.stage === 'unconfirmed' || state.stage === 'needs_profile') {
      return K.go(K.pageForStage(state.stage));
    }
    if (state.stage === 'error') {
      $('#loading').hidden = true;
      return K.showMessage(msg, K.friendlyError(state.error, 'We could not load your account. Please refresh the page.'), 'error');
    }
    $('#adminLink').hidden = !state.isAdmin;
    const approved = state.chapterLeader.filter((l) => l.status === 'approved').map((l) => l.chapter);
    const pending = state.chapterLeader.filter((l) => l.status === 'pending');
    if (!state.isAdmin && state.stage !== 'active') {
      return noAccess('The Chapter portal needs an active KAMSA membership. Once your membership is active (or renewed), your chapter tools will be here.');
    }
    chapters = state.isAdmin ? LEADER_CHAPTERS : LEADER_CHAPTERS.filter((c) => approved.includes(c));
    if (!chapters.length) {
      return noAccess(pending.length
        ? `Your request to be listed as ${K.chapterName(pending[0].chapter)} ${pending[0].position} is waiting for the national board. You'll have access here as soon as it's approved.`
        : null);
    }
    $('#chapterPick').replaceChildren(...chapters.map((c) => el('option', { value: c }, K.chapterName(c))));
    $('#chapterPickWrap').hidden = chapters.length < 2;
    const params = new URLSearchParams(location.search);
    const wanted = chapters.find((c) => slugOf(c) === params.get('chapter')) || chapters[0];
    const tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'members';
    $('#loading').hidden = true;
    $('#leaderArea').hidden = false;
    await selectChapter(wanted, tab);
  })().catch((err) => {
    $('#loading').hidden = true;
    K.showMessage(msg, K.friendlyError(err, 'The chapter portal could not load. Please refresh the page.'), 'error');
  });
})();
