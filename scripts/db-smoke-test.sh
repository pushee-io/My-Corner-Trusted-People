#!/usr/bin/env bash
set -euo pipefail

database_url="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"

supabase db reset

psql "$database_url" \
  --set ON_ERROR_STOP=1 \
  --command "grant usage on schema public to anon, authenticated;" \
  --command "grant select, update on public.profiles to authenticated;" \
  --command "grant select on public.neighborhoods to anon, authenticated;" \
  --command "grant select on public.service_categories to anon, authenticated;" \
  --command "grant select on public.provider_profiles to anon, authenticated;" \
  --command "grant select on public.provider_services to anon, authenticated;" \
  --command "grant select on public.provider_service_areas to anon, authenticated;" \
  --command "grant select on public.provider_trust_signals to anon, authenticated;" \
  --command "grant select, insert on public.job_request_photos to authenticated;" \
  --command "grant select, insert on public.job_request_status_events to authenticated;" \
  --command "grant select, insert on public.provider_responses to authenticated;" \
  --command "grant insert on public.reports to authenticated;" \
  --command "grant select on public.notifications to authenticated;"

legacy_tests=(
  supabase/tests/neighborhood_ai_preview_fixture.sql
  supabase/tests/neighborhood_ai_security.sql
  supabase/tests/assistant_structured_retrieval.sql
  supabase/tests/canonical_neighborhood_search.sql
  supabase/tests/provider_review_preview_fixture.sql
  supabase/tests/provider_review_visibility.sql
  supabase/tests/preview_identity_dependency.sql
  supabase/tests/community_notifications.sql
  supabase/tests/private_neighbor_messaging.sql
  supabase/tests/canonical_public_profile_name.sql
  supabase/tests/authorized_content_public_names.sql
  supabase/tests/profile_marketplace_identity.sql
  supabase/tests/feed_public_author_names.sql
  supabase/tests/verified_job_reviews.sql
  supabase/tests/self_registration.sql
  supabase/tests/request_structuring_allowance.sql
  supabase/tests/module1_rls_smoke.sql
  supabase/tests/seeded_provider_idempotency.sql
  supabase/tests/seeded_provider_test_account_contract.sql
  supabase/tests/active_provider_request_assignment.sql
  supabase/tests/scoped_hire_handoff.sql
  supabase/tests/day2b_live_read_smoke.sql
  supabase/tests/day2b_verified_neighborhood_access.sql
  supabase/tests/day3_social_groups_broadcasts.sql
  supabase/tests/day3b_social_group_engagement.sql
  supabase/tests/marketplace_core_rls.sql
  supabase/tests/20260824_marketplace_vertical_slice.sql
  supabase/tests/20260827_marketplace_moderator_queue.sql
  supabase/tests/job_safety_vault_key.sql
  supabase/tests/job_safety_sessions_security.sql
  supabase/tests/job_report_review.sql
  supabase/tests/events_feature_flag_smoke.sql
  supabase/tests/shared_media_security.sql
  supabase/tests/shared_media_cleanup.sql
  supabase/tests/shared_media_worker_security.sql
)

for test_file in "${legacy_tests[@]}"; do
  if [[ -f "$test_file" ]]; then
    psql "$database_url" --set ON_ERROR_STOP=1 --file "$test_file"
  fi
done

pgtap_tests=(
  supabase/tests/events_rls_smoke.sql
  supabase/tests/events_stabilization_rls.sql
  supabase/tests/events_stabilization_rls_smoke.sql
)

for test_file in "${pgtap_tests[@]}"; do
  supabase test db "$test_file"
done
