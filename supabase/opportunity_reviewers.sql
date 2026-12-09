-- Opportunity reviewers (applied 2026-12-01).
-- People on this list can review, add, edit and remove Opportunities Database listings on
-- admin.html, and get the "new opportunity to review" emails. They have no rights over
-- members, chapter leaders or schools (those still check is_admin()).
--
-- Add a reviewer:    insert into public.opportunity_reviewers (user_id) select user_id from public.members where personal_email = '...';
-- Remove a reviewer: delete from public.opportunity_reviewers where user_id = '...';

create table if not exists public.opportunity_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.opportunity_reviewers enable row level security;
create policy "opportunity_reviewers: admins" on public.opportunity_reviewers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "opportunity_reviewers: self" on public.opportunity_reviewers
  for select to authenticated using (user_id = auth.uid());
revoke all on public.opportunity_reviewers from anon;

create or replace function public.is_opportunity_reviewer()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.opportunity_reviewers r where r.user_id = auth.uid());
$$;
revoke execute on function public.is_opportunity_reviewer() from public, anon;
grant execute on function public.is_opportunity_reviewer() to authenticated;

drop policy if exists "opportunities: admins" on public.opportunities;
create policy "opportunities: reviewers" on public.opportunities
  for all to authenticated using (public.is_opportunity_reviewer()) with check (public.is_opportunity_reviewer());

-- get_my_membership() now also returns 'is_opportunity_reviewer' (see the live definition).

create or replace function public.kamsa_opportunity_notify_emails(p_secret text)
returns text[] language plpgsql security definer set search_path = public as $$
declare v_secret text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'kamsa_webhook_secret';
  if v_secret is null or p_secret is null or p_secret <> v_secret then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return (select coalesce(array_agg(distinct lower(u.email)), '{}')
            from (select user_id from public.admins union select user_id from public.opportunity_reviewers) a
            join auth.users u on u.id = a.user_id
           where u.email is not null);
end $$;
grant execute on function public.kamsa_opportunity_notify_emails(text) to anon, authenticated;
