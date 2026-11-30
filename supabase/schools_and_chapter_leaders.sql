-- Standardized schools, chapter leadership, and chapter events.
-- Safe to run while the current site is live: every new argument is optional.

-------------------------------------------------------------------------------
-- 1. Schools
-------------------------------------------------------------------------------
create table if not exists public.schools (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (length(name) between 2 and 160),
  short_name text check (short_name is null or length(short_name) <= 40),
  kind       text not null check (kind in ('MD', 'DO', 'International', 'Undergraduate', 'Other')),
  city       text,
  state      text,
  aliases    text[] not null default '{}',
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.schools enable row level security;
drop policy if exists "schools: anyone can read active" on public.schools;
create policy "schools: anyone can read active" on public.schools for select to anon, authenticated using (is_active);
drop policy if exists "schools: admins read all" on public.schools;
create policy "schools: admins read all" on public.schools for select to authenticated using (public.is_admin());
grant select on public.schools to anon, authenticated;

alter table public.members add column if not exists school_id uuid references public.schools(id) on delete set null;
create index if not exists members_school_id_idx on public.members(school_id);
alter table public.members add column if not exists national_emails boolean not null default true;
alter table public.members add column if not exists national_emails_updated_at timestamptz;

-- The member's school name always follows the chosen school, so the directory,
-- admin page and exports keep reading school_institution.
-- Which kinds of school fit a member's status: colleges for pre-meds, medical schools otherwise.
create or replace function public.kamsa_school_kinds(p_status text)
returns text[] language sql immutable set search_path to '' as $$
  select case when p_status = 'Pre-medical student' then array['Undergraduate', 'Other']
              else array['MD', 'DO', 'International', 'Other'] end
$$;

create or replace function public.kamsa_members_sync_school()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_kind text;
begin
  if new.school_id is not null then
    select s.name, s.kind into new.school_institution, v_kind from public.schools s where s.id = new.school_id;
    if not (v_kind = any (public.kamsa_school_kinds(new.current_status))) then
      raise exception 'Please choose a school that matches your current status.' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists members_sync_school on public.members;
create trigger members_sync_school before insert or update of school_id on public.members
  for each row execute function public.kamsa_members_sync_school();

-- Renaming a school updates every member who picked it.
create or replace function public.kamsa_schools_rename()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.name is distinct from old.name then
    update public.members set school_institution = new.name where school_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists schools_rename on public.schools;
create trigger schools_rename after update of name on public.schools
  for each row execute function public.kamsa_schools_rename();

-- A school id from the browser, checked; null when missing or unknown.
create or replace function public.kamsa_school_id(p text)
returns uuid language plpgsql stable security definer set search_path to '' as $$
declare v uuid;
begin
  if p is null or p !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return null; end if;
  select id into v from public.schools where id = p::uuid and is_active;
  return v;
end $$;

-- Type-ahead search over the schools that fit the member's status.
create or replace function public.search_schools(p_query text, p_status text)
returns table (id uuid, name text, short_name text, kind text, city text, state text)
language sql stable security definer set search_path to '' as $$
  with q as (select lower(btrim(regexp_replace(coalesce(p_query, ''), '[%_\\]', '', 'g'))) as t)
  select s.id, s.name, s.short_name, s.kind, s.city, s.state
    from public.schools s, q
   where s.is_active and length(q.t) >= 2
     and s.kind = any (public.kamsa_school_kinds(p_status))
     and (lower(s.name) like '%' || q.t || '%'
          or lower(coalesce(s.short_name, '')) like q.t || '%'
          or exists (select 1 from unnest(s.aliases) a where lower(a) like '%' || q.t || '%'))
   order by (lower(coalesce(s.short_name, '')) = q.t or exists (select 1 from unnest(s.aliases) a where lower(a) = q.t)) desc,
            (lower(s.name) like q.t || '%') desc, length(s.name), s.name
   limit 15
$$;
grant execute on function public.search_schools(text, text) to anon, authenticated;

-------------------------------------------------------------------------------
-- 2. Chapter leaders
-------------------------------------------------------------------------------
create or replace function public.kamsa_leader_chapters()
returns text[] language sql immutable set search_path to '' as $$
  select array['NY/NJ','New England','Pennsylvania','DMV','North Carolina','Georgia','Ohio','Michigan','Chicago','Texas','SoCal']
$$;

create table if not exists public.chapter_leaders (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.members(id) on delete cascade,
  chapter     text not null check (chapter = any (public.kamsa_leader_chapters())),
  position    text not null check (length(btrim(position)) between 2 and 60),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'removed')),
  requested_at timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid references auth.users(id) on delete set null
);
create unique index if not exists chapter_leaders_open_unique on public.chapter_leaders(member_id, chapter) where status in ('pending', 'approved');
alter table public.chapter_leaders enable row level security;
drop policy if exists "chapter_leaders: own rows" on public.chapter_leaders;
create policy "chapter_leaders: own rows" on public.chapter_leaders for select to authenticated
  using (member_id in (select id from public.members where user_id = auth.uid()) or public.is_admin());
