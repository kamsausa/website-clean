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
      .select('partner, description, code, url, link_label, logo_path')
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
      const card = el('article', { class: 'perk' }, logo, el('h3', {}, p.partner), el('p', {}, p.description));
      if (p.code) {
        const copy = el('button', { type: 'button', class: 'btn btn-secondary btn-small' }, 'Copy code');
        copy.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(p.code); copy.textContent = 'Copied'; } catch (_) { copy.textContent = 'Select and copy'; }
          setTimeout(() => { copy.textContent = 'Copy code'; }, 1800);
        });
        card.append(el('div', { class: 'code-row' }, el('span', { class: 'code' }, p.code), copy));
      }
      const href = K.safeHttpsUrl(p.url);
      if (href) {
        card.append(el('a', { href, target: '_blank', rel: 'noopener noreferrer', style: 'font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase' },
          `${p.link_label || 'Visit ' + p.partner} →`));
      }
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
    $('#adminLink').hidden = !state.isAdmin;
    $('#chapterLink').hidden = !(state.isAdmin || (state.stage === 'active' && (state.chapterLeader || []).some((l) => l.status === 'approved')));
    $$('[data-membership-id]').forEach((n) => { n.textContent = m.membership_id || 'being assigned'; });
    $('#emailPrefState').textContent = m.national_emails === false ? 'Off' : 'On';

    const showMembers = state.stage === 'active' || state.isAdmin;
    $('#memberArea').hidden = !showMembers;
    $('#pendingPanel').hidden = showMembers || state.stage !== 'pending';
    $('#inactivePanel').hidden = showMembers || state.stage !== 'inactive';
    $('#lapsedPanel').hidden = showMembers || state.stage !== 'lapsed';
    renderRenewal();
    renderDeclined();

    if (state.stage === 'pending') {
      $('#pendingHeading').textContent = m.first_name ? `You're all set, ${m.first_name}` : "You're all set";
      $('#pendingEmail').textContent = state.user.email;
      $('#pendingChapter').textContent = m.regional_chapter && m.regional_chapter !== 'Not sure yet'
        ? `Once you're approved, we'll introduce you to the ${m.regional_chapter} chapter leads.`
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

  // A declined application: say why, and let them fix it when they can.
  // Wording matches the email in api/member-status.js (reasons from public.kamsa_decline_reasons()).
  const DECLINED = {
    school_email: { fixable: true, reason: "Your application didn't include a valid school email ending in .edu. KAMSA uses it to confirm that members are current students or recent graduates.", next: 'Choose "Update my application", add your .edu school email, and resubmit. The board will review it again.' },
    unverified_enrollment: { fixable: true, reason: "We weren't able to confirm your enrollment at the school listed on your application.", next: 'Choose "Update my application", check your school, graduation year, and .edu school email, and resubmit.' },
    incomplete: { fixable: true, reason: "Some required information on your application was missing or didn't look accurate.", next: 'Choose "Update my application", review each field, and resubmit.' },
    not_eligible: { reason: 'KAMSA membership is open to pre-medical students, medical students, and recent medical school graduates.' },
    non_us: { reason: 'KAMSA membership is for students at schools in the United States.' },
    duplicate: { reason: 'It looks like you already have a KAMSA account under another email address. Please log in with that email instead.' },
    under_18: { reason: 'KAMSA membership is open to people who are 18 or older.' },
    other: { reason: 'The national board shared the note below.' },
  };
  function renderDeclined() {
    const m = state.member || {};
    const declined = m.membership_status === 'rejected';
    $('#declineInfo').hidden = !declined;
    $('#inactiveText').hidden = declined;
    $('#reopenApplication').hidden = true;
    $('#inactiveTitle').textContent = declined ? "Your application wasn't approved" : "Your membership isn't active";
    if (!declined) return;
    const d = DECLINED[m.rejection_reason] || { reason: 'The national board was not able to approve your application.' };
    $('#declineReasonText').textContent = d.reason;
    $('#declineNoteText').hidden = !m.rejection_note;
    $('#declineNoteText').textContent = m.rejection_note ? `Note from the board: ${m.rejection_note}` : '';
    $('#declineNextText').replaceChildren(d.next || 'Questions, or think we got this wrong? Email ', d.next ? '' : el('a', { href: 'mailto:kamsa.usa@gmail.com' }, 'kamsa.usa@gmail.com'), d.next ? '' : '.');
    $('#reopenApplication').hidden = !d.fixable;
  }
  $('#reopenApplication').addEventListener('click', async () => {
    const btn = $('#reopenApplication');
    K.setBusy(btn, true, 'Opening…');
    const { error } = await sb.rpc('reopen_my_application');
    if (error) {
      K.setBusy(btn, false);
      return K.showMessage(msg, K.friendlyError(error, 'Your application could not be reopened. Please email kamsa.usa@gmail.com.'), 'error');
    }
    K.go(K.pageForStage('needs_profile'));
  });

  // Renewal date, reminder banner, and the lapsed page.
  function renderRenewal() {
    const m = state.member || {};
    const info = K.renewalInfo(m);
    const banner = $('#renewBanner');
    banner.hidden = true;
    banner.classList.remove('urgent');
    $('#renewLine').textContent = '';
    if (!info) return;
    if (m.membership_status === 'active') {
      $('#renewLine').textContent = ` · Member through ${K.fmtLongDate(info.due)}`;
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
