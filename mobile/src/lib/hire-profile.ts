import { assertMediaSession, mediaSessionRevision } from '@/lib/media-session';
import { supabase } from '@/lib/supabase';

export type HireProfile = {
  id: string;
  profile_id: string | null;
  business_name: string;
  headline: string;
  neighborhood_id: string;
  neighborhood: string;
  services: { id: string; label: string }[];
  checks: ('phone' | 'identity' | 'credential')[];
};

export async function loadHireProfile(id: string): Promise<HireProfile | null> {
  if (!id) return null;
  const session = mediaSessionRevision();
  const { data, error } = await supabase.rpc('neighborhood_hire_profile', { target_provider: id });
  assertMediaSession(session);
  if (error) {
    if (error.code === '42501') return null;
    throw new Error('Could not check this provider. Try again when connected.');
  }
  return data as HireProfile | null;
}

export function selectedHireService(profile?: HireProfile | null, selected?: string) {
  if (selected) return profile?.services.find((service) => service.id === selected);
  return profile?.services.length === 1 ? profile.services[0] : undefined;
}
