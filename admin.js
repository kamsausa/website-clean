// admin.html — member management for national board admins.
// Who can see and change what is enforced by the database (admins table + policies);
// this page only displays it.
(function () {
  'use strict';
  const K = window.KAMSA;
  const { $, el } = K;
  const sb = K.sb();
  const msg = $('#message');

  let members = [];
  let current = null; // member open in the dialog

  $('#logout').addEventListener('click', K.signOut);
  sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') K.go(K.PAGES.login); });

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function stageOf(m) {
    if (m.membership_status === 'inactive' && m.lapsed_at) return 'lapsed';
    return m.membership_status || 'pending';
  }
  const STAGE_LABEL = { active: 'Active', pending: 'Awaiting review', lapsed: 'Lapsed', inactive: 'Inactive', rejected: 'Rejected' };

  // Renewal column: the date, flagged when it's coming up or overdue.
  function renewalCell(m) {
    const info = K.renewalInfo(m);
    if (!info || m.membership_status === 'pending' || m.membership_status === 'rejected') return el('td', {}, '—');
    if (info.phase === 'lapsed') return el('td', {}, el('span', { class: 'sub', style: 'color:#c8102e;font-weight:700' }, 'Lapsed ' + fmtDate(m.lapsed_at)));
    const note = info.phase === 'grace' ? 'Overdue' : info.phase === 'open' ? 'Due soon' : '';
    return el('td', {}, fmtDate(info.due), note ? el('span', { class: 'sub', style: 'color:#c8102e;font-weight:700' }, note) : null);
  }

  function fullName(m) {
    return [m.first_name, m.last_name].filter(Boolean).join(' ') || '(no name)';
  }
  function fmtDate(v) {
    if (!v) return '—';
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function pill(m) {
    const st = stageOf(m);
    return el('span', { class: 'pill ' + st }, STAGE_LABEL[st] || st);
  }
  function nameCell(m) {
    return el('td', {}, el('strong', {}, fullName(m)), el('span', { class: 'sub' }, m.personal_email || ''));
  }
  function schoolCell(m) {
    return el('td', {}, m.school_institution || '—',
      m.graduation_year ? el('span', { class: 'sub' }, `Class of ${m.graduation_year}${m.current_status ? ' · ' + m.current_status : ''}`) : null);
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function renderStats() {
    $('#statActive').textContent = members.filter((m) => m.membership_status === 'active').length;
    $('#statReview').textContent = members.filter((m) => stageOf(m) === 'pending').length;
    $('#statDirectory').textContent = members.filter((m) => m.membership_status === 'active' && m.consent_membership_directory).length;
    $('#statRenewal').textContent = members.filter((m) => {
      const i = m.membership_status === 'active' && K.renewalInfo(m);
      return i && (i.phase === 'open' || i.phase === 'grace');
    }).length;
  }

  function renderReview() {
    const rows = members
      .filter((m) => stageOf(m) === 'pending')
      .sort((a, b) => String(a.profile_completed_at).localeCompare(String(b.profile_completed_at)));
    $('#reviewCount').textContent = `${rows.length} waiting`;
    const body = $('#reviewRows');
    if (!rows.length) {
      body.replaceChildren(el('tr', { class: 'empty-row' }, el('td', { colspan: '7' }, 'No one is waiting for review.')));
      return;
    }
    body.replaceChildren(...rows.map((m) => {
      const approve = el('button', { type: 'button', class: 'btn btn-primary btn-small' }, 'Approve');
      approve.addEventListener('click', () => setStatus(m, 'active', approve));
      const details = el('button', { type: 'button', class: 'btn btn-secondary btn-small' }, 'Details');
      details.addEventListener('click', () => openDetail(m));
      return el('tr', {},
        nameCell(m),
        el('td', { class: 'mono' }, m.membership_id || '—'),
        schoolCell(m),
        el('td', {}, m.current_status || '—'),
        el('td', {}, m.regional_chapter || '—'),
        el('td', {}, fmtDate(m.profile_completed_at)),
        el('td', {}, el('div', { class: 'row-actions' }, approve, details)));
    }));
  }

  function filtered() {
    const q = $('#fSearch').value.trim().toLowerCase();
    const st = $('#fStatus').value;
    const ch = $('#fChapter').value;
    return members.filter((m) => {
      if (st && stageOf(m) !== st) return false;
      if (ch && m.regional_chapter !== ch) return false;
      if (!q) return true;
      const hay = [fullName(m), m.personal_email, m.school_email, m.school_institution, m.membership_id].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  function renderAll() {
    const rows = filtered();
    $('#allCount').textContent = `${rows.length} of ${members.length} shown`;
    const body = $('#allRows');
    if (!rows.length) {
      body.replaceChildren(el('tr', { class: 'empty-row' }, el('td', { colspan: '9' }, members.length ? 'No members match these filters.' : 'No sign-ups yet.')));
      return;
    }
    body.replaceChildren(...rows.map((m) => {
      const details = el('button', { type: 'button', class: 'btn btn-secondary btn-small' }, 'Details');
      details.addEventListener('click', () => openDetail(m));
      return el('tr', {},
        nameCell(m),
        el('td', { class: 'mono' }, m.membership_id || '—'),
        schoolCell(m),
        el('td', {}, m.regional_chapter || '—', m.regional_chapter_role ? el('span', { class: 'sub' }, m.regional_chapter_role) : null),
        el('td', {}, pill(m)),
        el('td', {}, m.consent_membership_directory ? 'Listed' : 'Private'),
        el('td', {}, fmtDate(m.created_at)),
        renewalCell(m),
        el('td', {}, details));
    }));
  }

  function buildChapterFilter() {
    const select = $('#fChapter');
    const keep = select.value;
    const chapters = Array.from(new Set(members.map((m) => m.regional_chapter).filter(Boolean))).sort();
    select.replaceChildren(el('option', { value: '' }, 'All chapters'), ...chapters.map((c) => el('option', { value: c }, c)));
    select.value = chapters.includes(keep) ? keep : '';
  }

  function renderEverything() {
    renderStats();
    renderReview();
    buildChapterFilter();
    renderAll();
    buildLeaderMemberSelect();
  }

  // ---------------------------------------------------------------------------
  // Chapter leaders
  // ---------------------------------------------------------------------------
  let leaders = [];
  async function loadLeaders() {
    const { data, error } = await sb.rpc('admin_list_chapter_leaders');
    if (error) throw error;
    leaders = data || [];
    renderLeaders();
  }
  function renderLeaders() {
    const pending = leaders.filter((l) => l.status === 'pending').length;
    $('#leadCount').textContent = `${leaders.length - pending} approved${pending ? ` · ${pending} waiting` : ''}`;
    const body = $('#leadRows');
    if (!leaders.length) {
      body.replaceChildren(el('tr', { class: 'empty-row' }, el('td', { colspan: '6' }, 'No chapter leaders yet.')));
      return;
    }
    body.replaceChildren(...leaders.map((l) => {
      const position = el('input', { type: 'text', value: l.leader_position || '', maxlength: '60', 'aria-label': 'Position', style: 'padding:8px 10px;font-size:13.5px;min-width:150px' });
      const act = (label, status, cls) => {
        const b = el('button', { type: 'button', class: `btn ${cls} btn-small` }, label);
        b.addEventListener('click', () => decideLeader(l, status, position.value, b));
        return b;
      };
      const actions = l.status === 'pending'
        ? [act('Approve', 'approved', 'btn-primary'), act('Decline', 'declined', 'btn-secondary')]
        : [act('Save', 'approved', 'btn-secondary'), act('Remove', 'removed', 'btn-secondary')];
      return el('tr', {},
        el('td', {}, el('strong', {}, [l.first_name, l.last_name].filter(Boolean).join(' ')), el('span', { class: 'sub' }, l.email || '')),
        el('td', {}, l.chapter),
        el('td', {}, position),
        el('td', {}, el('span', { class: 'pill ' + (l.member_status || '') }, STAGE_LABEL[l.member_status] || l.member_status || '—'),
          l.status === 'pending' ? el('span', { class: 'sub', style: 'color:#8a5700;font-weight:700' }, 'Leadership request') : null),
        el('td', {}, fmtDate(l.requested_at)),
        el('td', {}, el('div', { class: 'td-actions' }, ...actions)));
    }));
  }
  async function decideLeader(l, status, position, button) {
    if (status === 'removed' && !confirm(`Remove ${l.first_name} ${l.last_name} as ${l.chapter} ${l.leader_position}? They lose access to the Chapter portal.`)) return;
    K.setBusy(button, true, 'Saving…');
    const { error } = await sb.rpc('admin_set_chapter_leader', { p_id: l.id, p_status: status, p_position: position.trim() || null });
    K.setBusy(button, false);
    if (error) return K.showMessage(msg, K.friendlyError(error, 'That change could not be saved.'), 'error');
    const who = `${l.first_name} ${l.last_name}`.trim();
    K.showMessage(msg, status === 'approved' ? `${who} is a ${l.chapter} chapter leader and can use the Chapter portal.`
      : status === 'declined' ? `Declined ${who}'s leadership request.` : `${who} is no longer a ${l.chapter} chapter leader.`, 'success');
    await Promise.all([loadLeaders(), loadMembers()]);
  }
  function buildLeaderMemberSelect() {
    const select = $('#addLeaderMember');
    const keep = select.value;
    const active = members.filter((m) => m.membership_status === 'active').sort((a, b) => fullName(a).localeCompare(fullName(b)));
    select.replaceChildren(el('option', { value: '' }, 'Choose an active member'),
      ...active.map((m) => el('option', { value: m.id }, `${fullName(m)} · ${m.regional_chapter || 'no chapter'}`)));
    select.value = keep;
  }
  $('#addLeaderChapter').append(el('option', { value: '' }, 'Choose one'), ...K.CHAPTERS.filter((c) => c !== 'Not sure yet').map((c) => el('option', { value: c }, c)));
  $('#addLeaderMember').addEventListener('change', () => {
    const m = members.find((x) => x.id === $('#addLeaderMember').value);
    if (m && K.CHAPTERS.includes(m.regional_chapter)) $('#addLeaderChapter').value = m.regional_chapter;
  });
  $('#addLeaderForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const memberId = $('#addLeaderMember').value;
    const chapter = $('#addLeaderChapter').value;
    const position = $('#addLeaderPosition').value.trim();
    if (!memberId || !chapter || position.length < 2) return K.showMessage(msg, 'Choose a member and a chapter, and enter a position.', 'error');
    const btn = $('#addLeaderButton');
    K.setBusy(btn, true, 'Adding…');
    const { error } = await sb.rpc('admin_add_chapter_leader', { p_member_id: memberId, p_chapter: chapter, p_position: position });
    K.setBusy(btn, false);
    if (error) return K.showMessage(msg, K.friendlyError(error, 'That leader could not be added. They may already lead this chapter.'), 'error');
    $('#addLeaderForm').reset();
    K.showMessage(msg, 'Leader added. They can open the Chapter portal now.', 'success');
    await Promise.all([loadLeaders(), loadMembers()]);
  });

  // ---------------------------------------------------------------------------
  // Schools typed in under "Other"
  // ---------------------------------------------------------------------------
  const KINDS = [['MD', 'MD school'], ['DO', 'DO school'], ['International', 'International medical school'], ['Undergraduate', 'College / university'], ['Other', 'Other']];
  async function loadUnmatched() {
    const { data, error } = await sb.rpc('admin_unmatched_schools');
    if (error) throw error;
    renderUnmatched(data || []);
  }
  function renderUnmatched(rows) {
    $('#schoolCount').textContent = rows.length ? `${rows.length} to review` : 'All matched';
    const body = $('#schoolRows');
    if (!rows.length) {
      body.replaceChildren(el('tr', { class: 'empty-row' }, el('td', { colspan: '4' }, 'Every member\'s school is on the list.')));
      return;
    }
    body.replaceChildren(...rows.map((r) => {
      const premed = /Pre-medical/.test(r.statuses || '') && !/Medical student|Alumni/.test(r.statuses || '');
      const status = premed ? 'Pre-medical student' : 'Medical student';
      // Match: search the list, pick a result, match.
      const q = el('input', { type: 'search', placeholder: 'Search the list', 'aria-label': `Search schools for ${r.typed}` });
      const pick = el('select', { 'aria-label': 'Matching school' }, el('option', { value: '' }, 'Type to search'));
      const match = el('button', { type: 'button', class: 'btn btn-primary btn-small' }, 'Match');
      let t = null;
      q.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(async () => {
          const { data } = await sb.rpc('search_schools', { p_query: q.value, p_status: status });
          pick.replaceChildren(...((data || []).length ? data.map((s) => el('option', { value: s.id }, s.name)) : [el('option', { value: '' }, 'No matches')]));
        }, 200);
      });
      match.addEventListener('click', async () => {
        if (!pick.value) return K.showMessage(msg, 'Search for the school and choose it first.', 'error');
        K.setBusy(match, true, 'Matching…');
        const { data, error } = await sb.rpc('admin_match_school', { p_typed: r.typed, p_school_id: pick.value });
        K.setBusy(match, false);
        if (error) return K.showMessage(msg, K.friendlyError(error, 'That match could not be saved.'), 'error');
        K.showMessage(msg, `Matched ${data} member${data === 1 ? '' : 's'} to ${pick.selectedOptions[0].textContent}.`, 'success');
        await Promise.all([loadUnmatched(), loadMembers()]);
      });
      // Add: create a new school from the typed name.
      const name = el('input', { type: 'text', value: r.typed, maxlength: '160', 'aria-label': 'New school name' });
      const kind = el('select', { 'aria-label': 'Kind of school' }, ...KINDS.map(([v, l]) => el('option', { value: v }, l)));
      kind.value = premed ? 'Undergraduate' : 'MD';
      const add = el('button', { type: 'button', class: 'btn btn-secondary btn-small' }, 'Add to list');
      add.addEventListener('click', async () => {
        if (name.value.trim().length < 3) return K.showMessage(msg, 'Enter the school\'s full name.', 'error');
        K.setBusy(add, true, 'Adding…');
        const res = await sb.rpc('admin_add_school', { p_name: name.value.trim(), p_kind: kind.value, p_state: null, p_aliases: name.value.trim() === r.typed ? [] : [r.typed] });
        if (res.error) { K.setBusy(add, false); return K.showMessage(msg, K.friendlyError(res.error, 'That school could not be added. It may already be on the list.'), 'error'); }
        const m2 = await sb.rpc('admin_match_school', { p_typed: r.typed, p_school_id: res.data });
        K.setBusy(add, false);
        if (m2.error) return K.showMessage(msg, K.friendlyError(m2.error, 'The school was added, but members could not be matched.'), 'error');
        K.showMessage(msg, `Added ${name.value.trim()} to the list and matched ${m2.data} member${m2.data === 1 ? '' : 's'}.`, 'success');
        await Promise.all([loadUnmatched(), loadMembers()]);
      });
      return el('tr', {},
        el('td', {}, el('strong', {}, r.typed), el('span', { class: 'sub' }, r.statuses || '')),
        el('td', {}, String(r.members)),
        el('td', {}, el('div', { class: 'match-cell' }, q), el('div', { class: 'match-cell', style: 'margin-top:6px' }, pick, match)),
        el('td', {}, el('div', { class: 'match-cell' }, name), el('div', { class: 'match-cell', style: 'margin-top:6px' }, kind, add)));
    }));
  }

  // ---------------------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------------------
  async function loadMembers() {
    // Only completed sign-ups appear here. People who created an account but never
    // finished their profile stay hidden until they submit it.
    const { data, error } = await sb.from('members').select('*')
      .not('profile_completed_at', 'is', null)
      .order('created_at', { ascending: false });
    if (error) throw error;
    members = data || [];
    renderEverything();
  }

  function replaceMember(updated) {
    members = members.map((m) => (m.id === updated.id ? { ...m, ...updated } : m));
    renderEverything();
  }

  async function setStatus(m, status, button) {
    K.setBusy(button, true, status === 'active' ? 'Approving…' : 'Saving…');
    const { data, error } = await sb.rpc('admin_set_member_status', { p_member_id: m.id, p_status: status });
    K.setBusy(button, false);
    if (error) {
      K.showMessage(msg, K.friendlyError(error, 'That change could not be saved.'), 'error');
      return null;
    }
    replaceMember(data);
    K.showMessage(msg, status === 'active'
      ? `${fullName(m)} is approved. Their approval email is on its way.`
      : `${fullName(m)} is now ${STAGE_LABEL[status] || status}.`, 'success');
    return data;
  }

  // ---------------------------------------------------------------------------
  // Detail dialog
  // ---------------------------------------------------------------------------
  const dialog = $('#detailDialog');
  const dmsg = $('#detailMessage');

  function addDetail(list, label, value) {
    list.append(el('dt', {}, label), el('dd', {}, value == null || value === '' ? '—' : value));
  }

  function openDetail(m) {
    current = m;
    K.showMessage(dmsg, '');
    $('#detailTitle').textContent = fullName(m);
    $('#detailId').textContent = m.membership_id || 'Member';
    const list = $('#detailList');
    list.replaceChildren();
    addDetail(list, 'Status', pill(m));
    addDetail(list, 'Login email', m.personal_email);
    addDetail(list, 'School email', m.school_email);
    addDetail(list, 'School', m.school_institution);
    addDetail(list, 'Graduation year', m.graduation_year);
    addDetail(list, 'Current status', m.current_status);
    addDetail(list, 'Regional chapter', m.regional_chapter);
    addDetail(list, 'Specialty interests', Array.isArray(m.specialty_interest) && m.specialty_interest.length ? m.specialty_interest.join(', ') : '');
    const li = K.safeHttpsUrl(m.linkedin_profile);
    addDetail(list, 'LinkedIn', li ? el('a', { href: li, target: '_blank', rel: 'noopener noreferrer' }, li) : '');
    addDetail(list, 'Directory', m.consent_membership_directory ? 'Listed' : 'Private');
    addDetail(list, 'Signed up', fmtDate(m.created_at));
    addDetail(list, 'Profile completed', fmtDate(m.profile_completed_at));
    addDetail(list, 'Approved', fmtDate(m.approved_at));
    addDetail(list, 'Last renewed', m.renewed_at ? fmtDate(m.renewed_at) : '');
    const ri = K.renewalInfo(m);
    addDetail(list, 'Renewal', ri && m.approved_at ? (ri.phase === 'lapsed' ? `Lapsed ${fmtDate(m.lapsed_at)}` : fmtDate(ri.due)) : '');
    $('#detailStatus').value = m.membership_status || 'pending';
    $('#detailRole').textContent = m.regional_chapter_role || 'None';
    addDetail(list, 'KAMSA National emails', m.national_emails === false ? 'Off' : 'On');
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }

  function closeDetail() {
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
    current = null;
  }
  $('#closeDetail').addEventListener('click', closeDetail);
  $('#cancelDetail').addEventListener('click', closeDetail);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeDetail(); });

  $('#detailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!current) return;
    const m = current;
    const btn = $('#saveDetail');
    const status = $('#detailStatus').value;
    K.setBusy(btn, true, 'Saving…');
    try {
      if (status !== m.membership_status) {
        const { data, error } = await sb.rpc('admin_set_member_status', { p_member_id: m.id, p_status: status });
        if (error) throw error;
        replaceMember(data);
      }
      K.setBusy(btn, false);
      closeDetail();
      K.showMessage(msg, `Saved changes for ${fullName(m)}.${status === 'active' && m.membership_status !== 'active' ? ' Their approval email is on its way.' : ''}`, 'success');
    } catch (err) {
      K.setBusy(btn, false);
      K.showMessage(dmsg, K.friendlyError(err, 'That change could not be saved.'), 'error');
    }
  });

  // ---------------------------------------------------------------------------
  // CSV export (of the members currently shown)
  // ---------------------------------------------------------------------------
  function csvCell(v) {
    let s = Array.isArray(v) ? v.join('; ') : String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  $('#exportCsv').addEventListener('click', () => {
    const cols = [
      ['Membership ID', 'membership_id'], ['First name', 'first_name'], ['Last name', 'last_name'],
      ['Login email', 'personal_email'], ['School email', 'school_email'], ['School', 'school_institution'],
      ['Graduation year', 'graduation_year'], ['Current status', 'current_status'], ['Chapter', 'regional_chapter'],
      ['Chapter role', 'regional_chapter_role'], ['Specialty interests', 'specialty_interest'], ['LinkedIn', 'linkedin_profile'],
      ['Membership status', 'membership_status'], ['Directory', 'consent_membership_directory'], ['KAMSA National emails', 'national_emails'],
      ['Signed up', 'created_at'], ['Profile completed', 'profile_completed_at'], ['Approved', 'approved_at'],
      ['Last renewed', 'renewed_at'], ['Lapsed', 'lapsed_at'],
    ];
    const lines = [cols.map((c) => csvCell(c[0])).join(',')]
      .concat(filtered().map((m) => cols.map((c) => csvCell(m[c[1]])).join(',')));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `kamsa-members-${new Date().toISOString().slice(0, 10)}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
  });

  ['#fSearch', '#fStatus', '#fChapter'].forEach((id) => $(id).addEventListener(id === '#fSearch' ? 'input' : 'change', renderAll));
  $('#clearFilters').addEventListener('click', () => {
    $('#fSearch').value = '';
    $('#fStatus').value = '';
    $('#fChapter').value = '';
    renderAll();
  });

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  (async function init() {
    const state = await K.getState({ verify: true });
    if (state.stage === 'signed_out' || state.stage === 'unconfirmed') return K.go(K.pageForStage(state.stage));
    $('#loading').hidden = true;
    if (!state.isAdmin) {
      K.showMessage(msg, 'This page is for KAMSA national board admins only.', 'error');
      return;
    }
    try {
      await Promise.all([loadMembers(), loadLeaders(), loadUnmatched()]);
      $('#adminArea').hidden = false;
    } catch (err) {
      K.showMessage(msg, K.friendlyError(err, 'Members could not be loaded. Please refresh the page.'), 'error');
    }
  })().catch((err) => {
    $('#loading').hidden = true;
    K.showMessage(msg, K.friendlyError(err, 'The admin page could not load. Please refresh.'), 'error');
  });
})();
