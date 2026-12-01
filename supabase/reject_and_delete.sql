-- Rejecting an applicant no longer keeps them in the database.
-- admin_reject_member() records the reason on the row (so the member-status webhook emails the
-- applicant why), then deletes their login. Deleting the login cascades to public.members and
-- public.chapter_leaders. The webhook payload is captured when the row is updated, so the email
-- still goes out after the record is gone. The applicant can sign up again with the same email.

-- Admins can remove a rejected applicant's profile photo (members can still only manage their own).
drop policy if exists "kamsa avatars: admin delete" on storage.objects;
create policy "kamsa avatars: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'member-avatars' and public.is_admin());

create or replace function public.admin_reject_member(p_member_id uuid, p_reason text, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_row  public.members%rowtype;
  v_note text := public.kamsa_clean(p_note, 1000);
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  if p_reason is null or not (p_reason = any (public.kamsa_decline_reasons())) then
    raise exception 'Please choose a reason for rejecting.' using errcode = '22023';
  end if;
  if p_reason = 'other' and v_note is null then
    raise exception 'Please add a short note explaining the reason.' using errcode = '22023';
  end if;
  select * into v_row from public.members where id = p_member_id for update;
  if not found then raise exception 'Member not found.' using errcode = 'P0002'; end if;
  if v_row.membership_status <> 'pending' then
    raise exception 'Only applications waiting for review can be rejected.' using errcode = '22023';
  end if;
  if exists (select 1 from public.admins a where a.user_id = v_row.user_id) then
    raise exception 'Admins can''t be rejected.' using errcode = '42501';
  end if;

  -- 1. Record the reason; the member-status webhook emails the applicant.
  update public.members set
    membership_status = 'rejected', rejection_reason = p_reason, rejection_note = v_note, rejected_at = now()
  where id = p_member_id returning * into v_row;

  -- 2. Remove the applicant entirely.
  delete from auth.users where id = v_row.user_id;

  return jsonb_build_object('id', v_row.id, 'deleted', true);
end $$;
revoke all on function public.admin_reject_member(uuid, text, text) from public, anon;
grant execute on function public.admin_reject_member(uuid, text, text) to authenticated;

-- The keep-and-reopen flow is replaced by rejecting and deleting. The old name stays as an
-- alias so an admin page that hasn't reloaded keeps working.
create or replace function public.admin_decline_member(p_member_id uuid, p_reason text, p_note text default null)
returns jsonb language sql security definer set search_path to '' as $$
  select public.admin_reject_member(p_member_id, p_reason, p_note)
$$;
revoke all on function public.admin_decline_member(uuid, text, text) from public, anon;
grant execute on function public.admin_decline_member(uuid, text, text) to authenticated;
drop function if exists public.reopen_my_application();
