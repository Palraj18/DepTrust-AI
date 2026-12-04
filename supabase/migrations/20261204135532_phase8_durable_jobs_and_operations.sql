begin;
create schema if not exists deptrust_private;
revoke all on schema deptrust_private from public,anon,authenticated;
grant usage on schema deptrust_private to service_role;

create table public.account_access (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null default 'user' check(role in ('user','admin')),
 disabled boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.account_access enable row level security;
revoke all on public.account_access from public,anon,authenticated;
grant select on public.account_access to authenticated;
grant all on public.account_access to service_role;
create policy access_read_own on public.account_access for select to authenticated using(user_id=(select auth.uid()));

create function public.deptrust_account_enabled() returns boolean language sql stable security invoker set search_path='' as $$
 select not exists(select 1 from public.account_access where user_id=(select auth.uid()) and disabled);
$$;
revoke all on function public.deptrust_account_enabled() from public,anon;
grant execute on function public.deptrust_account_enabled() to authenticated,service_role;
alter policy reports_read_own on public.scan_reports using(user_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true' and (select public.deptrust_account_enabled()));
alter policy reports_delete_own on public.scan_reports using(user_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true' and (select public.deptrust_account_enabled()));

create function deptrust_private.account_allowed(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now()))
 and not exists(select 1 from public.account_access a where a.user_id=p_user and a.disabled);
$$;
revoke all on function deptrust_private.account_allowed(uuid) from public,anon,authenticated;
grant execute on function deptrust_private.account_allowed(uuid) to service_role;

create table public.scan_jobs (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 idempotency_key uuid not null,input_sha256 text not null check(length(input_sha256)=64),input_ref uuid not null,
 kind text not null check(kind in ('manual','manifest','project','github','sbom','explain')),
 scan_name text check(length(scan_name)<=80),
 state text not null default 'queued' check(state in ('queued','running','retrying','completed','completed_partial','failed','cancellation_requested','cancelled','expired')),
 stage text not null default 'queued',processed integer not null default 0 check(processed>=0),total integer check(total>=0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),started_at timestamptz,completed_at timestamptz,
 expires_at timestamptz not null default now()+interval '1 hour',available_at timestamptz not null default now(),delivered_at timestamptz,
 attempts integer not null default 0 check(attempts between 0 and 3),version integer not null default 1,
 worker_id text,lease_token uuid,lease_expires_at timestamptz,error_code text,
 report_id uuid references public.scan_reports(id) on delete set null,
 source_report_id uuid references public.scan_reports(id) on delete set null,
 unique(user_id,idempotency_key)
);
create index jobs_owner_history on public.scan_jobs(user_id,created_at desc,id desc);
create index jobs_ready on public.scan_jobs(available_at,created_at) where state in ('queued','retrying');
create index jobs_leases on public.scan_jobs(lease_expires_at) where state in ('running','cancellation_requested');
alter table public.scan_jobs enable row level security;
revoke all on public.scan_jobs from public,anon,authenticated;
grant select(id,user_id,kind,scan_name,state,stage,processed,total,created_at,updated_at,started_at,completed_at,expires_at,attempts,version,error_code,report_id,source_report_id) on public.scan_jobs to authenticated;
grant all on public.scan_jobs to service_role;
create policy jobs_read_own on public.scan_jobs for select to authenticated using(user_id=(select auth.uid()) and (select public.deptrust_account_enabled()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

create table public.job_attempts (
 job_id uuid not null references public.scan_jobs(id) on delete cascade,attempt integer not null,worker_id text not null,
 started_at timestamptz not null default now(),finished_at timestamptz,error_code text,primary key(job_id,attempt)
);
create table public.job_events (
 job_id uuid not null references public.scan_jobs(id) on delete cascade,revision integer not null,at timestamptz not null default now(),
 state text not null,stage text not null,processed integer not null,total integer,primary key(job_id,revision)
);
alter table public.job_attempts enable row level security;
alter table public.job_events enable row level security;
revoke all on public.job_attempts,public.job_events from public,anon,authenticated;
grant select on public.job_attempts,public.job_events to authenticated;
grant all on public.job_attempts,public.job_events to service_role;
create policy attempts_read_own on public.job_attempts for select to authenticated using(exists(select 1 from public.scan_jobs j where j.id=job_id and j.user_id=(select auth.uid())));
create policy events_read_own on public.job_events for select to authenticated using(exists(select 1 from public.scan_jobs j where j.id=job_id and j.user_id=(select auth.uid())));

create table public.operational_audit (
 id bigint generated always as identity primary key,at timestamptz not null default now(),actor uuid,action text not null,target uuid,details jsonb not null default '{}'
);
create table public.worker_heartbeats(id text primary key,last_seen timestamptz not null default now(),state text not null default 'idle');
create table public.operational_settings(key text primary key,value integer not null check(value>0));
insert into public.operational_settings values('queue_limit',100),('per_user_pending',5),('global_running',2),('per_user_running',1),('cache_generation',1);
alter table public.operational_audit enable row level security;
alter table public.worker_heartbeats enable row level security;
alter table public.operational_settings enable row level security;
revoke all on public.operational_audit,public.worker_heartbeats,public.operational_settings from public,anon,authenticated;
grant all on public.operational_audit,public.worker_heartbeats,public.operational_settings to service_role;
grant usage,select on sequence public.operational_audit_id_seq to service_role;
create table deptrust_private.job_results(job_id uuid primary key references public.scan_jobs(id) on delete cascade,result jsonb not null);
create table deptrust_private.rate_windows(key text primary key,window_start timestamptz not null,hits integer not null);
grant all on all tables in schema deptrust_private to service_role;

create function deptrust_private.job_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if (old.id,old.user_id,old.idempotency_key,old.input_sha256,old.input_ref,old.kind) is distinct from (new.id,new.user_id,new.idempotency_key,new.input_sha256,new.input_ref,new.kind) then raise exception 'immutable_job_identity' using errcode='22023';end if;
  if old.state<>new.state and not (
   (old.state='queued' and new.state in ('running','cancelled','expired')) or
   (old.state='retrying' and new.state in ('running','cancelled','expired')) or
   (old.state='running' and new.state in ('retrying','completed','completed_partial','failed','cancellation_requested','cancelled','expired')) or
   (old.state='cancellation_requested' and new.state='cancelled')
  ) then raise exception 'invalid_job_transition' using errcode='22023';end if;
  if new.total is not null and new.processed>new.total then raise exception 'invalid_job_progress' using errcode='22023';end if;
  if (old.state,old.stage,old.processed,old.total,old.report_id) is distinct from (new.state,new.stage,new.processed,new.total,new.report_id) then new.version:=old.version+1; end if;
  if new.state in ('completed','completed_partial','failed','cancelled','expired') then new.completed_at:=coalesce(new.completed_at,now());end if;
  new.updated_at:=now();
 end if;
 return new;
end;$$;
create trigger jobs_revision before update on public.scan_jobs for each row execute function deptrust_private.job_revision();
create function deptrust_private.job_event() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' or old.version<>new.version then
  insert into public.job_events(job_id,revision,state,stage,processed,total) values(new.id,new.version,new.state,new.stage,new.processed,new.total);
 end if;return new;
end;$$;
create trigger jobs_events after insert or update on public.scan_jobs for each row execute function deptrust_private.job_event();
revoke all on function deptrust_private.job_revision(),deptrust_private.job_event() from public,anon,authenticated;

create function public.deptrust_job_command(p_op text,p_user uuid default null,p_job uuid default null,p_data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare j public.scan_jobs; item public.scan_jobs; lease uuid;worker text;result jsonb;limit_value integer;count_value integer;
begin
 if p_user is not null and not deptrust_private.account_allowed(p_user) then raise exception 'account_disabled' using errcode='42501';end if;
 if p_op='cache_generation' then return jsonb_build_object('generation',(select value from public.operational_settings where key='cache_generation'));end if;
 if p_op='statistics' then return jsonb_build_object('jobs',(select coalesce(jsonb_object_agg(state,n),'{}') from(select state,count(*) n from public.scan_jobs group by state)t),'available_workers',(select count(*) from public.worker_heartbeats where last_seen>now()-interval '45 seconds' and state<>'stopped'));end if;
 if p_op='access' then return jsonb_build_object('role',coalesce((select role from public.account_access where user_id=p_user),'user'),'enabled',true);end if;
 if p_op='rate' then
  insert into deptrust_private.rate_windows values(p_data->>'key',date_trunc('minute',now()),1)
  on conflict(key) do update set hits=case when rate_windows.window_start<date_trunc('minute',now()) then 1 else rate_windows.hits+1 end,window_start=date_trunc('minute',now()) returning hits into count_value;
  return jsonb_build_object('allowed',count_value<=least(300,greatest(1,(p_data->>'limit')::int)));
 end if;
 if p_op='submit' then
  perform pg_advisory_xact_lock(18741608);
  select * into j from public.scan_jobs where user_id=p_user and idempotency_key=(p_data->>'key')::uuid;
  if found then
   if j.input_sha256<>p_data->>'sha256' then raise exception 'idempotency_conflict' using errcode='22023';end if;return to_jsonb(j);
  end if;
  select count(*) into count_value from public.scan_jobs where state in ('queued','retrying','running','cancellation_requested');
  select value into limit_value from public.operational_settings where key='queue_limit';
  if count_value>=limit_value then raise exception 'queue_full' using errcode='P0001';end if;
  select count(*) into count_value from public.scan_jobs where user_id=p_user and state in ('queued','retrying','running','cancellation_requested');
  select value into limit_value from public.operational_settings where key='per_user_pending';
  if count_value>=limit_value then raise exception 'user_job_limit' using errcode='P0001';end if;
  if p_data->>'source_report_id' is not null and not exists(select 1 from public.scan_reports where id=(p_data->>'source_report_id')::uuid and user_id=p_user) then raise exception 'report_not_found' using errcode='P0002';end if;
  insert into public.scan_jobs(user_id,idempotency_key,input_sha256,input_ref,kind,scan_name,source_report_id)
  values(p_user,(p_data->>'key')::uuid,p_data->>'sha256',(p_data->>'input_ref')::uuid,p_data->>'kind',p_data->>'scan_name',(p_data->>'source_report_id')::uuid) returning * into j;return to_jsonb(j);
 end if;
 if p_op in ('claim','reconcile') then
  perform pg_advisory_xact_lock(18741608);
  for item in select * from public.scan_jobs where (state in ('running','cancellation_requested') and lease_expires_at<now()) or (state in ('queued','retrying') and expires_at<now()) for update skip locked loop
   update public.job_attempts set finished_at=now(),error_code='lease_expired' where job_id=item.id and attempt=item.attempts and finished_at is null;
   update public.scan_jobs set state=case when item.state='cancellation_requested' then 'cancelled' when item.expires_at<now() then 'expired' when item.attempts>=3 then 'failed' else 'retrying' end,
    stage='recovering_interrupted_job',error_code='lease_expired',lease_token=null,lease_expires_at=null,available_at=now()+interval '3 seconds' where id=item.id;
  end loop;
  if p_op='reconcile' then
   delete from deptrust_private.rate_windows where window_start<now()-interval '1 day';
   delete from public.worker_heartbeats where last_seen<now()-interval '7 days';
   delete from public.operational_audit where at<now()-interval '90 days';
   delete from public.scan_jobs where created_at<now()-interval '30 days' and state in ('completed','completed_partial','cancelled','expired','failed');
   return jsonb_build_object('ok',true);
  end if;
  worker:=left(p_data->>'worker_id',80);
  insert into public.worker_heartbeats(id) values(worker) on conflict(id) do update set last_seen=now(),state='idle';
  select count(*) into count_value from public.scan_jobs where state in ('running','cancellation_requested');
  select value into limit_value from public.operational_settings where key='global_running';if count_value>=limit_value then return 'null'::jsonb;end if;
  select * into j from public.scan_jobs q where q.state in ('queued','retrying') and q.available_at<=now() and q.expires_at>now() and (p_job is null or q.id=p_job)
   and deptrust_private.account_allowed(q.user_id) and (select count(*) from public.scan_jobs a where a.user_id=q.user_id and a.state in ('running','cancellation_requested'))<(select value from public.operational_settings where key='per_user_running')
   order by q.created_at for update skip locked limit 1;
  if not found then return 'null'::jsonb;end if;
  lease:=gen_random_uuid();update public.scan_jobs set state='running',stage='validating',attempts=attempts+1,started_at=coalesce(started_at,now()),worker_id=worker,lease_token=lease,lease_expires_at=now()+interval '45 seconds',error_code=null where id=j.id returning * into j;
  insert into public.job_attempts(job_id,attempt,worker_id) values(j.id,j.attempts,worker);
  update public.worker_heartbeats set state='busy' where id=worker;return to_jsonb(j);
 end if;
 if p_op='worker_heartbeat' then
  insert into public.worker_heartbeats(id,state) values(left(p_data->>'worker_id',80),left(coalesce(p_data->>'state','idle'),20)) on conflict(id) do update set last_seen=now(),state=excluded.state;
  return jsonb_build_object('ok',true);
 end if;
 if p_op='cleanup_inputs' then return coalesce((select jsonb_agg(jsonb_build_object('user_id',user_id,'input_ref',input_ref)) from public.scan_jobs cleanup_job where (state in ('completed','completed_partial','cancelled','expired') or (state='failed' and (expires_at<now() or error_code in ('invalid_input','input_expired','processing_failed')))) and not exists(select 1 from public.scan_jobs a where a.input_ref=cleanup_job.input_ref and a.state in ('queued','retrying','running','cancellation_requested'))),'[]');end if;
 if p_op='deliveries' then return coalesce((select jsonb_agg(id) from(select id from public.scan_jobs where state in ('queued','retrying') and available_at<=now() and expires_at>now() and (delivered_at is null or delivered_at<now()-interval '30 seconds') order by created_at limit 10)t),'[]');end if;
 if p_op='delivered' then update public.scan_jobs set delivered_at=now() where id=p_job and state in ('queued','retrying');return '{}';end if;
 if p_op='get' then select * into j from public.scan_jobs where id=p_job and user_id=p_user;if not found then raise exception 'job_not_found' using errcode='P0002';end if;return to_jsonb(j);end if;
 if p_op='list' then return coalesce((select jsonb_agg(to_jsonb(t)) from(select * from public.scan_jobs where user_id=p_user and (coalesce(p_data->>'state','')='' or state=p_data->>'state') and (coalesce(p_data->>'query','')='' or position(lower(left(p_data->>'query',80)) in lower(coalesce(scan_name,'')||id::text||kind))>0) order by created_at desc,id desc limit least(100,greatest(1,coalesce((p_data->>'limit')::int,100))) offset least(10000,greatest(0,coalesce((p_data->>'offset')::int,0))))t),'[]');end if;
 if p_op='cancel' then
  select * into j from public.scan_jobs where id=p_job and user_id=p_user for update;if not found then raise exception 'job_not_found' using errcode='P0002';end if;
  if j.state in ('queued','retrying','running') then update public.scan_jobs set state=case when j.state='running' then 'cancellation_requested' else 'cancelled' end,stage='cancellation_requested' where id=j.id returning * into j;end if;return to_jsonb(j);
 end if;
 if p_op='retry' then
  perform pg_advisory_xact_lock(18741608);select * into j from public.scan_jobs where id=p_job and user_id=p_user for update;
  if not found then raise exception 'job_not_found' using errcode='P0002';end if;
  if j.state<>'failed' or j.expires_at<=now() or j.error_code not in ('transient_failure','worker_shutdown','lease_expired','scan_timeout','resource_limited') then raise exception 'job_not_retryable' using errcode='22023';end if;
  if (select count(*) from public.scan_jobs where state in ('running','queued','retrying','cancellation_requested'))>=(select value from public.operational_settings where key='queue_limit') then raise exception 'queue_full';end if;
  if exists(select 1 from public.scan_jobs where user_id=p_user and state in ('running','queued','retrying','cancellation_requested')) then raise exception 'user_job_limit';end if;
  insert into public.scan_jobs(user_id,idempotency_key,input_sha256,input_ref,kind,scan_name,source_report_id,expires_at) values(j.user_id,gen_random_uuid(),j.input_sha256,j.input_ref,j.kind,j.scan_name,j.source_report_id,j.expires_at) returning * into j;return to_jsonb(j);
 end if;
 if p_op='result' then
  if not exists(select 1 from public.scan_jobs where id=p_job and user_id=p_user and state in ('completed','completed_partial') and (kind not in ('sbom','explain') or source_report_id is not null)) then raise exception 'job_not_found' using errcode='P0002';end if;
  return coalesce((select r.result from deptrust_private.job_results r where r.job_id=p_job),'{}');
 end if;
 if p_op in ('progress','finish','error') then
  select * into j from public.scan_jobs where id=p_job for update;
  if not found or j.lease_token is distinct from (p_data->>'lease')::uuid or j.lease_expires_at<now() or j.state not in ('running','cancellation_requested') then return jsonb_build_object('fenced',true);end if;
  if not deptrust_private.account_allowed(j.user_id) or j.state='cancellation_requested' then
   update public.scan_jobs set state='cancelled',stage='cancelled',completed_at=now(),lease_token=null,lease_expires_at=null where id=j.id returning * into j;
   update public.job_attempts set finished_at=now(),error_code='cancelled' where job_id=j.id and attempt=j.attempts;return to_jsonb(j);
  end if;
  if p_op='progress' then
   update public.scan_jobs set stage=left(coalesce(p_data->>'stage',stage),60),processed=coalesce((p_data->>'processed')::int,processed),total=(p_data->>'total')::int,lease_expires_at=now()+interval '45 seconds' where id=j.id returning * into j;
   update public.worker_heartbeats set last_seen=now(),state='busy' where id=j.worker_id;return to_jsonb(j);
  end if;
  if p_op='finish' then
   if j.source_report_id is not null and not exists(select 1 from public.scan_reports where id=j.source_report_id and user_id=j.user_id) then raise exception 'report_not_found' using errcode='P0002';end if;
   if j.kind in ('sbom','explain') and j.source_report_id is null then raise exception 'report_not_found' using errcode='P0002';end if;
   if p_data ? 'report' then
    result:=public.store_verified_scan(j.user_id,jsonb_set(p_data->'report','{scan_id}',to_jsonb(j.id::text)));
    update public.scan_jobs set report_id=j.id where id=j.id;
   end if;
   if p_data ? 'result' then insert into deptrust_private.job_results values(j.id,p_data->'result') on conflict(job_id) do nothing;end if;
   update public.scan_jobs set state=case when p_data->>'partial'='true' then 'completed_partial' else 'completed' end,stage='completed',completed_at=now(),lease_token=null,lease_expires_at=null where id=j.id returning * into j;
   update public.job_attempts set finished_at=now() where job_id=j.id and attempt=j.attempts;return to_jsonb(j);
  end if;
  update public.scan_jobs set state=case when p_data->>'retry'='true' and attempts<3 and expires_at>now() then 'retrying' else 'failed' end,
   stage='attempt_failed',error_code=case when p_data->>'code' in ('transient_failure','worker_shutdown','scan_timeout','invalid_input','input_expired','resource_limited') then p_data->>'code' else 'processing_failed' end,
   available_at=now()+make_interval(secs=>case when p_data->>'code'='resource_limited' then 60 else least(60,power(2,j.attempts)::int) end+random()*2),lease_token=null,lease_expires_at=null,delivered_at=null where id=j.id returning * into j;
  update public.job_attempts set finished_at=now(),error_code=j.error_code where job_id=j.id and attempt=j.attempts;return to_jsonb(j);
 end if;
 raise exception 'unsupported_job_operation' using errcode='22023';
end;$$;
revoke all on function public.deptrust_job_command(text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.deptrust_job_command(text,uuid,uuid,jsonb) to service_role;

create function public.deptrust_admin_command(p_actor uuid,p_op text,p_target uuid default null,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;generation integer;
begin
 if not deptrust_private.account_allowed(p_actor) or not exists(select 1 from public.account_access where user_id=p_actor and role='admin' and not disabled) then raise exception 'admin_required' using errcode='42501';end if;
 if p_op='overview' then
  return jsonb_build_object('registered_users',(select count(*) from auth.users),'signed_in_last_24h',(select count(*) from auth.users where last_sign_in_at>now()-interval '24 hours'),
   'total_reports',(select count(*) from public.scan_reports),'jobs',(select coalesce(jsonb_object_agg(state,n),'{}') from(select state,count(*) n from public.scan_jobs group by state)t),
   'available_workers',(select count(*) from public.worker_heartbeats where last_seen>now()-interval '45 seconds' and state<>'stopped'));
 elsif p_op='users' then
  return coalesce((select jsonb_agg(t) from(select u.id,u.email,u.email_confirmed_at is not null as confirmed,u.last_sign_in_at,coalesce(a.role,'user') as role,coalesce(a.disabled,false) as disabled,
  (select count(*) from public.scan_jobs j where j.user_id=u.id) as job_count from auth.users u left join public.account_access a on a.user_id=u.id
  where coalesce(u.email,'') ilike '%'||left(coalesce(p_data->>'query',''),100)||'%' order by u.created_at desc limit 50)t),'[]');
 elsif p_op='jobs' then return coalesce((select jsonb_agg(t) from(select id,user_id,kind,state,stage,created_at,updated_at,attempts,error_code from public.scan_jobs order by created_at desc limit 100)t),'[]');
 elsif p_op='audit' then return coalesce((select jsonb_agg(t) from(select * from public.operational_audit order by id desc limit 100)t),'[]');
 elsif p_op='retry_preflight' then select to_jsonb(j) into result from public.scan_jobs j where j.id=p_target;if result is null then raise exception 'job_not_found' using errcode='P0002';end if;return result;
 elsif p_op='cache_invalidate' then update public.operational_settings set value=value+1 where key='cache_generation' returning value into generation;
 elsif p_op in ('role','disable','enable') then
  if p_data->>'confirmed'<>'true' or p_data->>'confirmed' is null then raise exception 'confirmation_required' using errcode='22023';end if;
  if not exists(select 1 from auth.users where id=p_target) then raise exception 'account_not_found' using errcode='P0002';end if;
  perform pg_advisory_xact_lock(18741609);
  if not exists(select 1 from public.account_access where user_id=p_actor and role='admin' and not disabled) then raise exception 'admin_required' using errcode='42501';end if;
  if p_target=p_actor and (p_op='disable' or (p_op='role' and p_data->>'role'<>'admin')) then raise exception 'self_lockout_denied' using errcode='22023';end if;
  if p_op='role' and coalesce(p_data->>'role','') not in ('user','admin') then raise exception 'invalid_role' using errcode='22023';end if;
  insert into public.account_access(user_id) values(p_target) on conflict do nothing;
  if p_op='role' then update public.account_access set role=p_data->>'role',updated_at=now() where user_id=p_target;
  else update public.account_access set disabled=(p_op='disable'),updated_at=now() where user_id=p_target;end if;
  if p_op='disable' then update public.scan_jobs set state=case when state='running' then 'cancellation_requested' else 'cancelled' end,stage='account_disabled' where user_id=p_target and state in ('queued','retrying','running');end if;
 elsif p_op in ('cancel','retry') then
  if p_data->>'confirmed' is distinct from 'true' then raise exception 'confirmation_required' using errcode='22023';end if;
  select public.deptrust_job_command(p_op,j.user_id,j.id) into result from public.scan_jobs j where j.id=p_target;
  if result is null then raise exception 'job_not_found' using errcode='P0002';end if;
 else raise exception 'unsupported_admin_operation' using errcode='22023';end if;
 insert into public.operational_audit(actor,action,target) values(p_actor,p_op,p_target);
 return jsonb_build_object('ok',true,'cache_generation',generation);
end;$$;
revoke all on function public.deptrust_admin_command(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.deptrust_admin_command(uuid,text,uuid,jsonb) to service_role;

create function public.deptrust_provision_admin(p_target uuid,p_confirmed boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not p_confirmed then raise exception 'confirmation_required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(18741609);
 if not deptrust_private.account_allowed(p_target) then raise exception 'account_not_eligible' using errcode='42501';end if;
 insert into public.account_access(user_id,role) values(p_target,'admin') on conflict(user_id) do update set role='admin',updated_at=now();
 insert into public.operational_audit(action,target) values('trusted_operator_admin_provision',p_target);
 return jsonb_build_object('ok',true);
end;$$;
revoke all on function public.deptrust_provision_admin(uuid,boolean) from public,anon,authenticated;
grant execute on function public.deptrust_provision_admin(uuid,boolean) to service_role;
commit;
