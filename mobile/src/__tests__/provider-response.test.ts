import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { router } from 'expo-router';
import ProviderRespondScreen from '../../app/provider/request/respond';
import { updateRequestStatus } from '@/lib/repository';
import { trackEvent } from '@/lib/analytics';

let mockParams: { requestId?: string; decision?: string };
jest.mock('expo-router', () => ({ router: { replace: jest.fn() }, useLocalSearchParams: () => mockParams }));
jest.mock('react-native', () => ({
  Pressable: 'Pressable',
  StyleSheet: { create: (s: unknown) => s },
  Text: 'Text',
  TextInput: 'TextInput',
}));
jest.mock('@/components/Screen', () => ({ Screen: ({ children }: { children: unknown }) => children }));
jest.mock('@/lib/repository', () => ({ updateRequestStatus: jest.fn() }));
jest.mock('@/lib/analytics', () => ({ trackEvent: jest.fn() }));

it('keeps a failed reply editable and acknowledges only the assigned request returned after retry', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mockParams = { requestId: 'sample-job', decision: 'Accepted' };
  jest
    .mocked(updateRequestStatus)
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce({ id: 'sample-job' } as never);
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(ProviderRespondScreen));
  });
  const reply = 'I can help at the requested time.';
  await act(async () => view.root.findByProps({ accessibilityLabel: 'Provider response' }).props.onChangeText(reply));
  const save = () => view.root.findByType('Pressable' as never).props.onPress();
  await act(async () => save());
  expect(view.root.findByProps({ accessibilityRole: 'alert' }).props.children).toContain('no longer available');
  expect(view.root.findByProps({ accessibilityLabel: 'Provider response' }).props.value).toBe(reply);
  expect(trackEvent).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
  await act(async () => save());
  expect(updateRequestStatus).toHaveBeenLastCalledWith('sample-job', 'Accepted', reply);
  expect(trackEvent).toHaveBeenCalledTimes(1);
  expect(router.replace).toHaveBeenCalledWith({
    pathname: '/provider/request/[requestId]',
    params: { requestId: 'sample-job' },
  });
  await act(async () => view.unmount());
});
