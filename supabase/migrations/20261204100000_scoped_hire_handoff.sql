begin;

-- Expose aggregates only after applying the same membership, block and coverage checks as Search.
create function private.hire_evidence(target_provider uuid, hood uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('checks', (
    select coalesce(jsonb_agg(distinct t.signal_type order by t.signal_type), '[]'::jsonb)
    from public.provider_trust_signals t where t.provider_id=target_provider and t.moderator_reviewed
      and t.value='Yes' and t.signal_type in ('phone','identity','credential')
  ), 'recentJobs', case when exists (
    select 1 from public.feature_flags where key='verified_job_reviews' and enabled
  ) then (select count(*) from public.job_requests j
    join public.job_safety_sessions s on s.job_request_id=j.id
    where j.provider_id=target_provider and j.status='Completed' and s.state='completed'
      and s.provider_completed_at is not null and s.requester_completed_at is not null
      and s.completed_at between now()-interval '30 days' and now()) end)
  where private.neighborhood_provider_eligible(target_provider,hood);
$$;
revoke all on function private.hire_evidence(uuid,uuid) from public,anon;
grant execute on function private.hire_evidence(uuid,uuid) to authenticated;

create function public.neighborhood_hire_matches(terms text, selected_neighborhood uuid,
  since_at timestamptz, until_at timestamptz, options jsonb)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg((r.item - 'availability') || jsonb_build_object('hireEvidence',
    private.hire_evidence((r.item->>'id')::uuid, selected_neighborhood)) order by r.ord), '[]'::jsonb)
  from jsonb_array_elements(public.neighborhood_search_retrieve('provider', terms, selected_neighborhood,
    since_at, until_at, options)) with ordinality as r(item,ord);
$$;
revoke all on function public.neighborhood_hire_matches(text,uuid,timestamptz,timestamptz,jsonb) from public,anon;
grant execute on function public.neighborhood_hire_matches(text,uuid,timestamptz,timestamptz,jsonb) to authenticated;

-- The listing is public-facing, but starting a neighborhood hire requires current coverage.
create function public.neighborhood_hire_profile(target_provider uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with area as (select public.neighborhood_search_context() as context)
  select jsonb_build_object(
    'id', p.id, 'profile_id', p.profile_id, 'business_name', p.business_name,
    'headline', p.headline, 'neighborhood_id', area.context->>'id', 'neighborhood', area.context->>'name',
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', s.category_id, 'label', c.name)
                           order by c.name, s.category_id), '[]'::jsonb)
                 from public.provider_services s join public.service_categories c on c.id = s.category_id
                 where s.provider_id = p.id),
    'checks', private.hire_evidence(p.id,(area.context->>'id')::uuid)->'checks'
  )
  from area cross join public.provider_profiles p
  where p.id = target_provider
    and private.neighborhood_provider_eligible(p.id, (area.context->>'id')::uuid);
$$;
revoke all on function public.neighborhood_hire_profile(uuid) from public, anon;
grant execute on function public.neighborhood_hire_profile(uuid) to authenticated;

alter policy "requester creates own requests" on public.job_requests to authenticated
with check (
  requester_id = public.current_profile_id() and status = 'Submitted'
  and private.community_account_active(requester_id)
  and private.neighborhood_provider_eligible(provider_id, neighborhood_id)
  and exists (select 1 from public.provider_services s
              where s.provider_id = job_requests.provider_id and s.category_id = job_requests.category_id)
  and exists (select 1 from public.provider_profiles p
              where p.id = job_requests.provider_id and p.profile_id is distinct from requester_id)
);

