select jsonb_build_object(
 'public_tables',(select jsonb_agg(jsonb_build_object('table',c.relname,'rls',c.relrowsecurity)) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('scan_jobs','job_attempts','job_events','account_access','operational_audit','worker_heartbeats','operational_settings')),
 'job_states',(select coalesce(jsonb_object_agg(state,n),'{}') from(select state,count(*) n from public.scan_jobs group by state)t),
 'attempts',(select count(*) from public.job_attempts),
 'events',(select count(*) from public.job_events),
 'audit_records',(select count(*) from public.operational_audit),
 'duplicate_attempts',(select count(*) from(select job_id,attempt from public.job_attempts group by job_id,attempt having count(*)>1)t),
 'missing_latest_events',(select count(*) from public.scan_jobs j where not exists(select 1 from public.job_events e where e.job_id=j.id and e.revision=j.version)),
 'running_without_lease',(select count(*) from public.scan_jobs where state in ('running','cancellation_requested') and (lease_token is null or lease_expires_at is null)),
 'private_column_readable',has_column_privilege('authenticated','public.scan_jobs','input_ref','SELECT'),
 'rpc_permissions',(select jsonb_agg(jsonb_build_object('name',p.proname,'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_execute',has_function_privilege('service_role',p.oid,'EXECUTE'),'configuration',p.proconfig)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('deptrust_job_command','deptrust_admin_command','deptrust_provision_admin','deptrust_request_capacity'))
) as inspection;
