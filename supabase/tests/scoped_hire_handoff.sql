-- Isolated fictional accounts and services, always rolled back.
begin;
create function pg_temp.check_hire(ok boolean, label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',label; end if; end $$;
create function pg_temp.deny_hire(command text) returns void language plpgsql as $$
begin
  begin execute command; exception when insufficient_privilege then return; end;
  raise exception 'Expected permission denial';
end $$;
insert into public.neighborhoods(id,name,city) values
 ('ad000000-0000-4000-8000-000000000010','Sample pilot block','Fixture'),
 ('ad000000-0000-4000-8000-000000000011','Second sample block','Fixture');
insert into public.profiles(id,auth_user_id,display_name,role)
select ('ad000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
       ('ae000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'Sample participant',r::public.user_role
from (values(1,'requester'),(2,'provider'),(3,'requester')) v(n,r);
insert into public.neighborhood_memberships(profile_id,neighborhood_id,is_primary,status,verified_at) values
 ('ad000000-0000-4000-8000-000000000001','ad000000-0000-4000-8000-000000000010',true,'verified',now()),
 ('ad000000-0000-4000-8000-000000000003','ad000000-0000-4000-8000-000000000011',true,'verified',now());
insert into public.service_categories(id,name) values ('plumbing','Plumbing'),('electrical','Electrical') on conflict do nothing;
insert into public.provider_profiles(id,profile_id,business_name,headline,general_area,availability)
values ('ad000000-0000-4000-8000-000000000020','ad000000-0000-4000-8000-000000000002','Sample Plumbing','Pipe repair','Sample block','Today after 3 PM');
insert into public.provider_service_areas(provider_id,neighborhood_id,area_label)
values ('ad000000-0000-4000-8000-000000000020','ad000000-0000-4000-8000-000000000010','Sample block');
insert into public.provider_services(provider_id,category_id,service_label)
values ('ad000000-0000-4000-8000-000000000020','plumbing','Pipe repair');
insert into public.provider_trust_signals(provider_id,signal_type,label,value,moderator_reviewed)
select 'ad000000-0000-4000-8000-000000000020',kind,kind,'Yes',kind='phone'
from (values('phone'),('identity'),('credential')) v(kind);
create temporary table hire_sample(details jsonb, request_key uuid);
insert into hire_sample values ('{"providerId":"ad000000-0000-4000-8000-000000000020","neighborhoodId":"ad000000-0000-4000-8000-000000000010","categoryId":"plumbing","title":"Sample pipe","description":"Synthetic kitchen leak","originalUserText":"Sample leak","urgency":"soon","preferredDate":"2027-01-10","preferredTime":"Afternoon","contactPreference":"app_update"}','ad000000-0000-4000-8000-000000000030');
alter table hire_sample add column session_code text;
grant select,update on hire_sample to authenticated;
update public.feature_flags set enabled=true where key='verified_job_reviews';
select set_config('app.settings.job_safety_location_key',repeat('fixture-only-',4),true);
set local role authenticated;
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000001';
select pg_temp.check_hire(public.neighborhood_hire_profile((details->>'providerId')::uuid)->'checks'='["phone"]'::jsonb,'unreviewed signals exposed') from hire_sample;
select pg_temp.check_hire(jsonb_array_length(m)=1 and not (m->0 ? 'availability') and m->0->'hireEvidence'->'checks'='["phone"]'::jsonb,'incorrect match, stale note or evidence')
from (select public.neighborhood_hire_matches('pipe repair',(details->>'neighborhoodId')::uuid,null,null,'{"categories":["plumbing"]}') m from hire_sample) r;
select pg_temp.deny_hire($q$select public.submit_neighborhood_hire(request_key,details||'{"categoryId":"electrical"}') from hire_sample$q$);
select pg_temp.deny_hire($q$select public.submit_neighborhood_hire(request_key,details||'{"neighborhoodId":"ad000000-0000-4000-8000-000000000011"}') from hire_sample$q$);
select pg_temp.check_hire(public.submit_neighborhood_hire(request_key,details)=request_key,'first submit failed') from hire_sample;
select pg_temp.check_hire(public.submit_neighborhood_hire(request_key,details)=request_key,'retry failed') from hire_sample;
select pg_temp.check_hire((select count(*) from public.job_request_status_events where job_request_id=request_key and status='Submitted')=1,'duplicate or missing timeline entry') from hire_sample;
select pg_temp.check_hire(not has_column_privilege('authenticated','public.job_requests','exact_address_private','select'),'private address readable');
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000003';
select pg_temp.check_hire(public.neighborhood_hire_profile((details->>'providerId')::uuid) is null,'provider visible outside coverage') from hire_sample;
select pg_temp.deny_hire($q$select public.submit_neighborhood_hire(request_key,details) from hire_sample$q$);
select pg_temp.check_hire(not exists(select 1 from public.job_requests where id=request_key),'unassigned participant saw job') from hire_sample;
-- Walk the same job through its two independent roles, using fictional location consent.
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000001';
select pg_temp.deny_hire($q$select public.review_api('submit',request_key,'{"rating":4,"title":"Sample review","body":"Fictional experience for this test.","recommends":true}') from hire_sample$q$);
select pg_temp.deny_hire($q$select public.respond_neighborhood_hire(request_key,'Accepted','Sample response') from hire_sample$q$);
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000002';
select pg_temp.check_hire(public.respond_neighborhood_hire(request_key,'Accepted','Sample acceptance')=request_key,'assigned reply failed') from hire_sample;
select pg_temp.check_hire(public.respond_neighborhood_hire(request_key,'Accepted','A replay')=request_key,'reply retry failed') from hire_sample;
select pg_temp.check_hire((select count(*) from public.provider_responses where job_request_id=request_key and message='Sample acceptance')=1 and
  (select count(*) from public.provider_responses where job_request_id=request_key)=1 and
  (select count(*) from public.job_request_status_events where job_request_id=request_key and status='Accepted')=1,'reply replay changed provider evidence') from hire_sample;
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000001';
select pg_temp.check_hire((select status from public.job_requests where id=request_key)='Accepted','resident cannot see acceptance') from hire_sample;
update hire_sample set session_code=public.set_job_safety_location(request_key,0,0,'Sample location','job_safety_location_v1')->>'one_time_code';
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000002';
select public.mark_job_safety_arrived(request_key) from hire_sample;
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000001';
select public.confirm_job_safety_arrival(request_key) from hire_sample;
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000002';
select pg_temp.check_hire((public.start_job_safety_session(request_key,session_code)->>'started')::boolean,'start failed') from hire_sample;
select public.acknowledge_job_safety_completion(request_key) from hire_sample;
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000001';
select pg_temp.deny_hire($q$select public.review_api('submit',request_key,'{"rating":4,"title":"Sample review","body":"Fictional experience for this test.","recommends":true}') from hire_sample$q$);
select pg_temp.check_hire((public.acknowledge_job_safety_completion(request_key)->>'completed')::boolean,'dual completion failed') from hire_sample;
select public.review_api('submit',request_key,'{"rating":4,"title":"Sample review","body":"Fictional experience for this test.","recommends":true}') from hire_sample;
select pg_temp.check_hire((private.hire_evidence((details->>'providerId')::uuid,(details->>'neighborhoodId')::uuid)->>'recentJobs')::integer=1,'confirmed job not counted') from hire_sample;
reset role;
update public.provider_profiles set accepting_requests=false where id='ad000000-0000-4000-8000-000000000020';
set local role authenticated;
set local request.jwt.claim.sub='ae000000-0000-4000-8000-000000000001';
select pg_temp.check_hire(public.submit_neighborhood_hire(request_key,details)=request_key,'lost acknowledgment must survive provider pausing') from hire_sample;
select pg_temp.deny_hire($q$select public.submit_neighborhood_hire(gen_random_uuid(),details) from hire_sample$q$);
reset role;
rollback;
