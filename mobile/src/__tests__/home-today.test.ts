import { isEventToday, isNoticeToday } from '@/lib/home-today';
import type { AgencyBroadcast } from '@/types/day3';
const noon = Date.parse('2026-12-04T12:00:00Z');
const notice: AgencyBroadcast = {
  id: 'test',
  agencyName: 'Sample notice source',
  title: 'Sample',
  body: 'Sample',
  scope: 'neighborhood',
  neighborhoodId: 'test',
  regionId: 'greater-accra',
  isAgencyApproved: true,
  moderationStatus: 'clean',
  publishedAt: '2026-12-04T10:00:00Z',
};
it('uses only current, authorized, dated local notices', () => {
  expect(isNoticeToday(notice, noon)).toBe(true);
  for (const change of [
    { publishedAt: '2026-12-03T23:59:59Z' },
    { publishedAt: '2026-12-04T12:01:00Z' },
    { expiresAt: new Date(noon).toISOString() },
    { moderationStatus: 'flagged' },
    { scope: 'greater_accra' },
    { isAgencyApproved: false },
  ])
    expect(isNoticeToday({ ...notice, ...change } as AgencyBroadcast, noon)).toBe(false);
});
it('handles midnight and ongoing saved events without inventing an end time', () => {
  const e = { id: 'sample', title: 'Sample gathering', startsAt: '2026-12-04T16:00:00Z' };
  expect(isEventToday(e, noon)).toBe(true);
  expect(isEventToday({ ...e, startsAt: '2026-12-05T00:00:00Z' }, noon)).toBe(false);
  expect(isEventToday({ ...e, startsAt: '2026-12-03T17:00:00Z', endsAt: '2026-12-04T16:00:00Z' }, noon)).toBe(true);
  expect(isEventToday({ ...e, endsAt: '2026-12-04T15:59:00Z' }, noon)).toBe(false);
  expect(isEventToday(e, Date.parse(e.startsAt))).toBe(false);
});
