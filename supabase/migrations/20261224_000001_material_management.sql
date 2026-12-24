-- Allow a class teacher to remove one learning material and its dependent bookmarks.
-- The function checks class management explicitly because SECURITY DEFINER bypasses RLS.
create or replace function public.htech_lms_delete_material(p_material_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_class_id uuid;
  v_storage_path text;
begin
  select m.class_id, m.storage_path
    into v_class_id, v_storage_path
    from public.materials as m
   where m.id = p_material_id;

  if not found then
    raise exception 'منبع آموزشی پیدا نشد.';
  end if;

  if auth.uid() is null or not public.htech_lms_can_manage_class(v_class_id) then
    raise exception 'برای حذف این منبع دسترسی ندارید.';
  end if;

  delete from public.student_bookmarks
   where material_id = p_material_id;

  delete from public.materials
   where id = p_material_id;

  return v_storage_path;
end;
$$;

revoke all on function public.htech_lms_delete_material(uuid) from public;
grant execute on function public.htech_lms_delete_material(uuid) to authenticated;
