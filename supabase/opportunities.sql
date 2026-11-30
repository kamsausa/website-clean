-- Opportunities Database: member-only listings, a public submission form, and a board review queue.
-- Replaces the "KAMSA Opportunities & Resources Database" Google Sheet.

create table if not exists public.opportunities (
  id               uuid primary key default gen_random_uuid(),
  code             text unique,                                  -- OPP-001 …
  title            text not null check (length(btrim(title)) between 3 and 160),
  category         text not null check (category = any (array[
                     'Scholarship / Award', 'Research', 'Service / Volunteering', 'Partner Perk / Discount',
                     'Conference / Abstract', 'Career / Skills', 'Mentorship', 'Grant / Chapter Funding', 'Leadership', 'Other'])),
  audience         text[] not null default '{}' check (audience <@ array[
                     'All medical students', 'MS1–MS2', 'MS3–MS4', 'Premed / Undergrad', 'Residents / Alumni',
                     'Regional chapter leaders', 'National Board']),
  organization     text check (organization is null or length(organization) <= 160),
  benefit          text check (benefit is null or length(benefit) <= 300),
  description      text check (description is null or length(description) <= 3000),
  eligibility      text check (eligibility is null or length(eligibility) <= 1500),
  link_url         text constraint opportunities_link_url_check check (link_url is null or (length(link_url) <= 800 and link_url ~* '^https://[^\s<>"]{3,}$')),
  deadline         date,
  deadline_type    text not null default 'Fixed' check (deadline_type in ('Fixed', 'Estimated (prior cycle)', 'Rolling', 'TBD')),
  status           text not null default 'pending' check (status in ('pending', 'published', 'declined', 'archived')),
  source           text check (source is null or source in ('External', 'KAMSA partner', 'KAMSA internal', 'Submitted on website')),
  -- Board-only fields
  point_person     text check (point_person is null or length(point_person) <= 80),
  notes            text check (notes is null or length(notes) <= 3000),
  decline_reason   text check (decline_reason is null or length(decline_reason) <= 1000),
  submitter_name   text check (submitter_name is null or length(submitter_name) <= 120),
  submitter_email  text check (submitter_email is null or length(submitter_email) <= 254),
  submitter_org    text check (submitter_org is null or length(submitter_org) <= 160),
  submitted_by     text check (submitted_by is null or length(submitted_by) <= 120),   -- board member who added it (sheet import)
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  reviewed_at      timestamptz,
  reviewed_by      uuid references auth.users(id) on delete set null
);
create index if not exists opportunities_status_idx on public.opportunities(status, deadline);
create sequence if not exists public.opportunities_code_seq start 49;

alter table public.opportunities enable row level security;
drop policy if exists "opportunities: admins" on public.opportunities;
create policy "opportunities: admins" on public.opportunities for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.opportunities to authenticated;

create or replace function public.kamsa_opportunities_stamp()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and new.code is null then
    new.code := 'OPP-' || lpad(nextval('public.opportunities_code_seq')::text, 3, '0');
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('published', 'declined') then
    new.reviewed_at := now();
    new.reviewed_by := auth.uid();
  end if;
  return new;
end $$;
drop trigger if exists opportunities_stamp on public.opportunities;
create trigger opportunities_stamp before insert or update on public.opportunities
  for each row execute function public.kamsa_opportunities_stamp();
revoke all on function public.kamsa_opportunities_stamp() from public, anon, authenticated;

-- What members see: published listings, public fields only.
create or replace function public.list_opportunities()
returns table (id uuid, code text, title text, category text, audience text[], organization text, benefit text,
               description text, eligibility text, link_url text, deadline date, deadline_type text, updated_at timestamptz)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not (public.is_admin() or exists (select 1 from public.members m
            where m.user_id = auth.uid() and m.membership_status = 'active')) then
    raise exception 'The Opportunities Database is for active KAMSA members.' using errcode = '42501';
  end if;
  return query
    select o.id, o.code, o.title, o.category, o.audience, o.organization, o.benefit, o.description, o.eligibility,
           o.link_url, o.deadline, o.deadline_type, o.updated_at
      from public.opportunities o
     where o.status = 'published'
     order by o.deadline nulls last, o.title;
end $$;
revoke all on function public.list_opportunities() from public, anon;
grant execute on function public.list_opportunities() to authenticated;

