-- Accept school emails ending in .org as well as .edu at sign-up. Renewal is unchanged (it
-- already accepts any valid email). Safe to run more than once. Run after decline_with_reason.sql.
do $m$
declare
  f text;
  d text;
  old_check text := $r$!~ '^[^@[:space:]]+@([a-z0-9-]+\.)+edu$' then$r$;
  new_check text := $r$!~ '^[^@[:space:]]+@([a-z0-9-]+\.)+(edu|org)$' then$r$;
  old_msg text := 'It must be a .edu address.';
  new_msg text := 'It must end in .edu or .org.';
begin
  foreach f in array array[
    'public.kamsa_validate_signup_profile(jsonb)',
    'public.complete_my_profile(text, text, text, integer, text, text, text[], text, text, text, boolean, text, boolean)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position(new_check in d) > 0 then continue; end if;
    if position(old_check in d) = 0 or position(old_msg in d) = 0 then
      raise exception 'The .edu check was not found in %. Nothing was changed.', f;
    end if;
    execute replace(replace(d, old_check, new_check), old_msg, new_msg);
  end loop;
end $m$;