-- One transaction creates both the request and its initial timeline entry.
-- A lost acknowledgment reopens the same resident's request even if coverage later changes.
-- Request participants can read the coarse neighborhood used to recognize a retry.
grant select (neighborhood_id) on public.job_requests to authenticated;
grant insert (id) on public.job_requests to authenticated;
create function public.submit_neighborhood_hire(request_key uuid, details jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := public.current_profile_id();
  target uuid := (details->>'providerId')::uuid;
  hood uuid := (details->>'neighborhoodId')::uuid;
  service text := details->>'categoryId';
  context jsonb;
  created uuid;
begin
  if actor is null or request_key is null or not private.community_account_active(actor) then
    raise exception 'Request unavailable.' using errcode = '42501';
  end if;
  if exists (select 1 from public.job_requests j where j.id=request_key and j.requester_id=actor
             and j.provider_id=target and j.category_id=service and j.neighborhood_id=hood) then
    return request_key;
  end if;
  if hood is null then raise exception 'Verify your neighborhood.' using errcode = '42501'; end if;
  context := public.neighborhood_search_context(hood);
  insert into public.job_requests(id,requester_id,provider_id,category_id,neighborhood_id,general_area_label,
    title,description,original_user_text,urgency,preferred_date,preferred_time,contact_preference,status)
  values (request_key,actor,target,service,hood,(context->>'name') || ', general area only',
    details->>'title', details->>'description', details->>'originalUserText', details->>'urgency',
    (details->>'preferredDate')::date, details->>'preferredTime', details->>'contactPreference', 'Submitted')
  on conflict (id) do nothing returning id into created;
  if created is not null then
    insert into public.job_request_status_events(job_request_id,status,actor_id) values(created,'Submitted',actor);
  elsif not exists (select 1 from public.job_requests j where j.id=request_key and j.requester_id=actor
                    and j.provider_id=target and j.category_id=service and j.neighborhood_id=hood) then
    raise exception 'Request unavailable.' using errcode = '42501';
  end if;
  return request_key;
end $$;
revoke all on function public.submit_neighborhood_hire(uuid,jsonb) from public,anon;
grant execute on function public.submit_neighborhood_hire(uuid,jsonb) to authenticated;

create function private.timestamp_hire_status() returns trigger
language plpgsql set search_path='' as $$
begin new.updated_at := now(); return new; end $$;
revoke all on function private.timestamp_hire_status() from public,anon,authenticated;
create trigger timestamp_hire_status before update of status on public.job_requests
for each row when (new.status is distinct from old.status) execute function private.timestamp_hire_status();

-- Serialize the assigned provider's decision and its resident-visible evidence.
-- The pre-existing RLS still applies to each underlying read and write.
grant select (response_status) on public.provider_responses to authenticated;
create function public.respond_neighborhood_hire(request_key uuid, decision public.request_status, reply text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := public.current_profile_id();
  provider uuid;
  current_status public.request_status;
  recorded boolean;
  note text := nullif(btrim(reply), '');
begin
  if actor is null or not private.community_account_active(actor) then
    raise exception 'This request is unavailable.' using errcode='42501';
  end if;
  if decision is null or decision not in ('Accepted','Declined') then
    raise exception 'Choose whether to accept or decline.' using errcode='22023';
  end if;
  select j.provider_id,j.status into provider,current_status from public.job_requests j
    join public.provider_profiles p on p.id=j.provider_id and p.profile_id=actor
    where j.id=request_key for update of j;
  if not found then raise exception 'This request is unavailable.' using errcode='42501'; end if;
  select exists(select 1 from public.job_request_status_events e
    where e.job_request_id=request_key and e.actor_id=actor and e.status=decision) into recorded;
  if current_status not in ('Submitted','Viewed') and current_status<>decision then
    if recorded then return request_key; end if;
    raise exception 'This request is no longer awaiting that decision.' using errcode='22023';
  end if;
  if current_status<>decision then
    update public.job_requests set status=decision where id=request_key;
  end if;
  if not recorded then
    insert into public.job_request_status_events(job_request_id,status,actor_id,note)
    values(request_key,decision,actor,note);
  end if;
  if note is not null and not exists(select 1 from public.provider_responses r
    where r.job_request_id=request_key and r.response_status=decision) then
    insert into public.provider_responses(job_request_id,provider_id,response_status,message)
    values(request_key,provider,decision,note);
  end if;
  return request_key;
end $$;
revoke all on function public.respond_neighborhood_hire(uuid,public.request_status,text) from public,anon;
grant execute on function public.respond_neighborhood_hire(uuid,public.request_status,text) to authenticated;
commit;