grant select on public.chapter_leaders to authenticated;

-- Is the signed-in member an approved leader of this chapter (and still an active member)?
create or replace function public.is_chapter_leader(p_chapter text)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from public.chapter_leaders l join public.members m on m.id = l.member_id
     where m.user_id = auth.uid() and m.membership_status = 'active'
       and l.status = 'approved' and l.chapter = p_chapter)
$$;
grant execute on function public.is_chapter_leader(text) to authenticated;

-- Existing chapter roles set by the board become approved leaders.
insert into public.chapter_leaders (member_id, chapter, position, status, decided_at)
select m.id, m.regional_chapter, btrim(regexp_replace(m.regional_chapter_role, '^.*Chapter\s+', '')), 'approved', now()
  from public.members m
 where m.regional_chapter_role is not null and m.regional_chapter = any (public.kamsa_leader_chapters())
on conflict do nothing;

-------------------------------------------------------------------------------
-- 3. Chapter events (shown on the public chapter page)
-------------------------------------------------------------------------------
create or replace function public.kamsa_chapter_slug(p_chapter text)
returns text language sql immutable set search_path to '' as $$
  select case p_chapter when 'NY/NJ' then 'ny-nj' when 'SoCal' then 'southern-california'
         else lower(regexp_replace(p_chapter, '[^A-Za-z0-9]+', '-', 'g')) end
$$;

