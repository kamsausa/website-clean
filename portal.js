// portal.html — member portal. Shows the right view for the member's stage:
// pending review, lapsed (renew), inactive, or resources, a link to the directory, and perks for
// active members, plus the yearly renewal reminder.
// Access is enforced by the database; this page only decides what to display.
(function () {
  'use strict';
  const K = window.KAMSA;
  const { $, $$, el } = K;
  const sb = K.sb();
  const msg = $('#message');

  let state = null;

  $('#logout').addEventListener('click', K.signOut);
  sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') K.go(K.PAGES.login); });

  // ---------------------------------------------------------------------------
  // Member resources (links stored in the database; only active members can read them)
  // ---------------------------------------------------------------------------
  async function loadResources() {
    const grid = $('#resourceGrid');
    const { data, error } = await sb.from('member_resources')
      .select('title, description, url, link_label')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) {
      grid.replaceChildren(el('p', { class: 'empty' }, 'We could not load member resources right now. Please refresh the page.'));
      return;
    }
    // The Opportunities Database moved from a Google Sheet into the site; open the
    // members-only page here (in this tab) whichever link the resource row still has.
    const isOpps = (r) => /1fItskALhqwrv9acenSP_Jrw7S4Y91zlzn7KEE8Yin5M|\/opportunities\.html/.test(r.url || '');
    const items = (data || []).filter((r) => isOpps(r) || K.safeHttpsUrl(r.url));
    if (!items.length) {
      $('#resourcesSection').hidden = true;
      return;
    }
    grid.replaceChildren(...items.map((r) => el('article', { class: 'resource-card' },
      el('div', {}, el('h3', {}, r.title), el('p', {}, r.description)),
      isOpps(r)
        ? el('a', { class: 'btn btn-primary', href: 'opportunities.html' }, 'Browse opportunities')
        : el('a', { class: 'btn btn-primary', href: K.safeHttpsUrl(r.url), target: '_blank', rel: 'noopener noreferrer' },
          (r.link_label || 'Open') + ' ↗'))));
  }

  // ---------------------------------------------------------------------------
  // Perks (stored in the database; only active members can read them)
  // ---------------------------------------------------------------------------
  async function loadPerks() {
    const grid = $('#perkGrid');
    const { data, error } = await sb.from('partner_perks')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) {
      grid.replaceChildren(el('p', { class: 'empty' }, 'We could not load partner perks right now.'));
      return;
    }
    if (!data.length) {
      grid.replaceChildren(el('p', { class: 'empty' }, 'New partner perks are coming soon.'));
      return;
    }
    grid.replaceChildren(...data.map((p) => {
      // Partner logo from the site's partners/ folder; a wordmark stands in when there isn't one.
      const logoPath = /^partners\/[a-z0-9-]+\.(png|jpe?g|svg|webp)$/.test(p.logo_path || '') ? p.logo_path : null;
      const logo = el('div', { class: 'perk-logo' }, logoPath
        ? el('img', { src: logoPath, alt: `${p.partner} logo`, loading: 'lazy' })
        : el('span', { class: 'perk-wordmark' }, p.partner));
      const card = el('article', { class: 'perk' }, logo);
      if (p.highlight) card.append(el('span', { class: 'perk-deal' }, p.highlight));
      card.append(el('h3', {}, p.partner), el('p', {}, p.description));
      if (p.note) card.append(el('p', { class: 'perk-note' }, p.note));
      // Code and link sit together at the bottom so every card's button lines up.
      const actions = el('div', { class: 'perk-actions' });
      if (p.code) {
        const copy = el('button', { type: 'button', class: 'btn btn-secondary btn-small' }, 'Copy code');
        copy.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(p.code); copy.textContent = 'Copied'; } catch (_) { copy.textContent = 'Select and copy'; }
          setTimeout(() => { copy.textContent = 'Copy code'; }, 1800);
        });
        actions.append(el('div', { class: 'code-row' }, el('span', { class: 'code' }, p.code), copy));
      }
      const href = K.safeHttpsUrl(p.url);
      if (href) {
        actions.append(el('a', { class: 'perk-link', href, target: '_blank', rel: 'noopener noreferrer' },
          `${p.link_label || 'Visit ' + p.partner} →`));
      }
      card.append(actions);
      return card;
    }));
  }

  // ---------------------------------------------------------------------------
  // Profile dialog
  // ---------------------------------------------------------------------------
  const dialog = $('#profileDialog');
  const pmsg = $('#profileMessage');
  let profileForm = null;
  let renewing = false;

  function canRenew() {
    const info = K.renewalInfo(state.member);
    return !!info && info.phase !== 'current';
  }

  function openProfile({ renew = false } = {}) {
    K.showMessage(pmsg, '');
    renewing = renew && canRenew();
    $('#profileDialogTitle').textContent = renewing ? 'Renew your membership' : 'Profile & settings';
    $('#saveProfile').textContent = renewing ? 'Confirm and renew' : 'Save changes';
    $('#renewIntro').hidden = !renewing;
    profileForm = K.ProfileForm.mount($('#profileFields'), {
      member: state.member,
      userId: state.user.id,
      lockCore: state.stage === 'active' || state.stage === 'lapsed',
      renewal: renewing,
    });
    profileForm.onError = (t) => K.showMessage(pmsg, t, 'error');
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }
  function closeProfile() {
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
  }

  $('#closeProfile').addEventListener('click', closeProfile);
  $('#cancelProfile').addEventListener('click', closeProfile);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeProfile(); });

  $('#profileDialogForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    K.showMessage(pmsg, '');
    if (!profileForm.validate()) return K.showMessage(pmsg, 'A few fields need your attention.', 'error');
    const btn = $('#saveProfile');
    K.setBusy(btn, true, renewing ? 'Renewing…' : 'Saving…');
    try {
      const wasLapsed = state.stage === 'lapsed';
      const updated = await profileForm.save({ mode: renewing ? 'renew' : state.stage === 'active' ? 'update' : 'complete' });
      state.member = { ...state.member, ...updated };
      K.setBusy(btn, false);
      if (renewing) {
        const info = K.renewalInfo(state.member);
        state.stage = 'active';
        K.showMessage(pmsg, `Thanks for renewing! You're a member through ${K.fmtLongDate(info && info.due)}.`, 'success');
        renderStage();
        if (wasLapsed) await Promise.all([loadResources(), loadPerks()]);
        setTimeout(closeProfile, 1400);
        return;
      }
      K.showMessage(pmsg, 'Your profile has been updated.', 'success');
      renderStage();
      setTimeout(closeProfile, 800);
    } catch (err) {
      K.setBusy(btn, false);
      K.showMessage(pmsg, K.friendlyError(err, 'We could not save your profile. Please try again.'), 'error');
    }
  });

  // ---------------------------------------------------------------------------
  // Stage rendering
  // ---------------------------------------------------------------------------
  function renderStage() {
    const m = state.member || {};
    $('#loading').hidden = true;
    $('#openProfile').hidden = false;
    $('#adminLink').hidden = !(state.isAdmin || state.isOppReviewer);
    if (!state.isAdmin && state.isOppReviewer) $('#adminLink').textContent = 'Review opportunities';
    $('#chapterLink').hidden = !(state.isAdmin || (state.stage === 'active' && (state.chapterLeader || []).some((l) => l.status === 'approved')));
    $$('[data-membership-id]').forEach((n) => { n.textContent = m.membership_id || 'being assigned'; });
    $('#cardName').textContent = [m.first_name, m.last_name].filter(Boolean).join(' ') || '—';
    $('#cardChapter').textContent = m.regional_chapter && m.regional_chapter !== 'Not sure yet' ? K.chapterName(m.regional_chapter) : 'Not assigned yet';
    $('#emailPrefState').textContent = m.national_emails === false ? 'Off' : 'On';

    const showMembers = state.stage === 'active' || state.isAdmin;
    $('#memberArea').hidden = !showMembers;
    $('#pendingPanel').hidden = showMembers || state.stage !== 'pending';
    $('#inactivePanel').hidden = showMembers || state.stage !== 'inactive';
    $('#lapsedPanel').hidden = showMembers || state.stage !== 'lapsed';
    renderRenewal();

    if (state.stage === 'pending') {
      $('#pendingHeading').textContent = m.first_name ? `You're all set, ${m.first_name}` : "You're all set";
      $('#pendingEmail').textContent = state.user.email;
      $('#pendingChapter').textContent = m.regional_chapter && m.regional_chapter !== 'Not sure yet'
        ? `Once you're approved, we'll introduce you to the ${K.chapterName(m.regional_chapter)} chapter leads.`
        : m.regional_chapter === 'Not sure yet'
          ? "Once you're approved, we'll help you find the right regional chapter."
          : '';
    }
    if (showMembers) {
      $('#welcome').textContent = m.first_name ? `Welcome back, ${m.first_name}` : 'Member Portal';
      if (state.isAdmin && state.stage !== 'active') {
        K.showMessage(msg, `You're viewing the portal as an admin. Your own membership is ${m.membership_status || 'not set up'}.`, '');
      }
    }
  }

  // Renewal date, reminder banner, and the lapsed page.
  function renderRenewal() {
    const m = state.member || {};
    const info = K.renewalInfo(m);
    const banner = $('#renewBanner');
    banner.hidden = true;
    banner.classList.remove('urgent');
    $('#renewLine').textContent = '—';
    if (!info) return;
    if (m.membership_status === 'active') {
      $('#renewLine').textContent = K.fmtLongDate(info.due);
    }
    if (info.phase === 'open') {
      banner.hidden = false;
      $('#renewTitle').textContent = 'Time to renew your membership';
      $('#renewText').textContent = `Your membership renews on ${K.fmtLongDate(info.due)}. Take a minute to confirm your details and update anything that has changed.`;
    } else if (info.phase === 'grace') {
      banner.hidden = false;
      banner.classList.add('urgent');
      $('#renewTitle').textContent = 'Your membership is due for renewal';
      $('#renewText').textContent = `It was due on ${K.fmtLongDate(info.due)}. Renew by ${K.fmtLongDate(info.graceEnds)} to keep access to the directory, resources, and perks.`;
    } else if (info.phase === 'lapsed') {
      $('#lapsedHeading').textContent = m.first_name ? `Welcome back, ${m.first_name}` : 'Your membership has lapsed';
      $('#lapsedText').textContent = `Your membership lapsed on ${K.fmtLongDate(new Date(m.lapsed_at))} because it wasn't renewed. Renew now to get the directory, member resources, and partner perks back right away.`;
    }
  }

  $$('[data-open-profile]').forEach((b) => b.addEventListener('click', () => openProfile()));
  $('#openProfile').addEventListener('click', () => openProfile());
  $$('[data-open-renewal]').forEach((b) => b.addEventListener('click', () => openProfile({ renew: true })));

  (async function init() {
    state = await K.getState({ verify: true });
    if (state.stage === 'signed_out' || state.stage === 'unconfirmed' || state.stage === 'needs_profile') {
      return K.go(K.pageForStage(state.stage));
    }
    if (state.stage === 'error') {
      $('#loading').hidden = true;
      return K.showMessage(msg, K.friendlyError(state.error, 'We could not load your account. Please refresh the page.'), 'error');
    }
    renderStage();
    // directory.html sends people here with ?profile=1 to change their listing.
    if (new URLSearchParams(location.search).get('profile') === '1') {
      history.replaceState(null, '', location.pathname);
      openProfile();
    }
    // Reminder emails link to portal.html?renew=1.
    if (new URLSearchParams(location.search).get('renew') === '1') {
      history.replaceState(null, '', location.pathname);
      if (canRenew()) openProfile({ renew: true });
    }
    if (state.stage === 'active' || state.isAdmin) {
      await Promise.all([loadResources(), loadPerks()]);
    }
  })().catch((err) => {
    $('#loading').hidden = true;
    K.showMessage(msg, K.friendlyError(err, 'We could not load the portal. Please refresh the page.'), 'error');
  });
})();