-- Public submission form. Anyone can suggest an opportunity; it waits for board review.
create or replace function public.submit_opportunity(
  p_title text, p_organization text, p_category text, p_audience text[], p_description text,
  p_link_url text, p_deadline date default null, p_deadline_type text default 'Fixed', p_benefit text default null,
  p_eligibility text default null, p_name text default null, p_email text default null, p_affiliation text default null,
  p_website text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_email text := lower(public.kamsa_clean(p_email, 254));
  v_link  text := public.kamsa_clean(p_link_url, 800);
begin
  -- Hidden form field that people never see; bots fill it in.
  if coalesce(btrim(p_website), '') <> '' then
    return jsonb_build_object('ok', true);
  end if;
  if public.kamsa_clean(p_title, 160) is null or length(public.kamsa_clean(p_title, 160)) < 3 then
    raise exception 'Please enter a title.' using errcode = '22023';
  end if;
  if public.kamsa_clean(p_organization, 160) is null then
    raise exception 'Please enter the organization offering it.' using errcode = '22023';
  end if;
  if public.kamsa_clean(p_description, 3000) is null or length(public.kamsa_clean(p_description, 3000)) < 20 then
    raise exception 'Please describe the opportunity in a sentence or two.' using errcode = '22023';
  end if;
  if v_link is null or v_link !~* '^https://[^\s<>"]{3,}$' then
    raise exception 'Please add a link that starts with https://' using errcode = '22023';
  end if;
  if public.kamsa_clean(p_name, 120) is null then
    raise exception 'Please enter your name.' using errcode = '22023';
  end if;
  if v_email is null or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid email so the board can follow up.' using errcode = '22023';
  end if;
  if p_deadline is not null and p_deadline < current_date then
    raise exception 'That deadline has already passed.' using errcode = '22023';
  end if;
  -- Rate limits: 5 a day per email, 40 an hour overall.
  if (select count(*) from public.opportunities where submitter_email = v_email and created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.opportunities where source = 'Submitted on website' and created_at > now() - interval '1 hour') >= 40 then
    raise exception 'Too many submissions right now. Please try again later or email kamsa.usa@gmail.com.' using errcode = '54000';
  end if;

  insert into public.opportunities (title, organization, category, audience, description, link_url, deadline, deadline_type,
                                    benefit, eligibility, status, source, submitter_name, submitter_email, submitter_org)
  values (public.kamsa_clean(p_title, 160), public.kamsa_clean(p_organization, 160),
          case when p_category = any (array['Scholarship / Award', 'Research', 'Service / Volunteering', 'Partner Perk / Discount',
                 'Conference / Abstract', 'Career / Skills', 'Mentorship', 'Grant / Chapter Funding', 'Leadership']) then p_category else 'Other' end,
          array(select distinct a from unnest(coalesce(p_audience, '{}')) a
                 where a = any (array['All medical students', 'MS1–MS2', 'MS3–MS4', 'Premed / Undergrad', 'Residents / Alumni', 'Regional chapter leaders'])),
          public.kamsa_clean(p_description, 3000), v_link, p_deadline,
          case when p_deadline_type in ('Fixed', 'Rolling', 'TBD') then p_deadline_type else 'Fixed' end,
          public.kamsa_clean(p_benefit, 300), public.kamsa_clean(p_eligibility, 1500), 'pending', 'Submitted on website',
          public.kamsa_clean(p_name, 120), v_email, public.kamsa_clean(p_affiliation, 160));
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.submit_opportunity(text, text, text, text[], text, text, date, text, text, text, text, text, text, text) to anon, authenticated;

-- Email notices go through /api/opportunity-notify on the website (Brevo):
--   new website submission → alert to the board
--   board publishes or declines a website submission → note to the submitter
-- The shared secret is the same one the member-status webhook uses, kept in Vault as kamsa_webhook_secret.
create or replace function public.kamsa_opportunities_notify()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_secret text;
begin
  if new.submitter_email is null then return new; end if;
  if tg_op = 'UPDATE' and not (old.status = 'pending' and new.status in ('published', 'declined')) then return new; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'kamsa_webhook_secret';
  if v_secret is null then return new; end if;
  perform net.http_post(
    url := 'https://kamsaus.org/api/opportunity-notify',
    body := jsonb_build_object('type', tg_op, 'table', 'opportunities', 'record', to_jsonb(new),
                               'old_record', case when tg_op = 'UPDATE' then to_jsonb(old) end),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    timeout_milliseconds := 10000);
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists opportunities_notify on public.opportunities;
create trigger opportunities_notify after insert or update of status on public.opportunities
  for each row execute function public.kamsa_opportunities_notify();
revoke all on function public.kamsa_opportunities_notify() from public, anon, authenticated;
