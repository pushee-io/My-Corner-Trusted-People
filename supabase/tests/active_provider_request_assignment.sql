begin;

create or replace function pg_temp.assert_true(ok boolean, message text)
returns void
language plpgsql
as $$
begin
  if not ok then
    raise exception '%', message;
  end if;
end;
$$;

update public.profiles
set auth_user_id = '55555555-5555-4555-8555-555555555555'::uuid
where seed_key = 'pilot-requester-akosua-mensah';

create temporary table inactive_provider_context (provider_id uuid not null);
grant select on inactive_provider_context to authenticated;

with inserted_provider as (
  insert into public.provider_profiles (
    profile_id, business_name, headline, general_area, availability, accepting_requests
  )
  select profile.id, 'Retired Provider Fixture',
    'Inactive provider used only by the database regression',
    'East Legon', 'Unavailable', false
  from public.profiles profile
  where profile.seed_key = 'pilot-provider-ama-spark-works'
  returning id
)
insert into inactive_provider_context (provider_id)
select id from inserted_provider;

insert into public.neighborhood_memberships(profile_id,neighborhood_id,is_primary,status,verified_at)
select p.id,n.id,true,'verified',now() from public.profiles p cross join public.neighborhoods n
where p.seed_key='pilot-requester-akosua-mensah' and n.name='East Legon'
on conflict (profile_id,neighborhood_id) do update set status='verified',verified_at=now(),ended_at=null,verification_expires_at=null;

set role authenticated;
set request.jwt.claim.sub = '55555555-5555-4555-8555-555555555555';

do $$
begin
  insert into public.job_requests (
    requester_id, provider_id, category_id, title, description, original_user_text,
    urgency, preferred_date, preferred_time, contact_preference, neighborhood_id,
    general_area_label, status
  )
  select requester.id, inactive_provider.provider_id, 'plumbing',
    'Inactive provider assignment must fail',
    'This write must be rejected by the active-provider assignment policy.',
    'Inactive provider assignment', 'soon', date '2026-09-02', 'Morning',
    'app_update', neighborhood.id, 'East Legon, general area only', 'Submitted'
  from public.profiles requester
  cross join inactive_provider_context inactive_provider
  join public.neighborhoods neighborhood on neighborhood.name = 'East Legon'
  where requester.seed_key = 'pilot-requester-akosua-mensah';

  raise exception using errcode = 'ZX001',
    message = 'inactive provider assignment unexpectedly succeeded';
exception
  when insufficient_privilege or check_violation then null;
end;
$$;

insert into public.job_requests (
  requester_id, provider_id, category_id, title, description, original_user_text,
  urgency, preferred_date, preferred_time, contact_preference, neighborhood_id,
  general_area_label, status
)
select requester.id, provider.id, 'plumbing',
  'Active provider assignment succeeds',
  'This write verifies that canonical active providers remain requestable.',
  'Active provider assignment', 'soon', date '2026-09-02', 'Morning',
  'app_update', neighborhood.id, 'East Legon, general area only', 'Submitted'
from public.profiles requester
join public.provider_profiles provider on provider.seed_key = 'pilot-provider-kwame-pipecare'
join public.neighborhoods neighborhood on neighborhood.name = 'East Legon'
where requester.seed_key = 'pilot-requester-akosua-mensah';

select pg_temp.assert_true(
  exists (select 1 from public.job_requests where title = 'Active provider assignment succeeds'),
  'requesters must still create requests for active providers'
);

select pg_temp.assert_true(
  not exists (select 1 from public.job_requests where title = 'Inactive provider assignment must fail'),
  'inactive providers must never receive new requests'
);

reset role;
select 'active_provider_request_assignment_passed' as result;
rollback;
