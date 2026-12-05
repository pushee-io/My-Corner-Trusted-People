import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { TrustAcknowledgement } from '@/components/TrustAcknowledgement';
import { MediaComposer } from '@/components/media/MediaComposer';
import { useRequestMedia } from '@/components/media/RequestMediaProvider';
import { OfflineBanner } from '@/components/StateBlocks';
import { structureServiceRequest } from '@/lib/ai';
import { trackEvent } from '@/lib/analytics';
import { mediaSessionRevision, subscribeMediaSession } from '@/lib/media-session';
import type { RequestSuggestion } from '@/lib/ai';
import { loadHireProfile, selectedHireService } from '@/lib/hire-profile';
import { useProtectedResource } from '@/hooks/useProtectedResource';
import { validateRequestDraft } from '@/lib/request-validation';
import { tokens } from '@/theme/tokens';
import type { ContactPreference, RequestUrgency } from '@/types/contracts';

const urgencyOptions: { label: string; value: RequestUrgency }[] = [
  { label: 'Flexible', value: 'flexible' },
  { label: 'Soon', value: 'soon' },
  { label: 'Urgent', value: 'urgent' },
];

const contactOptions: { label: string; value: ContactPreference }[] = [
  { label: 'App update', value: 'app_update' },
  { label: 'Phone call', value: 'phone_call' },
  { label: 'SMS', value: 'sms' },
];

function tomorrowDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function NewRequestScreen() {
  const params = useLocalSearchParams<{ providerId?: string; categoryId?: string; requestedDate?: string }>();
  const [suggestion, setSuggestion] = useState<RequestSuggestion>();
  const [structuring, setStructuring] = useState(false);
  const aiGeneration = useRef(0);
  useEffect(
    () =>
      subscribeMediaSession(() => {
        aiGeneration.current++;
        setSuggestion(undefined);
        setStructuring(false);
      }),
    [],
  );
  const currentAiInput = useRef('');
  useEffect(
    () => () => {
      aiGeneration.current++;
    },
    [params.providerId, params.categoryId],
  );
  const load = useCallback(() => loadHireProfile(params.providerId ?? ''), [params.providerId]);
  const profile = useProtectedResource(load, 0, { preserveDuringMediaPicker: true });
  const provider = profile.data;
  const category = selectedHireService(provider, params.categoryId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  currentAiInput.current = description;
  useEffect(() => {
    setSuggestion(undefined);
  }, [description, params.providerId, params.categoryId]);
  const [preferredDate, setPreferredDate] = useState(() =>
    /^\d{4}-\d{2}-\d{2}$/.test(params.requestedDate ?? '') ? params.requestedDate! : tomorrowDate(),
  );
  const [preferredTime, setPreferredTime] = useState('Afternoon');
  const [urgency, setUrgency] = useState<RequestUrgency>('soon');
  const [contactPreference, setContactPreference] = useState<ContactPreference>('app_update');
  const { media, submission, acknowledgementAccepted, setAcknowledgementAccepted, assertAcknowledgementAccepted } =
    useRequestMedia();
  const photoCount = media.drafts.filter((item) => item.kind === 'image').length;
  const editingDisabled = submission.busy || submission.locked;
  const [error, setError] = useState('');

  const draft = useMemo(
    () => ({
      requesterName: '',
      providerId: provider?.id ?? '',
      categoryId: category?.id ?? '',
      neighborhoodId: provider?.neighborhood_id ?? '',
      neighborhood: provider?.neighborhood ?? '',
      areaLabel: provider ? `${provider.neighborhood}, general area only` : '',
      title,
      description,
      originalUserText: description,
      urgency,
      preferredDate,
      preferredTime,
      contactPreference,
      photoCount,
    }),
    [category?.id, contactPreference, description, provider, photoCount, preferredDate, preferredTime, title, urgency],
  );

  const reviewDisabled = submission.busy || media.busy || !acknowledgementAccepted || !category || !provider;

  function reviewRequest() {
    if (reviewDisabled) return;
    const validation = validateRequestDraft(draft, acknowledgementAccepted);

    if (!validation.valid) {
      setError(Object.values(validation.errors)[0] ?? 'Please complete the request.');
      return;
    }

    try {
      assertAcknowledgementAccepted();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Select the trust acknowledgement checkbox.');
      return;
    }

    trackEvent('request_review_started', {
      categoryId: draft.categoryId,
      providerId: draft.providerId,
      urgency,
    });

    router.push({
      pathname: '/hire/request/review',
      params: {
        ...draft,
        photoCount: String(draft.photoCount),
      },
    });
  }

  async function useAiStructurer() {
    if (editingDisabled || structuring) return;
    const input = description;
    const revision = mediaSessionRevision();
    const generation = ++aiGeneration.current;
    setStructuring(true);
    setError('');
    setSuggestion(undefined);
    try {
      const result = await structureServiceRequest(input);
      if (
        generation !== aiGeneration.current ||
        revision !== mediaSessionRevision() ||
        currentAiInput.current !== input
      )
        return;
      setSuggestion(result);
    } catch (caught) {
      if (generation === aiGeneration.current && revision === mediaSessionRevision())
        setError(caught instanceof Error ? caught.message : 'AI unavailable. Continue manually.');
    } finally {
      if (generation === aiGeneration.current) setStructuring(false);
    }
  }

  return (
    <Screen
      title="Create request"
      footer={
        <Pressable
          accessibilityRole="button"
          disabled={reviewDisabled}
          accessibilityState={{ disabled: reviewDisabled }}
          onPress={reviewRequest}
          style={[styles.button, reviewDisabled && { opacity: 0.55 }]}
        >
          <Text style={styles.buttonText}>Review request</Text>
        </Pressable>
      }
    >
      <OfflineBanner />
      {profile.error ? (
        <View accessibilityRole="alert">
          <Text>{profile.error}</Text>
          <Pressable accessibilityRole="button" onPress={() => void profile.refresh()} style={styles.button}>
            <Text style={styles.buttonText}>Retry provider check</Text>
          </Pressable>
        </View>
      ) : !profile.loading && !category ? (
        <Text accessibilityRole="alert">
          This service is unavailable in your verified neighborhood. Return to the provider profile to choose a service.
        </Text>
      ) : null}
      <Text style={styles.summary}>
        Requesting {category?.label ?? 'help'} from {provider?.business_name ?? 'selected provider'}.
      </Text>

      <Text style={styles.label}>Job title</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        style={styles.input}
        placeholder="Example: Kitchen sink leak"
        accessibilityLabel="Job title"
        editable={!editingDisabled}
      />

      <Text style={styles.label}>Description</Text>
      <TextInput
        value={description}
        onChangeText={setDescription}
        multiline
        style={[styles.input, styles.multiline]}
        placeholder="Describe what you need, where generally, and any access notes."
        accessibilityLabel="Job description"
        editable={!editingDisabled}
      />

      <Pressable
        accessibilityRole="button"
        disabled={editingDisabled || structuring}
        onPress={useAiStructurer}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryText}>{structuring ? 'Structuring…' : 'Structure with AI'}</Text>
      </Pressable>

      {suggestion ? (
        <View>
          <Text accessibilityRole="header" style={styles.label}>
            Review AI suggestion
          </Text>
          <Text>{suggestion.title}</Text>
          <Text>{suggestion.description}</Text>
          <Text>Suggested urgency: {suggestion.urgency}. Review and choose urgency below.</Text>
          {suggestion.safetyWarning ? <Text>{suggestion.safetyWarning}</Text> : null}
          <Text>Check every detail. Nothing is submitted automatically.</Text>
          <Pressable
            accessibilityRole="button"
            disabled={editingDisabled}
            onPress={() => {
              setTitle(suggestion.title);
              setDescription(suggestion.description);
              setSuggestion(undefined);
            }}
            style={styles.secondaryButton}
          >
            <Text>Use suggested title and description</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setSuggestion(undefined)} style={styles.secondaryButton}>
            <Text>Keep my original draft</Text>
          </Pressable>
        </View>
      ) : null}
      <Text style={styles.label}>General area</Text>
      <Text style={styles.readonly}>{draft.areaLabel}</Text>

      <Text style={styles.label}>Preferred date</Text>
      <TextInput
        value={preferredDate}
        onChangeText={setPreferredDate}
        style={styles.input}
        accessibilityLabel="Preferred date"
        editable={!editingDisabled}
      />

      <Text style={styles.label}>Preferred time</Text>
      <TextInput
        value={preferredTime}
        onChangeText={setPreferredTime}
        style={styles.input}
        accessibilityLabel="Preferred time"
        editable={!editingDisabled}
      />

      <Text style={styles.label}>Urgency</Text>
      <View style={styles.optionRow}>
        {urgencyOptions.map((option) => (
          <Pressable
            key={option.value}
            disabled={editingDisabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: urgency === option.value, disabled: editingDisabled }}
            onPress={() => setUrgency(option.value)}
            style={[styles.chip, urgency === option.value ? styles.chipSelected : null]}
          >
            <Text style={styles.chipText}>{option.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Contact preference</Text>
      <View style={styles.optionRow}>
        {contactOptions.map((option) => (
          <Pressable
            key={option.value}
            disabled={editingDisabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: contactPreference === option.value, disabled: editingDisabled }}
            onPress={() => setContactPreference(option.value)}
            style={[styles.chip, contactPreference === option.value ? styles.chipSelected : null]}
          >
            <Text style={styles.chipText}>{option.label}</Text>
          </Pressable>
        ))}
      </View>

      <MediaComposer controller={media} title="Photos or video of the work" disabled={editingDisabled} />
      <Text style={styles.help}>Attachments are private to you and the assigned provider.</Text>
      {submission.locked ? (
        <Text style={styles.help}>Continue to Review to finish this same request and its attachments.</Text>
      ) : null}

      <TrustAcknowledgement
        checked={acknowledgementAccepted}
        onChange={setAcknowledgementAccepted}
        disabled={submission.busy}
      />

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { fontSize: tokens.type.body, color: tokens.color.textPrimary },
  label: { fontSize: tokens.type.label, color: tokens.color.textSecondary, fontWeight: '700' },
  input: {
    minHeight: tokens.touch.min,
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 1,
    borderRadius: tokens.radius.control,
    padding: tokens.spacing.md,
    fontSize: tokens.type.body,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  readonly: {
    padding: tokens.spacing.md,
    backgroundColor: '#EEF7F4',
    borderRadius: tokens.radius.control,
    color: tokens.color.textPrimary,
  },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.sm },
  chip: {
    minHeight: tokens.touch.min,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: tokens.spacing.md,
  },
  chipSelected: { backgroundColor: '#FFF4D6', borderColor: tokens.color.primary },
  chipText: { color: tokens.color.textPrimary, fontWeight: '700' },
  help: { color: tokens.color.textSecondary, fontSize: tokens.type.support },
  button: {
    minHeight: tokens.touch.min,
    justifyContent: 'center',
    backgroundColor: tokens.color.primary,
    padding: tokens.spacing.lg,
    borderRadius: tokens.radius.control,
  },
  buttonText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '700' },
  secondaryButton: {
    minHeight: tokens.touch.min,
    justifyContent: 'center',
    borderColor: tokens.color.primary,
    borderWidth: 1,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.control,
  },
  secondaryText: { color: tokens.color.primary, textAlign: 'center', fontWeight: '700' },
  error: { color: tokens.color.error, fontWeight: '700' },
});
