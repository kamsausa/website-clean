// Member profile form, shared by signup.html (the membership application), onboarding.html
// (older accounts that still need a profile) and the "My profile" dialog in portal.html.
//
//   const form = KAMSA.ProfileForm.mount(container, { member, userId, lockCore });
//   if (form.validate()) await form.save();   // returns the updated member row
//   form.values()                              // the application, for sign-up (signup: true)
//
// lockCore = true once a member is approved: name, school, graduation year and
// status become read-only (the database enforces the same rule).
(function () {
  'use strict';
  const K = window.KAMSA;
  const { el, $, $$ } = K;

  const TEMPLATE = `
    <div class="stack">
      <p class="hint" style="margin:0">All fields are required unless marked optional.</p>
      <div class="row2">
        <label class="field">
          <span class="field-label">First name</span>
          <input id="pf-first" type="text" autocomplete="given-name" maxlength="80" required>
        </label>
        <label class="field">
          <span class="field-label">Last name</span>
          <input id="pf-last" type="text" autocomplete="family-name" maxlength="80" required>
        </label>
      </div>

      <fieldset id="pf-status-set">
        <legend class="field-label">Current status</legend>
        <div class="choice-grid" id="pf-status"></div>
      </fieldset>

      <div class="field school-picker" id="pf-school-field">
        <label class="field-label" for="pf-school" id="pf-school-label">School</label>
        <div class="combo">
          <input id="pf-school" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false"
                 aria-controls="pf-school-list" autocomplete="off" maxlength="160" required
                 placeholder="Choose your current status first" disabled>
          <ul id="pf-school-list" class="combo-list" role="listbox" hidden></ul>
        </div>
        <p class="hint" id="pf-school-hint">Start typing your school's name or abbreviation, then pick it from the list.</p>
        <label class="field" id="pf-school-other-wrap" hidden style="margin-top:10px">
          <span class="field-label">Your school's full name</span>
          <input id="pf-school-other" type="text" autocomplete="organization" maxlength="160">
          <p class="hint">Please write the full official name. The board will add it to the list.</p>
        </label>
      </div>

      <div class="row2">
        <label class="field">
          <span class="field-label">Graduation year</span>
          <input id="pf-year" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required placeholder="2028">
          <p class="hint">Expected year you finish your current program.</p>
        </label>
        <label class="field" data-core-only>
          <span class="field-label">School email</span>
          <input id="pf-school-email" type="email" autocomplete="off" maxlength="254" placeholder="you@school.edu" required>
          <p class="hint" id="pf-school-email-hint">Your school-issued email ending in <strong>.edu</strong> or <strong>.org</strong>, used to confirm you're a current student or recent graduate. Applications without one can't be approved. Not shown in the directory.</p>
        </label>
      </div>

      <label class="field">
        <span class="field-label">Regional chapter</span>
        <select id="pf-chapter" required></select>
        <p class="hint">We'll pass your details to that chapter's leads so they can add you to their roster and group chats.</p>
      </label>

      <fieldset>
        <legend class="field-label">Specialty interests <span class="opt">(up to 3, optional)</span></legend>
        <input id="pf-spec-search" type="search" placeholder="Search specialties" aria-label="Search specialties" style="margin-bottom:10px">
        <div class="chips" id="pf-specs" role="group" aria-describedby="pf-spec-count"></div>
        <p class="hint" id="pf-spec-count" aria-live="polite"></p>
      </fieldset>

      <label class="field">
        <span class="field-label">LinkedIn <span class="opt">(optional)</span></span>
        <input id="pf-linkedin" type="url" inputmode="url" autocomplete="url" maxlength="240" placeholder="linkedin.com/in/your-name">
      </label>

      <div class="field" data-photo-field>
        <span class="field-label">Profile photo <span class="opt">(optional)</span></span>
        <div class="avatar-row">
          <div class="avatar" id="pf-avatar" aria-hidden="true">K</div>
          <div>
            <div class="avatar-actions">
              <label class="btn btn-secondary btn-small" for="pf-photo" tabindex="0" id="pf-photo-label">Upload photo</label>
              <input id="pf-photo" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only">
              <button type="button" class="btn-link" id="pf-photo-remove" hidden>Remove</button>
            </div>
            <p class="hint" style="margin-top:8px">JPG, PNG, or WebP. We resize it and remove location data before uploading.</p>
          </div>
        </div>
      </div>

      <fieldset id="pf-consent-set">
        <legend class="field-label">Membership directory</legend>
        <p class="hint" style="margin:0 0 10px">Listed members can see your name, school, class year, chapter, specialty interests, email, and LinkedIn. Only approved members can see the directory, and you can change this anytime.</p>
        <div class="choice-grid">
          <label class="choice"><input type="radio" name="pf-consent" value="yes"><span>Yes, include me</span></label>
          <label class="choice"><input type="radio" name="pf-consent" value="no"><span>No, keep me private</span></label>
        </div>
      </fieldset>

      <fieldset id="pf-news-set">
        <legend class="field-label">Emails from KAMSA National</legend>
        <p class="hint" style="margin:0 0 10px">Newsletters, national events, and opportunities. Emails about your account, like approval and renewal reminders, come either way. You can change this anytime in the member portal.</p>
        <div class="choice-grid">
          <label class="choice"><input type="radio" name="pf-news" value="yes"><span>Yes, send me KAMSA National emails</span></label>
          <label class="choice"><input type="radio" name="pf-news" value="no"><span>No thanks</span></label>
        </div>
      </fieldset>

      <fieldset id="pf-lead-set" data-signup-only>
        <legend class="field-label">Regional chapter leadership</legend>
        <p class="hint" style="margin:0 0 10px">Are you currently on a regional chapter's leadership team? The national board confirms leadership roles before chapter tools open up.</p>
        <div class="choice-grid">
          <label class="choice"><input type="radio" name="pf-lead" value="no"><span>No</span></label>
          <label class="choice"><input type="radio" name="pf-lead" value="yes"><span>Yes, I'm a chapter leader</span></label>
        </div>
        <div class="row2" id="pf-lead-details" hidden style="margin-top:12px">
          <label class="field">
            <span class="field-label">Chapter you lead</span>
            <select id="pf-lead-chapter"></select>
          </label>
          <label class="field">
            <span class="field-label">Position</span>
            <select id="pf-lead-position"></select>
          </label>
        </div>
        <label class="field" id="pf-lead-other-wrap" hidden style="margin-top:10px">
          <span class="field-label">Position title</span>
          <input id="pf-lead-other" type="text" maxlength="60">
        </label>
      </fieldset>
    </div>`;

  function mount(container, { member: initialMember = {}, userId, lockCore = false, signup = false, renewal = false } = {}) {
    if (renewal) lockCore = false; // renewal is when school, year and status can change
    let member = { ...initialMember };
    container.innerHTML = TEMPLATE; // static markup only; values are set below via DOM properties

    const f = {
      first: $('#pf-first', container),
      last: $('#pf-last', container),
      school: $('#pf-school', container),
      schoolList: $('#pf-school-list', container),
      schoolLabel: $('#pf-school-label', container),
      schoolHint: $('#pf-school-hint', container),
      schoolOther: $('#pf-school-other', container),
      schoolOtherWrap: $('#pf-school-other-wrap', container),
      leadDetails: $('#pf-lead-details', container),
      leadChapter: $('#pf-lead-chapter', container),
      leadPosition: $('#pf-lead-position', container),
      leadOther: $('#pf-lead-other', container),
      leadOtherWrap: $('#pf-lead-other-wrap', container),
      year: $('#pf-year', container),
      schoolEmail: $('#pf-school-email', container),
      status: $('#pf-status', container),
      chapter: $('#pf-chapter', container),
      specSearch: $('#pf-spec-search', container),
      specs: $('#pf-specs', container),
      specCount: $('#pf-spec-count', container),
      linkedin: $('#pf-linkedin', container),
      avatar: $('#pf-avatar', container),
      photo: $('#pf-photo', container),
      photoLabel: $('#pf-photo-label', container),
      photoRemove: $('#pf-photo-remove', container),
    };

    // Status choices
    K.STATUSES.forEach((s) => {
      f.status.append(el('label', { class: 'choice' },
        el('input', { type: 'radio', name: 'pf-status', value: s.value }),
        el('span', {}, s.value, el('small', {}, s.hint))));
    });

    // Chapter options
    f.chapter.append(
      el('option', { value: '' }, 'Choose one'),
      ...K.CHAPTERS.map((c) => el('option', { value: c }, K.chapterName(c))),
      el('option', { value: 'Not sure yet' }, 'Not sure yet — help me find one'),
      el('option', { value: 'none' }, 'No chapter for now'));

    // Specialty chips
    K.SPECIALTIES.forEach((s) => {
      f.specs.append(el('label', { class: 'chip', 'data-name': s.toLowerCase() },
        el('input', { type: 'checkbox', value: s }), el('span', {}, s)));
    });
    const specBoxes = () => $$('input[type="checkbox"]', f.specs);
    function updateSpecLimit() {
      const checked = specBoxes().filter((b) => b.checked).length;
      specBoxes().forEach((b) => { b.disabled = !b.checked && checked >= K.MAX_SPECIALTIES; });
      f.specCount.textContent = `${checked} of ${K.MAX_SPECIALTIES} selected`;
    }
    f.specs.addEventListener('change', updateSpecLimit);
    f.specSearch.addEventListener('input', () => {
      const q = f.specSearch.value.trim().toLowerCase();
      $$('.chip', f.specs).forEach((c) => { c.hidden = q && !c.dataset.name.includes(q); });
    });
    f.photoLabel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f.photo.click(); }
    });

    // ---- Fill current values ----
    f.first.value = member.first_name || '';
    f.last.value = member.last_name || '';
    f.year.value = member.graduation_year || '';
    f.schoolEmail.value = member.school_email || '';
    const st = $$(`input[name="pf-status"]`, container).find((r) => r.value === member.current_status);
    if (st) st.checked = true;
    if (member.regional_chapter) {
      if (!K.CHAPTERS.includes(member.regional_chapter)) f.chapter.append(el('option', { value: member.regional_chapter }, K.chapterName(member.regional_chapter)));
      f.chapter.value = member.regional_chapter;
    }
    else if (member.profile_completed_at) f.chapter.value = 'none';
    const chosen = new Set(Array.isArray(member.specialty_interest) ? member.specialty_interest : []);
    specBoxes().forEach((b) => { b.checked = chosen.has(b.value); });
    updateSpecLimit();
    f.linkedin.value = member.linkedin_profile || '';
    const newsPref = member.profile_completed_at ? member.national_emails !== false : null;
    if (newsPref !== null) $(`input[name="pf-news"][value="${newsPref ? 'yes' : 'no'}"]`, container).checked = true;

    // ---- School picker: medical schools for medical students and alumni, colleges for pre-meds ----
    const OTHER = '__other__';
    let school = member.school_id
      ? { id: member.school_id, name: member.school_institution || '' }
      : member.school_institution ? { id: OTHER, name: member.school_institution } : null;
    let results = [];
    let active = -1;
    let searchSeq = 0;
    let searchTimer = null;
    const statusValue = () => ($('input[name="pf-status"]:checked', container) || {}).value || null;
    const isPremed = () => statusValue() === 'Pre-medical student';

    function setSchool(sel) {
      school = sel;
      f.school.value = sel ? (sel.id === OTHER ? 'Other — my school isn\'t listed' : sel.name) : '';
      f.schoolOtherWrap.hidden = !(sel && sel.id === OTHER);
      if (sel && sel.id === OTHER) {
        if (!f.schoolOther.value) f.schoolOther.value = sel.name || '';
      }
      closeList();
    }
    function closeList() {
      f.schoolList.hidden = true;
      f.school.setAttribute('aria-expanded', 'false');
      f.school.removeAttribute('aria-activedescendant');
      active = -1;
    }
    function renderList(q) {
      const items = results.map((r) => ({ id: r.id, name: r.name,
        meta: [r.short_name, [r.city, r.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ') }));
      items.push({ id: OTHER, name: 'Other — my school isn\'t listed', meta: 'Type its name yourself' });
      f.schoolList.replaceChildren(...items.map((it, i) => {
        const li = el('li', { role: 'option', id: `pf-school-opt-${i}`, class: 'combo-option', 'aria-selected': 'false' },
          el('span', { class: 'combo-name' }, it.name), it.meta ? el('span', { class: 'combo-meta' }, it.meta) : null);
        li.addEventListener('mousedown', (e) => { e.preventDefault(); choose(it); });
        return li;
      }));
      if (q.length >= 2 && !results.length) {
        f.schoolList.prepend(el('li', { class: 'combo-empty', role: 'presentation' }, 'No matches. Try another spelling or an abbreviation, or choose Other.'));
      }
      f.schoolList.hidden = false;
      f.school.setAttribute('aria-expanded', 'true');
      active = -1;
    }
    function choose(it) {
      if (it.id === OTHER) {
        setSchool({ id: OTHER, name: '' });
        f.schoolOther.focus();
      } else {
        setSchool({ id: it.id, name: it.name });
      }
      K.clearInvalid(f.school.closest('.field'));
    }
    function highlight(n) {
      const opts = $$('.combo-option', f.schoolList);
      if (!opts.length) return;
      active = (n + opts.length) % opts.length;
      opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === active)));
      f.school.setAttribute('aria-activedescendant', opts[active].id);
      opts[active].scrollIntoView({ block: 'nearest' });
    }
    async function search() {
      const q = f.school.value.trim();
      const seq = ++searchSeq;
      if (q.length < 2) { results = []; renderList(q); return; }
      const { data, error } = await K.sb().rpc('search_schools', { p_query: q, p_status: statusValue() });
      if (seq !== searchSeq) return; // a newer search is on its way
      results = error ? [] : (data || []);
      renderList(q);
    }
    f.school.addEventListener('input', () => {
      school = null;
      f.schoolOtherWrap.hidden = true;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(search, 180);
    });
    f.school.addEventListener('focus', () => { if (!school && !f.school.readOnly) search(); });
    f.school.addEventListener('blur', () => setTimeout(() => {
      if (document.activeElement === f.school) return; // focus came back
      closeList();
      if (!school) f.school.value = '';
    }, 120));
    f.school.addEventListener('keydown', (e) => {
      if (f.schoolList.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
      else if (e.key === 'Enter' && active >= 0) {
        e.preventDefault();
        const opt = $$('.combo-option', f.schoolList)[active];
        opt && opt.dispatchEvent(new MouseEvent('mousedown', { cancelable: true }));
      } else if (e.key === 'Escape') { closeList(); }
    });
    function syncSchoolToStatus({ clear }) {
      const st = statusValue();
      f.school.disabled = !st && !f.school.readOnly;
      f.schoolLabel.textContent = isPremed() ? 'College or university' : st === 'Alumni' ? 'Medical school you attended' : 'Medical school';
      f.school.placeholder = !st ? 'Choose your current status first'
        : isPremed() ? 'e.g., NYU, UCLA, Wellesley College' : 'e.g., Icahn Mount Sinai, ISMMS, NYITCOM';
      f.schoolHint.textContent = !st ? 'Pick your status above to see the matching list of schools.'
        : isPremed() ? 'Start typing your college\'s name or abbreviation, then pick it from the list. Not listed? Choose Other.'
          : 'Start typing your medical school\'s name or abbreviation, then pick it from the list. Not listed? Choose Other.';
      if (clear && school && school.id !== OTHER) setSchool(null);
    }
    f.status.addEventListener('change', () => syncSchoolToStatus({ clear: true }));
    syncSchoolToStatus({ clear: false });
    if (school) setSchool(school);

    // ---- Chapter leadership (sign-up only) ----
    const POSITIONS = ['President', 'Co-President', 'Vice President', 'Secretary', 'Treasurer', 'Membership Chair',
      'Events Chair', 'Outreach / Communications Chair', 'Social Media Chair', 'Campus Representative', 'Senior Advisor'];
    f.leadChapter.append(el('option', { value: '' }, 'Choose one'), ...K.CHAPTERS.filter((c) => c !== 'Not sure yet').map((c) => el('option', { value: c }, K.chapterName(c))));
    f.leadPosition.append(el('option', { value: '' }, 'Choose one'), ...POSITIONS.map((x) => el('option', { value: x }, x)), el('option', { value: 'Other' }, 'Other'));
    const leadValue = () => ($('input[name="pf-lead"]:checked', container) || {}).value || null;
    container.addEventListener('change', (e) => {
      if (e.target.name === 'pf-lead') f.leadDetails.hidden = leadValue() !== 'yes';
      if (e.target === f.leadPosition || e.target.name === 'pf-lead') {
        f.leadOtherWrap.hidden = !(leadValue() === 'yes' && f.leadPosition.value === 'Other');
      }
      if (e.target === f.chapter && !f.leadChapter.value && K.CHAPTERS.includes(f.chapter.value)) {
        f.leadChapter.value = f.chapter.value;
      }
    });
    if (!signup) $$('[data-signup-only]', container).forEach((n) => n.remove());
    function leadership() {
      if (!signup || leadValue() !== 'yes') return null;
      const position = f.leadPosition.value === 'Other' ? f.leadOther.value.trim() : f.leadPosition.value;
      return { chapter: f.leadChapter.value, position };
    }
    if (member.profile_completed_at) {
      const c = $(`input[name="pf-consent"][value="${member.consent_membership_directory ? 'yes' : 'no'}"]`, container);
      if (c) c.checked = true;
    }

    if (renewal) {
      $('#pf-school-email-hint', container).textContent = 'Your school or institution email (alumni can use a hospital or work address). Not shown in the directory.';
      // Names stay locked; everything else can be brought up to date.
      [f.first, f.last].forEach((i) => { i.readOnly = true; });
      $('.row2', container).after(
        el('p', { class: 'hint', style: 'margin-top:-6px' }, 'Need to change your name? Email ',
          el('a', { href: `mailto:${K.CONFIG.supportEmail || 'kamsa.usa@gmail.com'}` }, K.CONFIG.supportEmail || 'kamsa.usa@gmail.com'), '.'));
    }

    if (lockCore) {
      [f.first, f.last, f.school, f.year].forEach((i) => { i.readOnly = true; i.required = false; });
      f.school.disabled = false;
      f.school.value = member.school_institution || '';
      f.schoolOtherWrap.hidden = true;
      f.schoolHint.hidden = true;
      $$('input[name="pf-status"]', container).forEach((r) => { r.disabled = true; });
      $$('[data-core-only]', container).forEach((n) => { n.hidden = true; });
      $('#pf-status-set', container).after(
        el('p', { class: 'hint' }, 'Name, school, class year, and status are locked after approval. Email ',
          el('a', { href: `mailto:${K.CONFIG.supportEmail || 'kamsa.usa@gmail.com'}` }, K.CONFIG.supportEmail || 'kamsa.usa@gmail.com'),
          ' to change them.'));
    }

    // ---- Avatar ----
    let existingPath = member.profile_image_path || null;
    let pendingBlob = null;
    let removeRequested = false;

    function showInitials() {
      f.avatar.replaceChildren(K.initials(f.first.value, f.last.value));
    }
    function showImage(src) {
      f.avatar.replaceChildren(el('img', { src, alt: '' }));
    }
    async function loadExisting() {
      if (!existingPath) { showInitials(); f.photoRemove.hidden = true; return; }
      const urls = await K.signedAvatarUrls([existingPath]);
      if (urls[existingPath]) showImage(urls[existingPath]); else showInitials();
      f.photoRemove.hidden = false;
    }
    if (signup) {
      // No account exists yet, so there's nowhere to upload a photo. Members add one later
      // from Profile & settings in the portal.
      $('[data-photo-field]', container).remove();
      $('#pf-consent-set .hint', container).textContent =
        'Listed members can see your name, school, class year, chapter, specialty interests, email, and LinkedIn. Only approved members can see the directory, and you can change this anytime from the member portal.';
    } else {
      loadExisting();
    }
    [f.first, f.last].forEach((i) => i.addEventListener('input', () => {
      if (!pendingBlob && (!existingPath || removeRequested)) showInitials();
    }));

    f.photo.addEventListener('change', async () => {
      const file = f.photo.files && f.photo.files[0];
      f.photo.value = '';
      if (!file) return;
      try {
        pendingBlob = await K.prepareAvatar(file);
        removeRequested = false;
        showImage(URL.createObjectURL(pendingBlob));
        f.photoRemove.hidden = false;
        f.photoLabel.textContent = 'Change photo';
      } catch (e) {
        api.onError && api.onError(e.message);
      }
    });
    f.photoRemove.addEventListener('click', () => {
      pendingBlob = null;
      removeRequested = true;
      showInitials();
      f.photoRemove.hidden = true;
      f.photoLabel.textContent = 'Upload photo';
    });

    // ---- Validation ----
    function newsValue() {
      const r = $('input[name="pf-news"]:checked', container);
      return r ? r.value === 'yes' : null;
    }
    const schoolName = () => (school && school.id === OTHER ? f.schoolOther.value.trim() : school ? school.name : '');
    const schoolId = () => (school && school.id !== OTHER ? school.id : null);

    function consentValue() {
      const r = $('input[name="pf-consent"]:checked', container);
      return r ? r.value === 'yes' : null;
    }

    function validate() {
      K.clearInvalid(container);
      let firstBad = null;
      const bad = (input, msg) => { K.markInvalid(input, msg); firstBad = firstBad || input; };

      if (!lockCore) {
        if (!f.first.value.trim()) bad(f.first, 'Please enter your first name.');
        if (!f.last.value.trim()) bad(f.last, 'Please enter your last name.');
        if (!school) bad(f.school, statusValue() ? 'Please choose your school from the list, or choose Other.' : 'Choose your current status first, then your school.');
        else if (school.id === OTHER && f.schoolOther.value.trim().length < 3) bad(f.schoolOther, 'Please write your school\'s full name.');
        const y = Number(f.year.value);
        const now = new Date().getFullYear();
        if (!/^\d{4}$/.test(f.year.value.trim()) || y < 1960 || y > now + 10) {
          bad(f.year, `Enter a four-digit year between 1960 and ${now + 10}.`);
        }
        const se = f.schoolEmail.value.trim();
        const isSchoolEmail = /^[^@\s]+@([a-z0-9-]+\.)+(edu|org)$/i.test(se);
        if (!K.isEmail(se)) bad(f.schoolEmail, 'Please enter your school email.');
        // New applications need a .edu or .org address; renewals accept any school or work email
        // (alumni often move to hospital addresses).
        else if (!renewal && !isSchoolEmail) bad(f.schoolEmail, 'Your school email must end in .edu or .org (for example, you@school.edu). Personal emails like Gmail can\'t be used here.');
        if (!$('input[name="pf-status"]:checked', container)) {
          bad($('input[name="pf-status"]', container), 'Please choose your current status.');
        }
      }
      if (!f.chapter.value) bad(f.chapter, 'Please choose a chapter, or "No chapter for now".');
      try { K.normalizeLinkedIn(f.linkedin.value); } catch (e) { bad(f.linkedin, e.message); }
      if (consentValue() === null) {
        bad($('input[name="pf-consent"]', container), 'Please choose whether to be listed in the directory.');
      }
      if (newsValue() === null) {
        bad($('input[name="pf-news"]', container), 'Please choose whether to get emails from KAMSA National.');
      }
      if (signup) {
        if (!leadValue()) bad($('input[name="pf-lead"]', container), 'Please answer the chapter leadership question.');
        else if (leadValue() === 'yes') {
          if (!f.leadChapter.value) bad(f.leadChapter, 'Choose the chapter you lead.');
          if (!f.leadPosition.value) bad(f.leadPosition, 'Choose your position.');
          else if (f.leadPosition.value === 'Other' && f.leadOther.value.trim().length < 2) bad(f.leadOther, 'Enter your position title.');
        }
      }

      if (firstBad) {
        firstBad.focus({ preventScroll: true });
        firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
      }
      return true;
    }

    // ---- Save ----
    // mode 'complete' → complete_my_profile  (onboarding, or edits while pending)
    // mode 'update'   → update_my_profile    (approved members)
    // mode 'renew'    → renew_my_membership  (yearly renewal)
    async function save({ mode = renewal ? 'renew' : lockCore ? 'update' : 'complete' } = {}) {
      const linkedin = K.normalizeLinkedIn(f.linkedin.value) || null;
      const chapter = f.chapter.value === 'none' ? null : f.chapter.value;
      const specialties = specBoxes().filter((b) => b.checked).map((b) => b.value);
      const consent = consentValue() === true;

      let imagePath = removeRequested ? null : existingPath;
      let uploaded = null;
      if (pendingBlob) {
        uploaded = await K.uploadAvatar(userId, pendingBlob);
        imagePath = uploaded;
      }

      const rpc = mode === 'renew'
        ? K.sb().rpc('renew_my_membership', {
          p_school_institution: schoolName(),
          p_school_id: schoolId(),
          p_graduation_year: Number(f.year.value),
          p_current_status: statusValue(),
          p_regional_chapter: chapter,
          p_specialty_interest: specialties,
          p_linkedin_profile: linkedin,
          p_school_email: K.normalizeEmail(f.schoolEmail.value) || null,
          p_profile_image_path: imagePath,
          p_consent_membership_directory: consent,
        })
        : mode === 'update'
        ? K.sb().rpc('update_my_profile', {
          p_linkedin_profile: linkedin,
          p_regional_chapter: chapter,
          p_specialty_interest: specialties,
          p_profile_image_path: imagePath,
          p_consent_membership_directory: consent,
        })
        : K.sb().rpc('complete_my_profile', {
          p_first_name: f.first.value.trim(),
          p_last_name: f.last.value.trim(),
          p_school_institution: schoolName(),
          p_school_id: schoolId(),
          p_graduation_year: Number(f.year.value),
          p_current_status: statusValue(),
          p_regional_chapter: chapter,
          p_specialty_interest: specialties,
          p_linkedin_profile: linkedin,
          p_school_email: K.normalizeEmail(f.schoolEmail.value) || null,
          p_profile_image_path: imagePath,
          p_consent_membership_directory: consent,
          p_national_emails: newsValue() === true,
        });

      const { data, error } = await rpc;
      if (error) {
        if (uploaded) await K.removeAvatar(uploaded); // don't leave orphaned uploads
        throw error;
      }
      // complete_my_profile saves the email choice itself; the other modes use the settings call.
      let saved = data;
      if (mode !== 'complete' && newsValue() !== null && newsValue() !== (member.national_emails !== false)) {
        const pref = await K.sb().rpc('set_my_email_preference', { p_national_emails: newsValue() });
        if (pref.error) throw pref.error;
        saved = { ...(data || {}), national_emails: newsValue() };
      }
      member = { ...member, national_emails: newsValue() };

      // Clean up the previous photo once the new path is saved.
      if (existingPath && existingPath !== imagePath) await K.removeAvatar(existingPath);
      existingPath = imagePath;
      pendingBlob = null;
      removeRequested = false;
      return saved;
    }

    // The application as plain values (sign-up sends it with the account request).
    function values() {
      return {
        first_name: f.first.value.trim(),
        last_name: f.last.value.trim(),
        school_id: schoolId(),
        school_institution: schoolName(),
        graduation_year: Number(f.year.value),
        current_status: statusValue(),
        chapter_choice: f.chapter.value || null,
        regional_chapter: f.chapter.value === 'none' ? null : f.chapter.value || null,
        specialty_interest: specBoxes().filter((b) => b.checked).map((b) => b.value),
        linkedin_profile: K.normalizeLinkedIn(f.linkedin.value) || null,
        school_email: K.normalizeEmail(f.schoolEmail.value) || null,
        consent_membership_directory: consentValue() === true,
        national_emails: newsValue() === true,
        leadership: leadership(),
      };
    }

    const api = { validate, save, values, onError: null, fields: f };
    return api;
  }

  K.ProfileForm = { mount };
})();
