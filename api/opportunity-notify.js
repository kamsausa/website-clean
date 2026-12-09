// Vercel Function: POST /api/opportunity-notify
// Called by the database (public.kamsa_opportunities_notify) for opportunities submitted on the website:
//   • new submission           → emails the board that it's waiting in the admin review queue
//   • published or declined    → emails the person who submitted it
//
// Uses the same environment variables as /api/member-status:
//   WEBHOOK_SECRET, BREVO_API_KEY, BREVO_SENDER_EMAIL, BOARD_NOTIFY_EMAIL, SITE_URL
// The database keeps its copy of WEBHOOK_SECRET in Supabase Vault as "kamsa_webhook_secret".
import crypto from 'node:crypto';
import { boardRecipients } from './_lib/board.js';

const BREVO = 'https://api.brevo.com/v3';

function equalBytes(a, b) {
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Node reads header values as Latin-1; the secret may contain non-ASCII characters (see member-status.js).
function sameSecret(given, expected) {
  if (!given || !expected) return false;
  const want = Buffer.from(String(expected), 'utf8');
  return equalBytes(Buffer.from(String(given), 'latin1'), want)
      || equalBytes(Buffer.from(String(given), 'utf8'), want);
}

const clean = (v, max = 200) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function send(body) {
  const res = await fetch(`${BREVO}/smtp/email`, {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Brevo send failed (${res.status}): ${await res.text()}`);
}

function letter({ first, heading, paragraphs, button, url }) {
  const ps = paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#26405f">${esc(p)}</p>`).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:36px 32px">
<tr><td>
<p style="margin:0 0 22px;font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#c8102e">KAMSA Opportunities Database</p>
<h1 style="margin:0 0 18px;font-size:24px;line-height:1.25;color:#0b2545">${esc(heading)}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#26405f">Hi ${esc(first || 'there')},</p>
${ps}
${button ? `<p style="margin:26px 0 8px"><a href="${esc(url)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#c8102e;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none">${esc(button)}</a></p>` : ''}
<p style="margin:26px 0 0;font-size:13px;line-height:1.6;color:#5c7291">Questions? Reply to kamsa.usa@gmail.com.<br>Korean American Medical Student Association</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [`Hi ${first || 'there'},`, '', ...paragraphs, '', button ? `${button}: ${url}` : '', '', 'KAMSA — kamsa.usa@gmail.com'].join('\n');
  return { htmlContent: html, textContent: text };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!sameSecret(req.headers['x-webhook-secret'], process.env.WEBHOOK_SECRET)) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const { type, table, record: r, old_record: old } = body;
  if (table !== 'opportunities' || !r || !r.submitter_email) return res.status(200).json({ skipped: true });

  const site = process.env.SITE_URL || 'https://kamsaus.org';
  const sender = { email: process.env.BREVO_SENDER_EMAIL, name: 'KAMSA' };
  const title = clean(r.title, 160);
  const who = clean(r.submitter_name, 120);
  const first = who.split(' ')[0];
  const email = clean(r.submitter_email, 254);

  try {
    const board = type === 'INSERT' && r.status === 'pending' ? await boardRecipients('opportunities') : [];
    if (board.length) {
      await send({
        sender,
        to: board,
        replyTo: { email, name: who || undefined },
        subject: `New opportunity to review: ${title}`,
        textContent: [
          `${who} (${email}${r.submitter_org ? `, ${clean(r.submitter_org, 160)}` : ''}) suggested an opportunity.`,
          '',
          `Title: ${title}`,
          `Organization: ${clean(r.organization, 160)}`,
          `Category: ${clean(r.category, 60)}`,
          `Deadline: ${r.deadline_type === 'Fixed' && r.deadline ? r.deadline : clean(r.deadline_type, 40)}`,
          `Link: ${clean(r.link_url, 800)}`,
          '',
          clean(r.description, 3000),
          '',
          `Review it in the admin page: ${site}/admin.html`,
        ].join('\n'),
      });
    } else if (type === 'UPDATE' && old && old.status === 'pending' && r.status === 'published') {
      await send({
        sender,
        to: [{ email, name: who || undefined }],
        subject: `Your opportunity is now shared with KAMSA members`,
        ...letter({
          first,
          heading: 'Thanks — it’s live for KAMSA members',
          paragraphs: [
            `The national board reviewed “${title}” and added it to the KAMSA Opportunities Database, where our members can find it.`,
            'Thank you for helping Korean American medical students find opportunities. If anything about it changes, like a new deadline, just reply to this email.',
          ],
          button: 'Suggest another opportunity',
          url: `${site}/submit-opportunity.html`,
        }),
      });
    } else if (type === 'UPDATE' && old && old.status === 'pending' && r.status === 'declined') {
      const reason = clean(r.decline_reason, 1000);
      await send({
        sender,
        to: [{ email, name: who || undefined }],
        subject: `About the opportunity you shared with KAMSA`,
        ...letter({
          first,
          heading: 'Thank you for your submission',
          paragraphs: [
            `Thank you for sharing “${title}” with KAMSA. After review, the national board decided not to add it to the Opportunities Database at this time.`,
            ...(reason ? [`Note from the board: ${reason}`] : []),
            'We appreciate you thinking of our members, and you’re always welcome to suggest other opportunities.',
          ],
          button: 'Suggest another opportunity',
          url: `${site}/submit-opportunity.html`,
        }),
      });
    } else {
      return res.status(200).json({ skipped: true });
    }
  } catch (e) {
    console.error('opportunity-notify:', e.message);
    return res.status(502).json({ ok: false });
  }
  return res.status(200).json({ ok: true });
}
