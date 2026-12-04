-- DepTrust AI Phase 4. Immutable backend-generated report snapshots.
-- Apply only to project kwkyzvpiuqieoyxiinxe after inspecting its existing schema.
create schema if not exists deptrust_private;
revoke all on schema deptrust_private from public, anon, authenticated;
grant usage on schema deptrust_private to service_role;

create function deptrust_private.touch_profile() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function deptrust_private.touch_profile() from public, anon, authenticated;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  preferences jsonb not null default '{}'::jsonb check (
    jsonb_typeof(preferences) = 'object'
    and preferences - array['theme','density','reduced_motion'] = '{}'::jsonb
    and (not (preferences ? 'theme') or coalesce(preferences->>'theme' in ('dark','light','system'),false))
    and (not (preferences ? 'density') or coalesce(preferences->>'density' in ('comfortable','compact'),false))
    and (not (preferences ? 'reduced_motion') or coalesce(preferences->>'reduced_motion' in ('system','always'),false))
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
for each row execute function deptrust_private.touch_profile();
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (user_id,display_name,preferences) on public.profiles to authenticated;
grant update (display_name,preferences) on public.profiles to authenticated;
create policy profiles_read_own on public.profiles for select to authenticated
using (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy profiles_create_own on public.profiles for insert to authenticated
with check (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy profiles_edit_own on public.profiles for update to authenticated
using (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
with check (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

create function public.update_my_profile(p_display_name text, p_preferences jsonb)
returns public.profiles language sql security invoker set search_path = '' as $$
  insert into public.profiles(user_id,display_name,preferences)
  values ((select auth.uid()),p_display_name,p_preferences)
  on conflict (user_id) do update set display_name=excluded.display_name, preferences=excluded.preferences
  returning *;
$$;
revoke all on function public.update_my_profile(text,jsonb) from public, anon;
grant execute on function public.update_my_profile(text,jsonb) to authenticated;

create function deptrust_private.package_search_text(p_report jsonb) returns text
language sql immutable security invoker set search_path = '' as $$
  select coalesce(string_agg(x->'dependency'->>'name',' '),'')
  from jsonb_array_elements(p_report->'results') as x;
$$;
revoke all on function deptrust_private.package_search_text(jsonb) from public, anon, authenticated;
grant execute on function deptrust_private.package_search_text(jsonb) to service_role;

create table public.scan_reports (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  report jsonb not null check (
    jsonb_typeof(report)='object' and jsonb_typeof(report->'results')='array'
    and jsonb_typeof(report->'summary')='object' and report->>'scan_id'=id::text
    and pg_column_size(report) <= 16777216
  ),
  scanned_at timestamptz not null,
  saved_at timestamptz not null default now(),
  source_type text generated always as (report->>'source_type') stored,
  strategy text generated always as (report->>'strategy') stored,
  summary jsonb generated always as (report->'summary') stored,
  duration_ms double precision generated always as ((report->>'processing_duration_ms')::double precision) stored,
  partial_failure boolean generated always as ((report->>'partial_failure')::boolean) stored,
  vulnerable_count integer generated always as ((report#>>'{summary,vulnerable_dependencies}')::integer) stored,
  malicious_count integer generated always as ((report#>>'{summary,reported_malicious_dependencies}')::integer) stored,
  missing_count integer generated always as (coalesce((report#>>'{summary,registry,not_found_public}')::integer,0)) stored,
  search_text text generated always as (deptrust_private.package_search_text(report)) stored,
  check (source_type in ('manual','package.json','requirements.txt')),
  check (strategy in ('hybrid','registry_only','registry_osv')),
  check (duration_ms >= 0 and vulnerable_count >= 0 and malicious_count >= 0 and missing_count >= 0)
);
create index scan_reports_owner_time_idx on public.scan_reports(user_id,scanned_at desc,id desc);
create index scan_reports_owner_source_idx on public.scan_reports(user_id,source_type,scanned_at desc);
create index scan_reports_owner_vulnerable_idx on public.scan_reports(user_id,scanned_at desc) where vulnerable_count > 0;
alter table public.scan_reports enable row level security;
revoke all on public.scan_reports from public, anon, authenticated, service_role;
grant select, delete on public.scan_reports to authenticated;
grant select, insert on public.scan_reports to service_role;
create policy reports_read_own on public.scan_reports for select to authenticated
using (user_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy reports_delete_own on public.scan_reports for delete to authenticated
using (user_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
-- No authenticated INSERT/UPDATE policy or privilege exists for trusted evidence.

create function public.store_verified_scan(p_user_id uuid,p_report jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  scan_uuid uuid := (p_report->>'scan_id')::uuid;
  stored public.scan_reports;
begin
  insert into public.scan_reports(id,user_id,scanned_at,report)
  values(scan_uuid,p_user_id,(p_report->>'scanned_at')::timestamptz,p_report)
  on conflict (id) do nothing;
  select * into stored from public.scan_reports where id=scan_uuid and user_id=p_user_id;
  if not found or stored.report is distinct from p_report then
    raise exception 'Scan identity conflict' using errcode='22023';
  end if;
  return jsonb_build_object('scan_id',stored.id,'saved_at',stored.saved_at);
end;
$$;
revoke all on function public.store_verified_scan(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.store_verified_scan(uuid,jsonb) to service_role;

-- Relational detail views derive from the same immutable snapshot, avoiding
-- duplicated dependency/advisory evidence. Invoker views retain owner RLS.
create view public.scan_dependencies with (security_invoker=true) as
select s.id as scan_id,s.user_id,d.ordinality as dependency_index,d.item as dependency_result
from public.scan_reports s cross join lateral jsonb_array_elements(s.report->'results') with ordinality as d(item,ordinality);
create view public.dependency_findings with (security_invoker=true) as
select d.scan_id,d.user_id,d.dependency_index,f.item as finding
from public.scan_dependencies d cross join lateral jsonb_array_elements(d.dependency_result->'findings') as f(item);
create view public.vulnerability_findings with (security_invoker=true) as
select d.scan_id,d.user_id,d.dependency_index,a.item as advisory
from public.scan_dependencies d cross join lateral jsonb_array_elements(d.dependency_result#>'{vulnerabilities,advisories}') as a(item);
revoke all on public.scan_dependencies,public.dependency_findings,public.vulnerability_findings from public,anon,authenticated;
grant select on public.scan_dependencies,public.dependency_findings,public.vulnerability_findings to authenticated;

create function public.my_scan_statistics() returns jsonb
language sql stable security invoker set search_path = '' as $$
with own as materialized (
  select * from public.scan_reports where user_id=(select auth.uid())
), deps as materialized (
  select d.item from own s cross join lateral jsonb_array_elements(s.report->'results') as d(item)
), categories as (
  select case
    when exists(select 1 from jsonb_array_elements(item->'findings') f where f->>'finding_type'='reported_malicious') then 'Reported Malicious'
    when exists(select 1 from jsonb_array_elements(item->'findings') f where f->>'finding_type'='known_vulnerability') then 'Vulnerable'
    when item#>>'{registry,state}'='not_found_public' then 'Not Found'
    when item#>>'{registry,version_state}'='not_found' then 'Version Missing'
    when exists(select 1 from jsonb_array_elements(item->'findings') f where f->>'finding_type'='suspicious_indicator') then 'Needs Review'
    when item#>>'{registry,state}' in ('unsupported','invalid','unknown')
      or item#>>'{vulnerabilities,state}' in ('unknown','version_unresolved')
      or exists(select 1 from jsonb_array_elements(item->'findings') f where f->>'finding_type'='insufficient_evidence') then 'Needs Review'
    else 'Found • No Known Issues' end as category from deps
), category_counts as (
 select category,count(*) as amount from categories group by category
), advisory_ids as (
 select distinct a.item->>'advisory_id' as advisory_id from deps d
 cross join lateral jsonb_array_elements(d.item#>'{vulnerabilities,advisories}') a(item)
)
select jsonb_build_object(
 'totalScans',(select count(*) from own),
 'totalDependencies',(select coalesce(sum((summary->>'total_dependencies')::bigint),0) from own),
 'totalDeclarations',(select coalesce(sum((summary->>'total_declarations')::bigint),0) from own),
 'registryExists',(select coalesce(sum((summary#>>'{registry,exists}')::bigint),0) from own),
 'confirmedAbsent',(select coalesce(sum(missing_count),0) from own),
 'vulnerableDeps',(select coalesce(sum(vulnerable_count),0) from own),
 'reportedMaliciousDeps',(select coalesce(sum(malicious_count),0) from own),
 'suspiciousFindings',(select coalesce(sum((summary->>'suspicious_findings')::bigint),0) from own),
 'uncertainFindings',(select coalesce(sum((summary->>'uncertain_findings')::bigint),0) from own),
 'unsupportedDeps',(select coalesce(sum((summary->>'unsupported_dependencies')::bigint),0) from own),
 'partialFailures',(select count(*) from own where partial_failure),
 'needsReviewPackages',(select count(*) from categories where category='Needs Review'),
 'uniqueAdvisoriesCount',(select count(*) from advisory_ids),
 'ecosystemCounts',jsonb_build_object('npm',(select count(*) from deps where item#>>'{dependency,ecosystem}'='npm'),
                                    'PyPI',(select count(*) from deps where item#>>'{dependency,ecosystem}'='PyPI')),
 'categoryDistribution',(select coalesce(jsonb_agg(jsonb_build_object('name',category,'value',amount)),'[]'::jsonb) from category_counts)
);
$$;
revoke all on function public.my_scan_statistics() from public,anon;
grant execute on function public.my_scan_statistics() to authenticated;
