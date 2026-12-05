import { VerifiedProviderBadge } from '@/components/TrustSignals';
import { MediaAvatar } from '@/components/media/MediaAvatar';
import { VerifiedReviews } from '@/components/VerifiedReviews';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useProtectedResource } from '@/hooks/useProtectedResource';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WebSafeLink } from '@/components/WebSafeLink';
import { Screen } from '@/components/Screen';
import { loadHireProfile, selectedHireService } from '@/lib/hire-profile';
import { tokens } from '@/theme/tokens';

export default function ProviderProfileScreen() {
  const params = useLocalSearchParams<{
    providerId?: string | string[];
    categoryId?: string | string[];
    requestedDate?: string;
  }>();

  const rawProviderId = params.providerId;
  const rawCategoryId = params.categoryId;

  const providerId = Array.isArray(rawProviderId) ? rawProviderId[0] : rawProviderId;

  const categoryId = Array.isArray(rawCategoryId) ? rawCategoryId[0] : rawCategoryId;

  const [choice, setChoice] = useState<{ providerId: string; service: string }>();
  const load = useCallback(() => loadHireProfile(providerId ?? ''), [providerId]);
  const resource = useProtectedResource(load);
  const provider = resource.data;
  const isLoading = resource.loading;
  const loadError = resource.error;

  if (!providerId) {
    return (
      <Screen title="Provider unavailable">
        <Text style={styles.body}>This provider page is missing a valid provider ID.</Text>
      </Screen>
    );
  }

  if (isLoading) {
    return (
      <Screen title="Provider">
        <Text style={styles.body}>Loading provider...</Text>
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen title="Unable to load provider">
        <Text style={styles.body}>{loadError}</Text>
        <Pressable accessibilityRole="button" style={styles.button} onPress={() => void resource.refresh()}>
          <Text style={styles.buttonText}>Retry</Text>
        </Pressable>
      </Screen>
    );
  }

  if (!provider) {
    return (
      <Screen title="Provider not found">
        <Text style={styles.body}>This provider is unavailable for hire in your verified neighborhood.</Text>
      </Screen>
    );
  }

  const selectedCategoryId = selectedHireService(
    provider,
    choice?.providerId === provider.id ? choice.service : categoryId,
  )?.id;
  const canStartRequest = Boolean(selectedCategoryId);

  return (
    <Screen title={provider.business_name}>
      <View style={styles.identity}>
        <MediaAvatar profileId={provider.profile_id ?? undefined} name={provider.business_name} size={64} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.headline}>{provider.headline}</Text>
          <VerifiedProviderBadge phoneVerified={provider.checks.includes('phone')} />
        </View>
      </View>

      <Text style={styles.body}>Serves {provider.neighborhood}</Text>

      {!selectedCategoryId && provider.services.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose the service you need</Text>
          {provider.services.map((service) => (
            <Pressable
              key={service.id}
              accessibilityRole="button"
              onPress={() => setChoice({ providerId: provider.id, service: service.id })}
              style={styles.serviceChoice}
            >
              <Text style={styles.body}>{service.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {canStartRequest && selectedCategoryId ? (
        <WebSafeLink
          href={{
            pathname: '/hire/request/new',
            params: {
              providerId: provider.id,
              categoryId: selectedCategoryId,
              ...(params.requestedDate ? { requestedDate: params.requestedDate } : {}),
            },
          }}
          asChild
        >
          <Pressable accessibilityRole="button" style={styles.button}>
            <Text style={styles.buttonText}>Start request</Text>
          </Pressable>
        </WebSafeLink>
      ) : !provider.services.length ? (
        <View style={styles.unavailableBox}>
          <Text style={styles.note}>This provider does not currently have an available service category.</Text>
        </View>
      ) : null}

      <VerifiedReviews key={provider.id} providerId={provider.id} />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Verification checks</Text>
        <Text style={styles.body}>
          {provider.checks.includes('identity')
            ? 'Identity checked by My Corner'
            : 'No verified identity check on record'}
        </Text>
        <Text style={styles.body}>
          {provider.checks.includes('credential')
            ? 'Trade credential checked by My Corner'
            : 'No verified trade credential on record'}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  serviceChoice: { minHeight: 48, justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headline: {
    fontSize: tokens.type.card,
    fontWeight: '700',
    color: tokens.color.textPrimary,
  },
  body: {
    fontSize: tokens.type.body,
    color: tokens.color.textPrimary,
  },
  section: {
    gap: tokens.spacing.sm,
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.card,
    borderWidth: 1,
    borderColor: tokens.color.border,
    padding: tokens.spacing.lg,
  },
  sectionTitle: {
    fontSize: tokens.type.card,
    fontWeight: '700',
    color: tokens.color.textPrimary,
  },
  badge: {
    backgroundColor: '#EEF7F4',
    borderRadius: tokens.radius.sm,
    padding: tokens.spacing.sm,
  },
  badgeText: {
    fontSize: tokens.type.support,
    color: tokens.color.textPrimary,
  },
  note: {
    fontSize: tokens.type.support,
    color: tokens.color.textSecondary,
  },
  button: {
    minHeight: tokens.touch.min,
    justifyContent: 'center',
    backgroundColor: tokens.color.primary,
    padding: tokens.spacing.lg,
    borderRadius: tokens.radius.card,
  },
  buttonText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: '700',
  },
  unavailableBox: {
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.card,
    borderWidth: 1,
    borderColor: tokens.color.border,
    padding: tokens.spacing.lg,
  },
});
