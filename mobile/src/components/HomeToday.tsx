import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebSafeLink } from '@/components/WebSafeLink';
import { useEventClock } from '@/hooks/useEventClock';
import { formatEventDate } from '@/lib/events-format';
import { isEventToday, isNoticeToday, nextAccraMidnight, type TodayEvent } from '@/lib/home-today';
import { tokens } from '@/theme/tokens';
import type { AgencyBroadcast } from '@/types/day3';

export function HomeToday({ event, notice }: { event?: TodayEvent; notice?: AgencyBroadcast }) {
  const now = useEventClock([
    { startsAt: new Date(nextAccraMidnight(Date.now())).toISOString() },
    ...(event ? [event] : []),
    ...(notice ? [{ startsAt: notice.publishedAt, endsAt: notice.expiresAt }] : []),
  ]);
  const showEvent = event && isEventToday(event, now) ? event : undefined;
  const showNotice = notice && isNoticeToday(notice, now) ? notice : undefined;
  if (!showEvent && !showNotice) return null;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        Today in your Neighborhood
      </Text>
      {showEvent ? (
        <WebSafeLink href={{ pathname: '/events/[eventId]', params: { eventId: showEvent.id } }} asChild>
          <Pressable accessibilityRole="button" style={styles.row}>
            <Text style={styles.meta}>You’re going · {formatEventDate(showEvent.startsAt, 'Africa/Accra')}</Text>
            <Text style={styles.title}>{showEvent.title}</Text>
          </Pressable>
        </WebSafeLink>
      ) : null}
      {showNotice ? (
        <WebSafeLink href={{ pathname: '/agency-broadcasts', params: { broadcastId: showNotice.id } }} asChild>
          <Pressable accessibilityRole="button" style={styles.row}>
            <Text style={styles.meta}>
              {showNotice.agencyName} · {formatEventDate(showNotice.publishedAt, 'Africa/Accra')}
            </Text>
            <Text style={styles.title}>{showNotice.title}</Text>
          </Pressable>
        </WebSafeLink>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  heading: { fontSize: 18, fontWeight: '700', color: tokens.color.textPrimary },
  row: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 3,
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 1,
    borderRadius: 12,
  },
  meta: { color: tokens.color.textSecondary, fontSize: 14 },
  title: { color: tokens.color.primary, fontWeight: '700', fontSize: 16 },
});