create table if not exists public.chapter_events (
  id          uuid primary key default gen_random_uuid(),
  chapter     text not null check (chapter = any (public.kamsa_leader_chapters())),
  title       text not null check (length(btrim(title)) between 3 and 120),
  event_date  date not null,
  time_label  text check (time_label is null or length(time_label) <= 60),
  location    text check (location is null or length(location) <= 160),
  description text check (description is null or length(description) <= 1500),
  link_url    text check (link_url is null or link_url ~* '^https://[^\s<>"]{3,500}$'),
  link_label  text check (link_label is null or length(link_label) <= 40),
  flyer_path  text check (flyer_path is null or flyer_path ~ '^[a-z0-9-]+/[A-Za-z0-9._-]{1,120}$'),
  status      text not null default 'published' check (status in ('published', 'removed')),
  created_by  uuid references public.members(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (flyer_path is null or split_part(flyer_path, '/', 1) = public.kamsa_chapter_slug(chapter))
);
create index if not exists chapter_events_chapter_date_idx on public.chapter_events(chapter, event_date);
alter table public.chapter_events enable row level security;
drop policy if exists "chapter_events: public read" on public.chapter_events;
create policy "chapter_events: public read" on public.chapter_events for select to anon, authenticated
  using (status = 'published' or public.is_admin() or public.is_chapter_leader(chapter));
drop policy if exists "chapter_events: leaders insert" on public.chapter_events;
create policy "chapter_events: leaders insert" on public.chapter_events for insert to authenticated
  with check (public.is_admin() or public.is_chapter_leader(chapter));
drop policy if exists "chapter_events: leaders update" on public.chapter_events;
create policy "chapter_events: leaders update" on public.chapter_events for update to authenticated
  using (public.is_admin() or public.is_chapter_leader(chapter))
  with check (public.is_admin() or public.is_chapter_leader(chapter));
drop policy if exists "chapter_events: leaders delete" on public.chapter_events;
create policy "chapter_events: leaders delete" on public.chapter_events for delete to authenticated
  using (public.is_admin() or public.is_chapter_leader(chapter));
grant select on public.chapter_events to anon, authenticated;
grant insert, update, delete on public.chapter_events to authenticated;

create or replace function public.kamsa_chapter_events_stamp()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    select id into new.created_by from public.members where user_id = auth.uid();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.title := btrim(new.title);
  return new;
end $$;
drop trigger if exists chapter_events_stamp on public.chapter_events;
create trigger chapter_events_stamp before insert or update on public.chapter_events
  for each row execute function public.kamsa_chapter_events_stamp();

-- Event flyers: public images, uploaded by the chapter's leaders into their chapter folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chapter-flyers', 'chapter-flyers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create or replace function public.kamsa_can_manage_chapter_folder(p_folder text)
returns boolean language sql stable security definer set search_path to '' as $$
  select public.is_admin() or exists (
    select 1 from unnest(public.kamsa_leader_chapters()) c
     where public.kamsa_chapter_slug(c) = p_folder and public.is_chapter_leader(c))
$$;
grant execute on function public.kamsa_can_manage_chapter_folder(text) to authenticated;

drop policy if exists "kamsa flyers: insert" on storage.objects;
create policy "kamsa flyers: insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'chapter-flyers' and public.kamsa_can_manage_chapter_folder((storage.foldername(name))[1]));
drop policy if exists "kamsa flyers: update" on storage.objects;
create policy "kamsa flyers: update" on storage.objects for update to authenticated
  using (bucket_id = 'chapter-flyers' and public.kamsa_can_manage_chapter_folder((storage.foldername(name))[1]))
  with check (bucket_id = 'chapter-flyers' and public.kamsa_can_manage_chapter_folder((storage.foldername(name))[1]));
drop policy if exists "kamsa flyers: delete" on storage.objects;
create policy "kamsa flyers: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'chapter-flyers' and public.kamsa_can_manage_chapter_folder((storage.foldername(name))[1]));

-------------------------------------------------------------------------------
-- 4. Chapter portal data
-------------------------------------------------------------------------------
-- Active members of a chapter, for that chapter's approved leaders (and admins).
create or replace function public.get_chapter_members(p_chapter text)
returns table (member_id uuid, first_name text, last_name text, email text, school text, graduation_year int,
               current_status text, specialty_interest text[], linkedin_profile text, membership_id text,
               chapter_role text, joined date)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not (public.is_admin() or public.is_chapter_leader(p_chapter)) then
    raise exception 'Only this chapter''s leaders can see its member list.' using errcode = '42501';
  end if;
  return query
    select m.id, m.first_name, m.last_name, m.personal_email, m.school_institution, m.graduation_year,
           m.current_status, m.specialty_interest, m.linkedin_profile, m.membership_id,
           (select string_agg(l.position, ', ') from public.chapter_leaders l
             where l.member_id = m.id and l.chapter = p_chapter and l.status = 'approved'),
           coalesce(m.approved_at, m.created_at)::date
      from public.members m
     where m.regional_chapter = p_chapter and m.membership_status = 'active' and m.profile_completed_at is not null
     order by m.last_name, m.first_name;
end $$;
grant execute on function public.get_chapter_members(text) to authenticated;

-- The chapter's leadership team (for the chapter portal).
create or replace function public.get_chapter_leaders(p_chapter text)
returns table (id uuid, first_name text, last_name text, email text, school text, leader_position text, status text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not (public.is_admin() or public.is_chapter_leader(p_chapter)) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return query
    select l.id, m.first_name, m.last_name, m.personal_email, m.school_institution, l.position, l.status
      from public.chapter_leaders l join public.members m on m.id = l.member_id
     where l.chapter = p_chapter and l.status = 'approved'
     order by l.position, m.last_name;
end $$;
grant execute on function public.get_chapter_leaders(text) to authenticated;

-------------------------------------------------------------------------------
-- 5. Admin tools
-------------------------------------------------------------------------------
create or replace function public.admin_list_chapter_leaders()
returns table (id uuid, member_id uuid, first_name text, last_name text, email text, school text,
               member_status text, chapter text, leader_position text, status text, requested_at timestamptz)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  return query
    select l.id, m.id, m.first_name, m.last_name, m.personal_email, m.school_institution, m.membership_status,
           l.chapter, l.position, l.status, l.requested_at
      from public.chapter_leaders l join public.members m on m.id = l.member_id
     where l.status in ('pending', 'approved')
     order by (l.status = 'pending') desc, l.chapter, l.position;
end $$;
grant execute on function public.admin_list_chapter_leaders() to authenticated;

-- Approve, decline or remove a leadership role. Keeps members.regional_chapter_role in step.
create or replace function public.admin_set_chapter_leader(p_id uuid, p_status text, p_position text default null)
returns void language plpgsql security definer set search_path to '' as $$
declare v public.chapter_leaders%rowtype; v_roles text;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  if p_status not in ('approved', 'declined', 'removed') then raise exception 'Unknown status.' using errcode = '22023'; end if;
  update public.chapter_leaders set status = p_status, decided_at = now(), decided_by = auth.uid(),
         position = coalesce(nullif(btrim(p_position), ''), position)
   where id = p_id returning * into v;
  if not found then raise exception 'Not found.' using errcode = 'P0002'; end if;
  select string_agg(l.chapter || ' Chapter ' || l.position, '; ' order by l.chapter) into v_roles
    from public.chapter_leaders l where l.member_id = v.member_id and l.status = 'approved';
  update public.members set regional_chapter_role = v_roles where id = v.member_id;
end $$;
grant execute on function public.admin_set_chapter_leader(uuid, text, text) to authenticated;

-- Add a leader directly (e.g. someone who joined before the signup question existed).
create or replace function public.admin_add_chapter_leader(p_member_id uuid, p_chapter text, p_position text)
returns void language plpgsql security definer set search_path to '' as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  insert into public.chapter_leaders (member_id, chapter, position, status, decided_at, decided_by)
  values (p_member_id, p_chapter, btrim(p_position), 'pending', now(), auth.uid()) returning id into v_id;
  perform public.admin_set_chapter_leader(v_id, 'approved', null);
end $$;
grant execute on function public.admin_add_chapter_leader(uuid, text, text) to authenticated;

-- Schools members typed in that aren't in the list yet, with how many members use each.
create or replace function public.admin_unmatched_schools()
returns table (typed text, members bigint, statuses text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  return query
    select m.school_institution, count(*), string_agg(distinct m.current_status, ', ')
      from public.members m
     where m.school_id is null and m.school_institution is not null and m.profile_completed_at is not null
     group by 1 order by 2 desc, 1;
end $$;
grant execute on function public.admin_unmatched_schools() to authenticated;

-- Point everyone who typed p_typed at a school; the typed text becomes a search alias.
create or replace function public.admin_match_school(p_typed text, p_school_id uuid)
returns bigint language plpgsql security definer set search_path to '' as $$
declare n bigint;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  update public.members m set school_id = p_school_id
   where m.school_id is null and m.school_institution = p_typed
     and (select kind from public.schools where id = p_school_id) = any (public.kamsa_school_kinds(m.current_status));
  get diagnostics n = row_count;
  update public.schools set aliases = array(select distinct unnest(aliases || array[btrim(p_typed)]))
   where id = p_school_id and lower(name) <> lower(btrim(p_typed));
  return n;
end $$;
grant execute on function public.admin_match_school(text, uuid) to authenticated;

create or replace function public.admin_add_school(p_name text, p_kind text, p_state text default null, p_aliases text[] default '{}')
returns uuid language plpgsql security definer set search_path to '' as $$
declare v uuid;
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  insert into public.schools (name, kind, state, aliases)
  values (btrim(p_name), p_kind, nullif(upper(btrim(p_state)), ''), coalesce(p_aliases, '{}'))
  returning id into v;
  return v;
end $$;
grant execute on function public.admin_add_school(text, text, text, text[]) to authenticated;

-------------------------------------------------------------------------------
-- 6. Signup: school from the list (or typed when not listed) + optional leadership role
-------------------------------------------------------------------------------
create or replace function public.kamsa_validate_signup_profile(p jsonb)
returns jsonb language plpgsql stable set search_path to '' as $$
declare
  v_first   text := public.kamsa_clean(p ->> 'first_name', 80);
  v_last    text := public.kamsa_clean(p ->> 'last_name', 80);
  v_sid     uuid := public.kamsa_school_id(p ->> 'school_id');
  v_school  text := public.kamsa_clean(p ->> 'school_institution', 160);
  v_year    int;
  v_status  text := public.kamsa_clean(p ->> 'current_status', 40);
  v_chapter text := public.kamsa_clean(p ->> 'regional_chapter', 40);
  v_li      text := public.kamsa_clean(p ->> 'linkedin_profile', 240);
  v_semail  text := lower(public.kamsa_clean(p ->> 'school_email', 254));
  v_specs   text[];
  v_consent boolean;
  v_news    boolean;
  v_lchap   text := public.kamsa_clean(p -> 'leadership' ->> 'chapter', 40);
  v_lpos    text := public.kamsa_clean(p -> 'leadership' ->> 'position', 60);
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Please complete the membership application.' using errcode = '22023';
  end if;
  begin v_year := (p ->> 'graduation_year')::int; exception when others then v_year := null; end;
  select coalesce(array_agg(distinct public.kamsa_clean(x, 60)) filter (where public.kamsa_clean(x, 60) is not null), '{}')
    into v_specs
    from jsonb_array_elements_text(case when jsonb_typeof(p -> 'specialty_interest') = 'array' then p -> 'specialty_interest' else '[]'::jsonb end) as x;
  v_consent := case p ->> 'consent_membership_directory' when 'true' then true when 'false' then false end;
  -- Missing answer (older signup page) counts as yes; an explicit answer is required by the new page.
  v_news := coalesce(case p ->> 'national_emails' when 'true' then true when 'false' then false end, not (p ? 'national_emails'));
  if v_sid is not null then
    select name into v_school from public.schools
     where id = v_sid and kind = any (public.kamsa_school_kinds(v_status));
    if v_school is null then
      raise exception 'Please choose a school that matches your current status.' using errcode = '22023';
    end if;
  end if;

  if v_first is null or v_last is null then
    raise exception 'Please enter your first and last name.' using errcode = '22023';
  end if;
  if v_school is null then
    raise exception 'Please choose your school or institution.' using errcode = '22023';
  end if;
  if v_year is null or v_year < 1960 or v_year > extract(year from now())::int + 10 then
    raise exception 'Please enter a valid graduation year.' using errcode = '22023';
  end if;
  if v_status is null or not (v_status = any (public.kamsa_allowed_statuses())) then
    raise exception 'Please choose your current status.' using errcode = '22023';
  end if;
  if v_semail is null or v_semail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid school email.' using errcode = '22023';
  end if;
  if v_consent is null then
    raise exception 'Please choose whether to be listed in the directory.' using errcode = '22023';
  end if;
  if v_news is null then
    raise exception 'Please choose whether to receive emails from KAMSA National.' using errcode = '22023';
  end if;
  if p ->> 'chapter_choice' is null then
    raise exception 'Please choose a regional chapter.' using errcode = '22023';
  end if;
  if v_lchap is not null or v_lpos is not null then
    if v_lchap is null or not (v_lchap = any (public.kamsa_leader_chapters())) then
      raise exception 'Please choose the chapter you lead.' using errcode = '22023';
    end if;
    if v_lpos is null or length(v_lpos) < 2 then
      raise exception 'Please enter your chapter leadership position.' using errcode = '22023';
    end if;
  end if;
  perform public.kamsa_check_optional_fields(v_chapter, v_specs, v_li, null);

  return jsonb_build_object(
    'first_name', v_first, 'last_name', v_last, 'school_id', v_sid, 'school_institution', v_school,
    'graduation_year', v_year, 'current_status', v_status, 'regional_chapter', v_chapter,
    'specialty_interest', to_jsonb(v_specs), 'linkedin_profile', v_li, 'school_email', v_semail,
    'consent_membership_directory', v_consent, 'national_emails', v_news,
    'leadership', case when v_lchap is not null then jsonb_build_object('chapter', v_lchap, 'position', v_lpos) end);
end $$;

create or replace function public.handle_email_confirmed()
returns trigger language plpgsql security definer set search_path to '' as $$
declare
  prof jsonb;
  v_member uuid;
begin
  if not (coalesce(new.raw_user_meta_data, '{}'::jsonb) ? 'profile') then
    return new;
  end if;
  begin
    prof := public.kamsa_validate_signup_profile(new.raw_user_meta_data -> 'profile');
  exception when others then
    return new;
  end;

  update public.members set
    first_name                   = prof ->> 'first_name',
    last_name                    = prof ->> 'last_name',
    current_status               = prof ->> 'current_status',
    school_id                    = (prof ->> 'school_id')::uuid,
    school_institution           = prof ->> 'school_institution',
    graduation_year              = (prof ->> 'graduation_year')::int,
    regional_chapter             = prof ->> 'regional_chapter',
    specialty_interest           = array(select jsonb_array_elements_text(prof -> 'specialty_interest')),
    linkedin_profile             = prof ->> 'linkedin_profile',
    school_email                 = prof ->> 'school_email',
    consent_membership_directory = (prof ->> 'consent_membership_directory')::boolean,
    consent_updated_at           = now(),
    national_emails              = coalesce((prof ->> 'national_emails')::boolean, true),
    national_emails_updated_at   = now(),
    profile_completed_at         = coalesce(profile_completed_at, now())
  where user_id = new.id and profile_completed_at is null
  returning id into v_member;

  -- A chapter leadership role waits for the national board to approve it.
  if v_member is not null and prof -> 'leadership' is not null and jsonb_typeof(prof -> 'leadership') = 'object' then
    insert into public.chapter_leaders (member_id, chapter, position)
    values (v_member, prof -> 'leadership' ->> 'chapter', prof -> 'leadership' ->> 'position')
    on conflict do nothing;
  end if;

  update auth.users set raw_user_meta_data = raw_user_meta_data - 'profile' where id = new.id;
  return new;
end $$;

-------------------------------------------------------------------------------
-- 7. Profile completion and renewal accept a school id
-------------------------------------------------------------------------------
drop function if exists public.complete_my_profile(text, text, text, integer, text, text, text[], text, text, text, boolean);
create or replace function public.complete_my_profile(
  p_first_name text, p_last_name text, p_school_institution text, p_graduation_year integer, p_current_status text,
  p_regional_chapter text default null, p_specialty_interest text[] default '{}', p_linkedin_profile text default null,
  p_school_email text default null, p_profile_image_path text default null, p_consent_membership_directory boolean default false,
  p_school_id text default null, p_national_emails boolean default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_uid     uuid := auth.uid();
  v_row     public.members%rowtype;
  v_sid     uuid := public.kamsa_school_id(p_school_id);
  v_first   text := public.kamsa_clean(p_first_name, 80);
  v_last    text := public.kamsa_clean(p_last_name, 80);
  v_school  text := public.kamsa_clean(p_school_institution, 160);
  v_status  text := public.kamsa_clean(p_current_status, 40);
  v_chapter text := public.kamsa_clean(p_regional_chapter, 40);
  v_li      text := public.kamsa_clean(p_linkedin_profile, 240);
  v_semail  text := lower(public.kamsa_clean(p_school_email, 254));
  v_img     text := public.kamsa_clean(p_profile_image_path, 200);
  v_specs   text[];
  v_consent boolean := coalesce(p_consent_membership_directory, false);
begin
  if v_uid is null then raise exception 'Not signed in.' using errcode = '28000'; end if;
  if not public.kamsa_email_confirmed() then raise exception 'Please confirm your email address first.' using errcode = '42501'; end if;
  select * into v_row from public.members where user_id = v_uid for update;
  if not found then raise exception 'Membership record not found. Please sign out and sign in again.' using errcode = 'P0002'; end if;
  if v_row.profile_completed_at is not null and v_row.membership_status <> 'pending' then
    raise exception 'Your profile is already set up. Use My Profile in the portal to make changes.' using errcode = '42501';
  end if;
  if v_sid is not null then select name into v_school from public.schools where id = v_sid; end if;
  select coalesce(array_agg(distinct public.kamsa_clean(x, 60)) filter (where public.kamsa_clean(x, 60) is not null), '{}')
    into v_specs from unnest(coalesce(p_specialty_interest, '{}')) as x;
  if v_first is null or v_last is null then raise exception 'Please enter your first and last name.' using errcode = '22023'; end if;
  if v_school is null then raise exception 'Please choose your school or institution.' using errcode = '22023'; end if;
  if p_graduation_year is null or p_graduation_year < 1960 or p_graduation_year > extract(year from now())::int + 10 then
    raise exception 'Please enter a valid graduation year.' using errcode = '22023';
  end if;
  if v_status is null or not (v_status = any (public.kamsa_allowed_statuses())) then
    raise exception 'Please choose your current status.' using errcode = '22023';
  end if;
  if v_semail is null or v_semail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid school email.' using errcode = '22023';
  end if;
  perform public.kamsa_check_optional_fields(v_chapter, v_specs, v_li, v_img);

  update public.members set
    first_name = v_first, last_name = v_last, current_status = v_status, school_id = v_sid, school_institution = v_school,
    graduation_year = p_graduation_year, regional_chapter = v_chapter,
    specialty_interest = v_specs, linkedin_profile = v_li, school_email = v_semail, profile_image_path = v_img,
    consent_updated_at = case when consent_membership_directory is distinct from v_consent or consent_updated_at is null then now() else consent_updated_at end,
    consent_membership_directory = v_consent,
    national_emails = coalesce(p_national_emails, national_emails),
    national_emails_updated_at = case when p_national_emails is not null then now() else national_emails_updated_at end,
    profile_completed_at = coalesce(profile_completed_at, now())
  where user_id = v_uid returning * into v_row;
  return to_jsonb(v_row) - 'approved_by';
end $$;
revoke all on function public.complete_my_profile(text, text, text, integer, text, text, text[], text, text, text, boolean, text, boolean) from public, anon;
grant execute on function public.complete_my_profile(text, text, text, integer, text, text, text[], text, text, text, boolean, text, boolean) to authenticated;

drop function if exists public.renew_my_membership(text, integer, text, text, text[], text, text, text, boolean);
create or replace function public.renew_my_membership(
  p_school_institution text, p_graduation_year integer, p_current_status text,
  p_regional_chapter text default null, p_specialty_interest text[] default '{}', p_linkedin_profile text default null,
  p_school_email text default null, p_profile_image_path text default null, p_consent_membership_directory boolean default false,
  p_school_id text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_uid     uuid := auth.uid();
  v_row     public.members%rowtype;
  v_due     timestamptz;
  v_sid     uuid := public.kamsa_school_id(p_school_id);
  v_school  text := public.kamsa_clean(p_school_institution, 160);
  v_status  text := public.kamsa_clean(p_current_status, 40);
  v_chapter text := public.kamsa_clean(p_regional_chapter, 40);
  v_li      text := public.kamsa_clean(p_linkedin_profile, 240);
  v_semail  text := lower(public.kamsa_clean(p_school_email, 254));
  v_img     text := public.kamsa_clean(p_profile_image_path, 200);
  v_specs   text[];
  v_consent boolean := coalesce(p_consent_membership_directory, false);
begin
  if v_uid is null then raise exception 'Not signed in.' using errcode = '28000'; end if;
  select * into v_row from public.members where user_id = v_uid for update;
  if not found or v_row.profile_completed_at is null then raise exception 'Membership record not found.' using errcode = 'P0002'; end if;
  if not (v_row.membership_status = 'active' or (v_row.membership_status = 'inactive' and v_row.lapsed_at is not null)) then
    raise exception 'Your membership can''t be renewed online. Please email kamsa.usa@gmail.com.' using errcode = '42501';
  end if;
  v_due := public.kamsa_renewal_due_at(v_row.renewed_at, v_row.approved_at);
  if v_row.membership_status = 'active' and v_due - now() > interval '30 days' then
    raise exception 'Renewal opens on %.', to_char(v_due - interval '30 days', 'FMMonth FMDD, YYYY') using errcode = '22023';
  end if;
  if v_sid is not null then select name into v_school from public.schools where id = v_sid; end if;
  select coalesce(array_agg(distinct public.kamsa_clean(x, 60)) filter (where public.kamsa_clean(x, 60) is not null), '{}')
    into v_specs from unnest(coalesce(p_specialty_interest, '{}')) as x;
  if v_school is null then raise exception 'Please choose your school or institution.' using errcode = '22023'; end if;
  if p_graduation_year is null or p_graduation_year < 1960 or p_graduation_year > extract(year from now())::int + 10 then
    raise exception 'Please enter a valid graduation year.' using errcode = '22023';
  end if;
  if v_status is null or not (v_status = any (public.kamsa_allowed_statuses())) then
    raise exception 'Please choose your current status.' using errcode = '22023';
  end if;
  if v_semail is null or v_semail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid school email.' using errcode = '22023';
  end if;
  perform public.kamsa_check_optional_fields(v_chapter, v_specs, v_li, v_img);

  update public.members set
    current_status = v_status, school_id = v_sid, school_institution = v_school, graduation_year = p_graduation_year,
    regional_chapter = v_chapter, specialty_interest = v_specs, linkedin_profile = v_li, school_email = v_semail,
    profile_image_path = v_img,
    consent_updated_at = case when consent_membership_directory is distinct from v_consent then now() else consent_updated_at end,
    consent_membership_directory = v_consent,
    renewed_at = now(), renewal_notice = null, lapsed_at = null, membership_status = 'active'
  where user_id = v_uid returning * into v_row;
  return to_jsonb(v_row) - 'approved_by'
    || jsonb_build_object('renewal_due_at', public.kamsa_renewal_due_at(v_row.renewed_at, v_row.approved_at));
end $$;
revoke all on function public.renew_my_membership(text, integer, text, text, text[], text, text, text, boolean, text) from public, anon;
grant execute on function public.renew_my_membership(text, integer, text, text, text[], text, text, text, boolean, text) to authenticated;


-------------------------------------------------------------------------------
-- 8. KAMSA National email preference (the "Active KAMSA Members" Google Contacts list)
-------------------------------------------------------------------------------
create or replace function public.set_my_email_preference(p_national_emails boolean)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_row public.members%rowtype;
begin
  if auth.uid() is null then raise exception 'Not signed in.' using errcode = '28000'; end if;
  if p_national_emails is null then raise exception 'Please choose yes or no.' using errcode = '22023'; end if;
  update public.members set national_emails = p_national_emails, national_emails_updated_at = now()
   where user_id = auth.uid() returning * into v_row;
  if not found then raise exception 'Membership record not found.' using errcode = 'P0002'; end if;
  return jsonb_build_object('national_emails', v_row.national_emails);
end $$;
revoke all on function public.set_my_email_preference(boolean) from public, anon;
grant execute on function public.set_my_email_preference(boolean) to authenticated;

create or replace function public.kamsa_members_google_contacts()
returns trigger language plpgsql security definer set search_path to '' as $$
declare
  was_on boolean := old.membership_status = 'active' and old.profile_completed_at is not null and old.national_emails;
  is_on  boolean := new.membership_status = 'active' and new.profile_completed_at is not null and new.national_emails;
begin
  if is_on and not was_on then
    perform public.kamsa_google_contacts_post(jsonb_build_object('action', 'add', 'member', public.kamsa_contact_payload(new)));
  elsif was_on and not is_on then
    perform public.kamsa_google_contacts_post(jsonb_build_object('action', 'remove', 'email', old.personal_email));
  elsif is_on and new.personal_email is distinct from old.personal_email then
    perform public.kamsa_google_contacts_post(jsonb_build_object('action', 'remove', 'email', old.personal_email));
    perform public.kamsa_google_contacts_post(jsonb_build_object('action', 'add', 'member', public.kamsa_contact_payload(new)));
  end if;
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists members_google_contacts on public.members;
create trigger members_google_contacts after update of membership_status, personal_email, profile_completed_at, national_emails
  on public.members for each row execute function public.kamsa_members_google_contacts();

create or replace function public.kamsa_sync_google_contacts()
returns void language plpgsql security definer set search_path to '' as $$
begin
  perform public.kamsa_google_contacts_post(jsonb_build_object(
    'action', 'sync',
    'members', coalesce((
      select jsonb_agg(public.kamsa_contact_payload(m) order by m.created_at)
        from public.members m
       where m.membership_status = 'active' and m.profile_completed_at is not null
         and m.national_emails and m.personal_email is not null), '[]'::jsonb)));
end $$;

-- The portal also needs the member's chapter leadership roles.
create or replace function public.get_my_membership()
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_uid    uuid := auth.uid();
  v_user   auth.users%rowtype;
  v_member jsonb;
  v_lead   jsonb;
begin
  if v_uid is null then raise exception 'Not signed in.' using errcode = '28000'; end if;
  select * into v_user from auth.users where id = v_uid;
  insert into public.members (user_id, first_name, last_name, personal_email, membership_status, membership_tier)
  values (v_uid, public.kamsa_clean(v_user.raw_user_meta_data ->> 'first_name', 80), public.kamsa_clean(v_user.raw_user_meta_data ->> 'last_name', 80), v_user.email, 'pending', 'Standard')
  on conflict (user_id) do nothing;
  select to_jsonb(m) - 'approved_by'
         || jsonb_build_object('renewal_due_at', public.kamsa_renewal_due_at(m.renewed_at, m.approved_at))
    into v_member from public.members m where m.user_id = v_uid;
  select coalesce(jsonb_agg(jsonb_build_object('chapter', l.chapter, 'position', l.position, 'status', l.status) order by l.chapter), '[]'::jsonb)
    into v_lead
    from public.chapter_leaders l join public.members m on m.id = l.member_id
   where m.user_id = v_uid and l.status in ('pending', 'approved');
  return jsonb_build_object('member', v_member, 'is_admin', public.is_admin(),
    'email_confirmed', v_user.email_confirmed_at is not null, 'chapter_leader', v_lead);
end $$;

-- Internal helpers are not callable from the browser.
revoke all on function public.kamsa_members_sync_school() from public, anon, authenticated;
revoke all on function public.kamsa_schools_rename() from public, anon, authenticated;
revoke all on function public.kamsa_chapter_events_stamp() from public, anon, authenticated;
revoke all on function public.kamsa_members_google_contacts() from public, anon, authenticated;
revoke all on function public.kamsa_sync_google_contacts() from public, anon, authenticated;

-- School lists are loaded from supabase/medical-schools.txt and supabase/colleges.txt (see tools/).
