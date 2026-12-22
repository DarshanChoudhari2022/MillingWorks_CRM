begin;

create or replace function public.crm_set_member_name(member_key uuid, new_name text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.crm_role() is distinct from 'super_admin' then
    raise exception 'Only a Super Admin can update team names.';
  end if;
  if new_name is null or length(btrim(new_name)) not between 1 and 100 then
    raise exception 'Enter a name between 1 and 100 characters.';
  end if;
  update public.crm_members set name = btrim(new_name) where id = member_key;
  if not found then raise exception 'CRM team member not found.'; end if;
end;
$$;

revoke execute on function public.crm_set_member_name(uuid, text) from public, anon;
grant execute on function public.crm_set_member_name(uuid, text) to authenticated;

commit;
