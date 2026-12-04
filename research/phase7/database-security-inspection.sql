select jsonb_build_object(
'rls',(select jsonb_agg(jsonb_build_object('table',relname,'enabled',relrowsecurity)) from pg_class where oid in ('public.scan_reports'::regclass,'public.profiles'::regclass)),
'policies',(select jsonb_agg(jsonb_build_object('table',tablename,'policy',policyname,'roles',roles,'command',cmd,'using',qual,'check',with_check)) from pg_policies where schemaname='public' and tablename in ('scan_reports','profiles')),
'source_constraint',(select jsonb_build_object('name',conname,'validated',convalidated,'definition',pg_get_constraintdef(oid)) from pg_constraint where conrelid='public.scan_reports'::regclass and conname='scan_reports_source_type_check'),
'trusted_writer',jsonb_build_object('anon_can_write',has_function_privilege('anon','public.store_verified_scan(uuid,jsonb)','EXECUTE'),'authenticated_can_write',has_function_privilege('authenticated','public.store_verified_scan(uuid,jsonb)','EXECUTE'),'service_can_write',has_function_privilege('service_role','public.store_verified_scan(uuid,jsonb)','EXECUTE'))
) as inspection;
