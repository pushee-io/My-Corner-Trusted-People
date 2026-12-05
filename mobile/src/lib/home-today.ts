import type { AgencyBroadcast } from '@/types/day3';

export type TodayEvent = { id: string; title: string; startsAt: string; endsAt?: string };
const day = 86_400_000;

// The pilot's verified neighborhood timezone is Africa/Accra (UTC).
export function nextAccraMidnight(now: number) {
  return (Math.floor(now / day) + 1) * day;
}

export function isEventToday(event: TodayEvent, now: number) {
  const start = Date.parse(event.startsAt);
  const end = event.endsAt ? Date.parse(event.endsAt) : start;
  return start < nextAccraMidnight(now) && end >= start && end > now;
}

export function isNoticeToday(notice: AgencyBroadcast | undefined, now: number) {
  if (!notice || !notice.isAgencyApproved || notice.moderationStatus !== 'clean' || notice.scope !== 'neighborhood')
    return false;
  const published = Date.parse(notice.publishedAt);
  return (
    published >= nextAccraMidnight(now) - day &&
    published <= now &&
    (!notice.expiresAt || Date.parse(notice.expiresAt) > now)
  );
}
