-- Partner perks: a highlighted discount badge and an optional note on each card.
-- Run once in the Supabase SQL editor (project rhrdfdxhdyxceofpsioc).

alter table public.partner_perks
  add column if not exists highlight text,  -- short deal shown as a red badge, e.g. '40% off'
  add column if not exists note text;       -- extra instruction shown under the description

update public.partner_perks
set highlight = '40% off',
    description = 'Medical scrubs, with free shipping on orders over $50, through the KAMSA member portal.',
    note = 'When you request access, enter "KAMSA" in the Company/Organization field.',
    url = 'https://d1304w04.na1.hs-sales-engage.com/Ctc/5E+23284/d1304W04/JkM2-6qcW6N1vHY6lZ3mRW2L6cC592rnt6N6DLrpX1ZMwqW7Wmd2v7XxyrxN9lRkYzXJMSJW52H2Kv2cl27VVNCfCB2Qyy33W7fv3Mc70qSVbW4TCDlL5nclSbW26Vrgj8vLmx7W4hp_qr1Q7QM8VXK5WR8PVD70W31wvwZ8lCFsrW17W3Ng8TdZc4W3ts4gn9fSJLQW3mphyd2_8h6jW4TR8jc47RnKfVKZrZW5bC1HmVD1MnN5llYK4W8V1spz4Sddv8W1jwWsp8dQlxlW1-wsb24sfS_xW4lV3-f8bbV8sdjLNRd04'
where partner ilike 'jaanuu%';

update public.partner_perks
set highlight = '20% off'
where partner ilike 'studyremote%';

select partner, highlight, description, note, url from public.partner_perks order by sort_order;
