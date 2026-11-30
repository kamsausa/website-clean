// submit-opportunity.html — anyone can suggest an opportunity; it waits for board review.
// The database (submit_opportunity) checks every field again and rate-limits submissions.
(function () {
  'use strict';
  const K = window.KAMSA;
  const { $, $$ } = K;
  const sb = K.sb();
  const msg = $('#message');
  const form = $('#oppForm');

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  $('#oDeadline').min = todayIso();
  const syncDeadline = () => { $('#oDeadlineWrap').hidden = $('#oDeadlineType').value !== 'Fixed'; };
  $('#oDeadlineType').addEventListener('change', syncDeadline);
  syncDeadline();

  function normalizeLink(v) {
    let s = v.trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    if (/^http:\/\//i.test(s)) s = 'https://' + s.slice(7);
    return s;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    K.showMessage(msg, '');
    K.clearInvalid(form);
    let firstBad = null;
    const bad = (input, text) => { K.markInvalid(input, text); firstBad = firstBad || input; };
    const link = normalizeLink($('#oLink').value);
    const type = $('#oDeadlineType').value;
    const deadline = type === 'Fixed' ? $('#oDeadline').value : '';
    if ($('#oTitle').value.trim().length < 3) bad($('#oTitle'), 'Please enter a title.');
    if (!$('#oOrg').value.trim()) bad($('#oOrg'), 'Please enter the organization.');
    if (!$('#oCat').value) bad($('#oCat'), 'Please choose a category.');
    if ($('#oDesc').value.trim().length < 20) bad($('#oDesc'), 'Please describe it in a sentence or two.');
    if (!K.safeHttpsUrl(link)) bad($('#oLink'), 'Please add a full link, like https://example.org/program');
    if (type === 'Fixed' && !deadline) bad($('#oDeadline'), 'Choose the deadline, or pick "Rolling" or "Not announced yet".');
    else if (deadline && deadline < todayIso()) bad($('#oDeadline'), 'That deadline has already passed.');
    if (!$('#oName').value.trim()) bad($('#oName'), 'Please enter your name.');
    if (!K.isEmail($('#oEmail').value.trim())) bad($('#oEmail'), 'Please enter a valid email.');
    if (firstBad) {
      firstBad.focus();
      return K.showMessage(msg, 'A few fields need your attention.', 'error');
    }
    const btn = $('#oSubmit');
    K.setBusy(btn, true, 'Submitting…');
    const { error } = await sb.rpc('submit_opportunity', {
      p_title: $('#oTitle').value.trim(),
      p_organization: $('#oOrg').value.trim(),
      p_category: $('#oCat').value,
      p_audience: $$('#oAud input:checked').map((c) => c.value),
      p_description: $('#oDesc').value.trim(),
      p_link_url: link,
      p_deadline: deadline || null,
      p_deadline_type: type,
      p_benefit: $('#oBenefit').value.trim() || null,
      p_eligibility: $('#oElig').value.trim() || null,
      p_name: $('#oName').value.trim(),
      p_email: K.normalizeEmail($('#oEmail').value),
      p_affiliation: $('#oAffil').value.trim() || null,
      p_website: $('#oWebsite').value,
    });
    K.setBusy(btn, false);
    if (error) return K.showMessage(msg, K.friendlyError(error, 'Your submission could not be sent. Please try again, or email kamsa.usa@gmail.com.'), 'error');
    form.hidden = true;
    $('#thanks').hidden = false;
    $('#thanks').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('#another').addEventListener('click', () => {
    form.reset();
    syncDeadline();
    $('#thanks').hidden = true;
    form.hidden = false;
    $('#oTitle').focus();
  });
})();
