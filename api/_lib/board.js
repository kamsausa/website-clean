// Who gets "waiting for review" alerts: everyone on the admin list in Supabase
// (public.admins), plus any addresses in BOARD_NOTIFY_EMAIL (comma-separated).
// Adding or removing an admin in Supabase changes the recipients automatically.
// boardRecipients('opportunities') also includes opportunity reviewers (public.opportunity_reviewers).
//
// The admin list is fetched with the public (publishable) Supabase key plus the shared
// webhook secret, which the database checks against Vault (kamsa_webhook_secret).

// Public values, the same ones the browser uses (supabase.js). Env vars override them.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://rhrdfdxhdyxceofpsioc.supabase.co';
const PUBLIC_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_8wgo1Ty4Y9vwQy0tUAjYhQ_dijJSViM';

export async function boardRecipients(scope = 'members') {
  const rpc = scope === 'opportunities' ? 'kamsa_opportunity_notify_emails' : 'kamsa_board_notify_emails';
  const emails = new Set(
    String(process.env.BOARD_NOTIFY_EMAIL || '')
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)),
  );
  try {
    const res = await fetch(`${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/rpc/${rpc}`, {
      method: 'POST',
      headers: { apikey: PUBLIC_KEY, authorization: `Bearer ${PUBLIC_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_secret: process.env.WEBHOOK_SECRET || '' }),
    });
    if (res.ok) {
      const list = await res.json();
      (Array.isArray(list) ? list : []).forEach((e) => { if (typeof e === 'string' && e.includes('@')) emails.add(e.toLowerCase()); });
    } else {
      console.error('boardRecipients: admin list request failed', res.status);
    }
  } catch (e) {
    console.error('boardRecipients:', e.message);
  }
  return Array.from(emails).map((email) => ({ email }));
}
