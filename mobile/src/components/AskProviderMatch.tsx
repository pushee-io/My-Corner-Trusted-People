import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AskSource } from '@/lib/neighborhood-assistant';
import { tokens } from '@/theme/tokens';

export function AskProviderMatch({
  source,
  neighborhood,
  service,
  onOpen,
}: {
  source: AskSource;
  neighborhood: string;
  service?: string;
  onOpen: () => void;
}) {
  const reputation = source.reputation;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{source.title}</Text>
      <Text style={styles.body}>
        {service ? service + ' · ' : ''}Serves {neighborhood}
      </Text>
      <Text style={styles.meta}>My Corner checked the listed service area.</Text>
      {source.hireEvidence?.checks.includes('phone') ? <Text style={styles.meta}>Phone verified</Text> : null}
      {source.hireEvidence?.checks.includes('identity') ? <Text style={styles.meta}>Identity checked</Text> : null}
      {source.hireEvidence?.checks.includes('credential') ? (
        <Text style={styles.meta}>Trade credential checked</Text>
      ) : null}
      {source.hireEvidence?.recentJobs !== undefined ? (
        <Text style={styles.body}>Confirmed jobs in the last 30 days: {source.hireEvidence.recentJobs}</Text>
      ) : null}
      {reputation ? (
        <Text style={styles.body}>
          {source.hireEvidence?.recentJobs === undefined && reputation.completedJobs !== undefined
            ? `${reputation.completedJobs} confirmed completed jobs · `
            : ''}
          {reputation.verifiedCount
            ? `${reputation.average.toFixed(1)} / 5 · ${reputation.verifiedCount} verified ${reputation.verifiedCount === 1 ? 'review' : 'reviews'}`
            : 'No verified reviews yet.'}
        </Text>
      ) : null}
      <Text style={styles.body}>
        Availability unknown. No confirmation time on record. Request your preferred time.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View provider, ${source.title}`}
        onPress={onOpen}
        style={styles.action}
      >
        <Text style={styles.link}>View provider</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 7,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  title: { color: tokens.color.textPrimary, fontSize: 19, fontWeight: '700' },
  body: { color: tokens.color.textPrimary, fontSize: 16 },
  meta: { color: tokens.color.textSecondary, fontSize: 14 },
  action: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: tokens.color.primary,
  },
  link: { color: tokens.color.onPrimary, fontSize: 16, fontWeight: '700' },
});
