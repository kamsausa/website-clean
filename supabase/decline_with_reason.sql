-- Decline applications with a reason (and an automatic email), require a .edu school email
-- at sign-up, and send board alerts to every admin.

-------------------------------------------------------------------------------
-- 1. Decline with a reason
-------------------------------------------------------------------------------
alter table public.members add column if not exists rejection_reason text;
alter table public.members add column if not exists rejection_note text check (rejection_note is null or length(rejection_note) <= 1000);
alter table public.members add column if not exists rejected_at timestamptz;

-- Reason codes the board can choose. Wording for each lives in admin.js (labels),
-- api/member-status.js (the email) and portal.js (what the applicant sees).
create or replace function public.kamsa_decline_reasons()
returns text[] language sql immutable set search_path to '' as $$
  select array['school_email', 'unverified_enrollment', 'incomplete', 'not_eligible', 'non_us', 'duplicate', 'under_18', 'other']
$$;
-- Reasons the applicant can fix by updating their application and resubmitting.
create or replace function public.kamsa_decline_fixable(p_reason text)
returns boolean language sql immutable set search_path to '' as $$
  select p_reason = any (array['school_email', 'unverified_enrollment', 'incomplete'])
$$;

do $$ begin
  alter table public.members add constraint members_rejection_reason_check
    check (rejection_reason is null or rejection_reason = any (public.kamsa_decline_reasons()));
exception when duplicate_object then null; end $$;

create or replace function public.admin_decline_member(p_member_id uuid, p_reason text, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_row  public.members%rowtype;
  v_note text := public.kamsa_clean(p_note, 1000);
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  if p_reason is null or not (p_reason = any (public.kamsa_decline_reasons())) then
    raise exception 'Please choose a reason for declining.' using errcode = '22023';
  end if;
  if p_reason = 'other' and v_note is null then
    raise exception 'Please add a short note explaining the reason.' using errcode = '22023';
  end if;
  select * into v_row from public.members where id = p_member_id for update;
  if not found then raise exception 'Member not found.' using errcode = 'P0002'; end if;
  if v_row.membership_status <> 'pending' then
    raise exception 'Only applications waiting for review can be declined.' using errcode = '22023';
  end if;
  -- The member-status webhook sees this change and emails the applicant the reason.
  update public.members set
    membership_status = 'rejected', rejection_reason = p_reason, rejection_note = v_note, rejected_at = now()
  where id = p_member_id returning * into v_row;
  return to_jsonb(v_row) - 'approved_by';
end $$;
revoke all on function public.admin_decline_member(uuid, text, text) from public, anon;
grant execute on function public.admin_decline_member(uuid, text, text) to authenticated;

-- An applicant declined for a fixable reason reopens their application, fixes it and resubmits.
-- Clearing profile_completed_at sends them back to the application form; resubmitting
-- puts them back in the review queue (and the board gets a new alert).
create or replace function public.reopen_my_application()
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_row public.members%rowtype;
begin
  if auth.uid() is null then raise exception 'Not signed in.' using errcode = '28000'; end if;
  select * into v_row from public.members where user_id = auth.uid() for update;
  if not found then raise exception 'Membership record not found.' using errcode = 'P0002'; end if;
  if v_row.membership_status <> 'rejected' or not public.kamsa_decline_fixable(v_row.rejection_reason) then
    raise exception 'This application can''t be reopened online. Please email kamsa.usa@gmail.com.' using errcode = '42501';
  end if;
  update public.members set membership_status = 'pending', profile_completed_at = null
   where id = v_row.id returning * into v_row;
  return to_jsonb(v_row) - 'approved_by';
end $$;
revoke all on function public.reopen_my_application() from public, anon;
grant execute on function public.reopen_my_application() to authenticated;

-------------------------------------------------------------------------------
-- 2. School email must be a .edu address at sign-up (renewal still accepts any valid email,
--    since alumni often move to hospital addresses).
-------------------------------------------------------------------------------
do $m$
declare
  f text;
  d text;
  old_check text := $r$v_semail is null or v_semail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid school email.'$r$;
  new_check text := $r$v_semail is null or v_semail !~ '^[^@[:space:]]+@([a-z0-9-]+\.)+edu$' then
    raise exception 'Please enter your school email. It must be a .edu address.'$r$;
begin
  foreach f in array array[
    'public.kamsa_validate_signup_profile(jsonb)',
    'public.complete_my_profile(text, text, text, integer, text, text, text[], text, text, text, boolean, text, boolean)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position(old_check in d) = 0 then raise exception 'school email check not found in %', f; end if;
    execute replace(d, old_check, new_check);
  end loop;
end $m$;

-------------------------------------------------------------------------------
-- 3. Board alerts go to every admin (plus BOARD_NOTIFY_EMAIL). The website's email
--    functions ask for the list with the shared webhook secret (Vault: kamsa_webhook_secret),
--    so no service key is needed.
-------------------------------------------------------------------------------
create or replace function public.kamsa_board_notify_emails(p_secret text)
returns text[] language plpgsql stable security definer set search_path to '' as $$
declare v_secret text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'kamsa_webhook_secret';
  if v_secret is null or p_secret is null or p_secret <> v_secret then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return (select coalesce(array_agg(distinct lower(u.email)), '{}')
            from public.admins a join auth.users u on u.id = a.user_id
           where u.email is not null);
end $$;
revoke all on function public.kamsa_board_notify_emails(text) from public;
grant execute on function public.kamsa_board_notify_emails(text) to anon, authenticated, service_role;
