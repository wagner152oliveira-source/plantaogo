REVOKE EXECUTE ON FUNCTION public.user_unit_ids(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.users_share_any_unit(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_unit_admin(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_unit_ids(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.users_share_any_unit(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_unit_admin(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;