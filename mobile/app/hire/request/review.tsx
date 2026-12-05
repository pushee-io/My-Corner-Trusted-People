import { MediaComposer } from '@/components/media/MediaComposer';
import { useRequestMedia } from '@/components/media/RequestMediaProvider';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { EmptyState, SuccessState } from '@/components/StateBlocks';
import { createJobRequest } from '@/lib/repository';
import { featureFlags } from '@/lib/feature-flags';
import { moderateText } from '@/lib/moderation';
import { trackEvent } from '@/lib/analytics';
import { tokens } from '@/theme/tokens';
import { loadHireProfile } from '@/lib/hire-profile';
import type { ContactPreference, RequestUrgency } from '@/types/contracts';

export default function RequestReviewScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const [provider, setProvider] = useState('');
  const [error, setError] = useState<string>();
  const { media, submission, acknowledgementAccepted, assertAcknowledgementAccepted } = useRequestMedia();
  const isSubmitting = submission.busy || media.busy;

  useEffect(() => {
    if (!params.providerId) return;
    let current = true;
    loadHireProfile(params.providerId)
      .then((row) => {
        if (current) setProvider(row?.business_name ?? '');
      })
      .catch((caught) => {
        if (current) setError(caught instanceof Error ? caught.message : 'Could not load provider.');
      });
    return () => {
      current = false;
    };
  }, [params.providerId]);

  async function submit() {
    if (!acknowledgementAccepted) {
      setError('Return to Create request and select the trust acknowledgement checkbox.');
      return;
    }
    if (
      !params.providerId ||
      !params.categoryId ||
      !params.neighborhoodId ||
      !params.neighborhood ||
      !params.title ||
      !params.preferredDate ||
      !params.preferredTime
    ) {
      setError('Return to Create request to review the provider, service, area and time.');
      return;
    }
    setError(undefined);

    try {
      assertAcknowledgementAccepted();
      const request = await submission.submit(async (id) => {
        const moderation = featureFlags.ai_content_moderation
          ? await moderateText(params.description ?? '')
          : { status: 'not_run' as const };

        assertAcknowledgementAccepted();
        const request = await createJobRequest(
          {
            requesterName: '',
            providerId: params.providerId ?? '',
            categoryId: params.categoryId!,
            neighborhoodId: params.neighborhoodId!,
            neighborhood: params.neighborhood!,
            areaLabel: `${params.neighborhood}, general area only`,
            title: params.title ?? 'Service request',
            description: params.description ?? '',
            originalUserText: params.originalUserText ?? params.description ?? '',
            urgency: (params.urgency ?? 'soon') as RequestUrgency,
            preferredDate: params.preferredDate!,
            preferredTime: params.preferredTime!,
            contactPreference: (params.contactPreference ?? 'app_update') as ContactPreference,
            photoCount: media.drafts.filter((item) => item.kind === 'image').length,
          },
          id,
        );

        trackEvent('request_submitted', {
          requestId: request.id,
          categoryId: request.categoryId,
          moderationStatus: moderation.status,
        });

        return request;
      });
      if (!request) return;
      submission.clear();
      router.replace({ pathname: '/hire/request/status', params: { requestId: request.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not submit request.');
    }
  }

  return (
    <Screen title="Review request">
      <SuccessState
        title="Review before sending"
        body="The provider sees your general area, not your exact home address."
      />
      {!acknowledgementAccepted ? (
        <View>
          <Text style={styles.notice}>
            Select the trust acknowledgement checkbox on Create request before submitting.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.button}>
            <Text style={styles.buttonText}>Back to Create request</Text>
          </Pressable>
        </View>
      ) : null}
      {error ? <EmptyState title="Request notice" body={error} /> : null}

      <View style={styles.panel}>
        <Text style={styles.label}>Provider</Text>
        <Text style={styles.value}>{provider || 'Selected provider'}</Text>
        <Text style={styles.label}>Title</Text>
        <Text style={styles.value}>{params.title ?? 'Service request'}</Text>
        <Text style={styles.label}>Description</Text>
        <Text style={styles.value}>{params.description ?? ''}</Text>
        <Text style={styles.label}>Timing</Text>
        <Text style={styles.value}>
          {params.preferredDate} · {params.preferredTime} · {params.urgency}
        </Text>
        <Text style={styles.label}>Area</Text>
        <Text style={styles.value}>{params.areaLabel}</Text>
        <Text style={styles.notice}>
          My Corner does not guarantee provider performance. Use the trust evidence and report anything unsafe.
        </Text>
      </View>

      <MediaComposer
        controller={media}
        title="Photos or video of the work"
        disabled={submission.busy || submission.locked}
      />
      <Text style={styles.notice}>Attachments are private to you and the assigned provider.</Text>
      {submission.locked ? (
        <Text style={styles.notice}>Retry completes this same request and its attachments.</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={isSubmitting || !acknowledgementAccepted}
        accessibilityState={{ disabled: isSubmitting || !acknowledgementAccepted }}
        onPress={submit}
        style={[styles.button, isSubmitting || !acknowledgementAccepted ? { opacity: 0.55 } : null]}
      >
        <Text style={styles.buttonText}>{isSubmitting ? 'Submitting...' : 'Submit request'}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 1,
    borderRadius: tokens.radius.md,
    padding: tokens.spacing.lg,
    gap: tokens.spacing.sm,
  },
  label: { color: tokens.color.textSecondary, fontSize: tokens.type.label, fontWeight: '700' },
  value: { color: tokens.color.textPrimary, fontSize: tokens.type.body },
  notice: { color: tokens.color.textSecondary, fontSize: tokens.type.support },
  button: {
    minHeight: tokens.touch.min,
    justifyContent: 'center',
    backgroundColor: tokens.color.primary,
    padding: tokens.spacing.lg,
    borderRadius: tokens.radius.md,
  },
  buttonText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '700' },
});
