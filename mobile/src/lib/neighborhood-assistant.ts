import { parseQuota, quotaMessage, type AskQuota } from '@/lib/ask-quota';
import { supabase } from '@/lib/supabase';
import { assertMediaSession, mediaSessionRevision } from '@/lib/media-session';
export type AskContext = { id: string; name: string; city: string; timezone: string };
export type AskSource = {
  id: string;
  kind: 'event' | 'provider' | 'agency' | 'post' | 'group' | 'marketplace';
  title: string;
  text: string;
  href: string;
  authority: string;
  publishedAt: string;
  startsAt?: string;
  endsAt?: string;
  expiresAt?: string;
  organizer?: string;
  availability?: string;
  hireEvidence?: { checks: ('phone' | 'identity' | 'credential')[]; recentJobs?: number };
  priceGhs?: number;
  comparison?: { metric: string; value: number; eligibleCount: number; tiedCount: number };
  reputation?: {
    completedJobs?: number;
    average: number;
    count: number;
    verifiedCount: number;
    recommendationPercent: number | null;
  } | null;
};
export type AskAnswer = {
  id: string;
  version: string;
  intent: string;
  neighborhood: string;
  generatedAt: string;
  notice: string;
  sources: AskSource[];
  clarification?: string[];
  providerLookup?: 'complete' | 'unavailable';
  matchedCategoryId?: string;
  requestedDate?: string;
  quota?: AskQuota;
  excerpts: { index: number; quote: string }[];
};
export const askUnavailable = 'Ask My Corner AI is temporarily unavailable. You can still use Search.';
export const askAllowanceReached = 'The Preview question limit has been reached. Try again later or use Search.';
export class AskAllowanceError extends Error {
  readonly quota?: AskQuota;
  constructor(quota?: AskQuota) {
    super(quota ? quotaMessage(quota) : askAllowanceReached);
    this.quota = quota;
  }
}
export function askErrorMessage(error: unknown): string {
  return error instanceof AskAllowanceError ? error.message : askUnavailable;
}
export async function loadAskContext(): Promise<AskContext | null> {
  const { data, error } = await supabase.rpc('neighborhood_ai_context');
  if (error && error.code !== '42501' && error.code !== 'PGRST301' && error.code !== 'PGRST303') throw error;
  if (error || !data?.id || !data?.name) return null;
  return data as AskContext;
}
export function safeAskHref(source: AskSource): string {
  const prefixes = {
    event: '/events/',
    provider: '/hire/provider/',
    agency: '/agency-broadcasts?broadcastId=',
    post: '/community?postId=',
    group: '/groups/',
    marketplace: '/marketplace/listing/',
  };
  const prefix = prefixes[source.kind];
  if (source.kind === 'provider' && source.href !== prefix + source.id) throw new Error('Source unavailable');
  if (!prefix || !source.href.startsWith(prefix) || !/^\/[a-zA-Z0-9/?=&-]+$/.test(source.href))
    throw new Error('Source unavailable');
  return source.href;
}
export async function askNeighborhood(
  question: string,
  history: string[],
  neighborhoodId: string,
  providerId?: string,
): Promise<AskAnswer> {
  const session = mediaSessionRevision();
  const { data, error } = await supabase.functions.invoke('ask-my-corner', {
    body: { question, history: history.slice(-2), neighborhoodId, ...(providerId ? { providerId } : {}) },
  });
  let failure: unknown = data;
  if (error?.context?.status === 429) {
    try {
      failure = await error.context.json();
    } catch {
      failure = null;
    }
  }
  assertMediaSession(session);
  if ((failure as { code?: string } | null)?.code === 'ASK_ALLOWANCE_REACHED')
    throw new AskAllowanceError(parseQuota((failure as { quota?: unknown }).quota));
  if (error || !data?.enabled || !Array.isArray(data.answer?.sources) || typeof data.answer?.notice !== 'string')
    throw new Error(askUnavailable);
  const answer = data.answer as AskAnswer;
  if (answer.sources.length > 16 || !Array.isArray(answer.excerpts)) throw new Error(askUnavailable);
  answer.sources.forEach(safeAskHref);
  return answer;
}
export async function askFeedback(id: string, value: 'helpful' | 'not_helpful' | 'inaccurate') {
  const { error } = await supabase.rpc('neighborhood_ai_meter', { action: 'feedback', run_id: id, payload: { value } });
  if (error) throw new Error('Could not save feedback. Please try again.');
}
export async function askSourceClick(id: string, source: AskSource) {
  const { error } = await supabase.rpc('neighborhood_ai_meter', {
    action: 'click',
    run_id: id,
    payload: { ref: `${source.kind}:${source.id}` },
  });
  if (error) throw new Error('Source access changed. Ask again to refresh your results.');
}
export function reviewCountLabel(count: number) {
  return `${count} verified ${count === 1 ? 'review' : 'reviews'}`;
}
export function askPromptForPath(path: string): string {
  if (path.startsWith('/hire') || path.startsWith('/provider')) return 'Who can help me repair a fence nearby?';
  if (path.startsWith('/events')) return 'What’s happening this weekend?';
  if (path.startsWith('/groups')) return 'What did I miss in my groups this week?';
  if (path.startsWith('/marketplace')) return 'Find a used dining table nearby.';
  if (path.startsWith('/agency')) return 'Any important alerts today?';
  return 'What’s happening in my neighborhood this weekend?';
}

// Carry only a selected public source ID, never its prose, review data or identity.
export function followupProvider(answer?: AskAnswer): string | undefined {
  const providers = answer?.sources.filter((s) => s.kind === 'provider') ?? [];
  if (providers.length === 1) return providers[0].id;
  const winner = providers[0];
  return winner?.comparison?.tiedCount === 1 &&
    ['verified_reviews', 'rating', 'completed_jobs'].includes(winner.comparison.metric)
    ? winner.id
    : undefined;
}
