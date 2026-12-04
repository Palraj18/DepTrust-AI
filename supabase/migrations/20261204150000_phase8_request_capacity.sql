-- Bounded distributed admission for legacy synchronous scans and expensive ML.
-- Separate from durable job leases; expiry recovers admission after API crashes.
begin;
create table deptrust_private.request_slots(
 token uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 expires_at timestamptz not null
);
alter table deptrust_private.request_slots enable row level security;
grant all on deptrust_private.request_slots to service_role;
insert into public.operational_settings values ('sync_global_running',2),('sync_per_user_running',1);
create function public.deptrust_request_capacity(p_user uuid,p_token uuid,p_release boolean default false) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_release then delete from deptrust_private.request_slots where token=p_token and user_id=p_user;return true;end if;
 if not deptrust_private.account_allowed(p_user) then raise exception 'account_disabled' using errcode='42501';end if;
 perform pg_advisory_xact_lock(18741610);
 delete from deptrust_private.request_slots where expires_at<now();
 if (select count(*) from deptrust_private.request_slots)>=(select value from public.operational_settings where key='sync_global_running')
 or (select count(*) from deptrust_private.request_slots where user_id=p_user)>=(select value from public.operational_settings where key='sync_per_user_running') then return false;end if;
 insert into deptrust_private.request_slots values(p_token,p_user,now()+interval '6 minutes');
 return true;
end;$$;
revoke all on function public.deptrust_request_capacity(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.deptrust_request_capacity(uuid,uuid,boolean) to service_role;
-- Private, non-exposed service tables also use RLS as defense in depth.
alter table deptrust_private.job_results enable row level security;
alter table deptrust_private.rate_windows enable row level security;
commit;
