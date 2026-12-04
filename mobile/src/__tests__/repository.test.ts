import {
  createJobRequest,
  getRequest,
  listProviderRequests,
  listProvidersByCategory,
  updateRequestStatus,
} from '@/lib/repository';
import { getCurrentProfile, getCurrentProviderProfileId } from '@/lib/auth';
import { assertSupabaseConfigured, supabase } from '@/lib/supabase';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'request-1' }));

jest.mock('@/lib/auth', () => ({
  getCurrentProfile: jest.fn(),
  getCurrentProviderProfileId: jest.fn(),
}));

jest.mock('@/lib/supabase', () => ({
  assertSupabaseConfigured: jest.fn(),
  supabase: {
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

type QueryResult = {
  data: unknown;
  error: unknown;
};

type QueryMock = PromiseLike<QueryResult> & {
  eq: jest.Mock;
  in: jest.Mock;
  insert: jest.Mock;
  limit: jest.Mock;
  order: jest.Mock;
  select: jest.Mock;
  single: jest.Mock;
  update: jest.Mock;
};

type SupabaseMock = {
  from: jest.Mock;
  rpc: jest.Mock;
};

const mockedGetCurrentProfile = getCurrentProfile as jest.MockedFunction<typeof getCurrentProfile>;
const mockedGetCurrentProviderProfileId = getCurrentProviderProfileId as jest.MockedFunction<
  typeof getCurrentProviderProfileId
>;
const mockedAssertSupabaseConfigured = assertSupabaseConfigured as jest.MockedFunction<typeof assertSupabaseConfigured>;
const mockedSupabase = supabase as unknown as SupabaseMock;

const createdAt = '2026-07-24T12:00:00.000Z';

function createQuery(result: QueryResult = { data: [], error: null }): QueryMock {
  const query = {} as QueryMock;

  query.eq = jest.fn(() => query);
  query.in = jest.fn(() => query);
  query.insert = jest.fn(() => query);
  query.limit = jest.fn(() => query);
  query.order = jest.fn(() => query);
  query.select = jest.fn(() => query);
  query.single = jest.fn(() => query);
  query.update = jest.fn(() => query);
  query.then = (onfulfilled, onrejected) => Promise.resolve(result).then(onfulfilled, onrejected);

  return query;
}

function useTableQueries(queriesByTable: Record<string, QueryMock[]>) {
  mockedSupabase.rpc.mockImplementation((name: string) => {
    if (name === 'neighborhood_search_context')
      return Promise.resolve({ data: { id: 'east-legon', name: 'East Legon' }, error: null });
    if (name === 'submit_neighborhood_hire' || name === 'respond_neighborhood_hire')
      return Promise.resolve({ data: 'request-1', error: null });
    if (name === 'content_public_names') return Promise.resolve({ data: [], error: null });
    expect(name).toBe('neighborhood_provider_catalog');
    queriesByTable.provider_services?.shift();
    return queriesByTable.provider_profiles?.shift();
  });
  mockedSupabase.from.mockImplementation((table: string) => {
    const query = queriesByTable[table]?.shift();

    if (!query) {
      throw new Error(`Unexpected table query: ${table}`);
    }

    return query;
  });
}

function jobRequestRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'request-1',
    requester_id: 'profile-requester',
    provider_id: 'prov-01',
    category_id: 'plumbing',
    title: 'Test sink repair',
    description: 'The sink is leaking under the cabinet.',
    original_user_text: 'Sink leaking under cabinet',
    urgency: 'soon',
    preferred_date: '2026-07-18',
    preferred_time: 'Afternoon',
    contact_preference: 'app_update',
    general_area_label: 'East Legon, general area only',
    status: 'Submitted',
    moderation_status: 'not_run',
    created_at: createdAt,
    ...overrides,
  };
}

function statusEvent(status: 'Submitted' | 'Accepted', note: string | null = null) {
  return {
    id: `event-${status.toLowerCase()}`,
    job_request_id: 'request-1',
    status,
    note,
    created_at: createdAt,
  };
}

function providerResponse(message: string) {
  return {
    job_request_id: 'request-1',
    message,
    created_at: createdAt,
  };
}

describe('Module 1 repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockedGetCurrentProviderProfileId.mockResolvedValue('provider-profile-auth');
    mockedGetCurrentProfile.mockResolvedValue({
      id: 'profile-requester',
      authUserId: 'auth-requester',
      displayName: 'Akosua Mensah',
      role: 'requester',
      phoneVerified: true,
    });
  });

  it('lists fictional providers for requested categories', async () => {
    useTableQueries({
      provider_services: [
        createQuery({
          data: [{ provider_id: 'prov-01' }, { provider_id: 'prov-02' }, { provider_id: 'prov-03' }],
          error: null,
        }),
        createQuery({
          data: [
            { provider_id: 'prov-01', category_id: 'plumbing', service_label: 'Plumbing repairs' },
            { provider_id: 'prov-02', category_id: 'plumbing', service_label: 'Leak checks' },
            { provider_id: 'prov-03', category_id: 'plumbing', service_label: 'Pipe repairs' },
          ],
          error: null,
        }),
      ],
      provider_profiles: [
        createQuery({
          data: [
            {
              id: 'prov-01',
              business_name: 'Ama Plumbing',
              headline: 'Fast local plumbing help',
              general_area: 'East Legon and nearby areas',
              rating: 4.8,
              review_count: 24,
              completed_jobs: 40,
              response_rate: 95,
              community_recommendations: 12,
              availability: 'Today',
              accepting_requests: true,
            },
            {
              id: 'prov-02',
              business_name: 'Kojo Fixes',
              headline: 'Leak and pipe specialist',
              general_area: 'East Legon and nearby areas',
              rating: 4.7,
              review_count: 18,
              completed_jobs: 33,
              response_rate: 90,
              community_recommendations: 9,
              availability: 'Tomorrow',
              accepting_requests: true,
            },
            {
              id: 'prov-03',
              business_name: 'Efua Home Repairs',
              headline: 'Reliable plumbing visits',
              general_area: 'East Legon and nearby areas',
              rating: 4.6,
              review_count: 15,
              completed_jobs: 28,
              response_rate: 88,
              community_recommendations: 7,
              availability: 'This week',
              accepting_requests: true,
            },
          ],
          error: null,
        }),
      ],
      provider_trust_signals: [
        createQuery({
          data: [
            { id: 'signal-1', provider_id: 'prov-01', label: 'Phone verified', value: 'Yes' },
            { id: 'signal-2', provider_id: 'prov-02', label: 'Phone verified', value: 'Yes' },
            { id: 'signal-3', provider_id: 'prov-03', label: 'Phone verified', value: 'Yes' },
          ],
          error: null,
        }),
      ],
    });

    const providers = await listProvidersByCategory('plumbing');

    expect(mockedSupabase.rpc).toHaveBeenCalledWith('neighborhood_provider_catalog', { category: 'plumbing' });
    expect(mockedAssertSupabaseConfigured).toHaveBeenCalled();
    expect(providers.length).toBeGreaterThanOrEqual(3);
    expect(providers[0]).toMatchObject({
      id: 'prov-01',
      name: 'Ama Plumbing',
      phoneVerified: true,
    });
  });

  it('uses the requested category label when a provider offers multiple services', async () => {
    useTableQueries({
      provider_services: [
        createQuery({ data: [{ provider_id: 'multi' }], error: null }),
        createQuery({
          data: [
            { provider_id: 'multi', category_id: 'electrical', service_label: 'Electrical' },
            { provider_id: 'multi', category_id: 'plumbing', service_label: 'Plumbing' },
          ],
          error: null,
        }),
      ],
      provider_profiles: [
        createQuery({
          data: [{ id: 'multi', business_name: 'Multi Service', general_area: 'Adenta and Madina' }],
          error: null,
        }),
      ],
      provider_trust_signals: [createQuery()],
    });
    const rows = await listProvidersByCategory('plumbing');
    expect(rows[0].serviceLabel).toBe('Plumbing');
    expect(rows[0].categoryIds).toEqual(['electrical', 'plumbing']);
  });

  it('loads incoming requests for the authenticated provider profile', async () => {
    const requestsQuery = createQuery({
      data: [jobRequestRow({ provider_id: 'provider-profile-auth' })],
      error: null,
    });

    useTableQueries({
      job_requests: [requestsQuery],
      job_request_status_events: [createQuery({ data: [], error: null })],
      provider_responses: [createQuery({ data: [], error: null })],
    });

    const requests = await listProviderRequests();

    expect(mockedGetCurrentProviderProfileId).toHaveBeenCalledTimes(1);
    expect(requestsQuery.eq).toHaveBeenCalledWith('provider_id', 'provider-profile-auth');
    expect(requests[0]?.providerId).toBe('provider-profile-auth');
  });

  it('rejects a cached provider that is no longer accepting requests', async () => {
    useTableQueries({
      provider_profiles: [createQuery({ data: [], error: null })],
    });

    mockedSupabase.rpc
      .mockResolvedValueOnce({ data: { id: 'east-legon', name: 'East Legon' }, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: '42501' } });
    await expect(
      createJobRequest({
        requesterName: 'Akosua Mensah',
        providerId: 'retired-provider',
        categoryId: 'plumbing',
        neighborhood: 'East Legon',
        areaLabel: 'East Legon, general area only',
        title: 'Cached provider request',
        description: 'A request created from an outdated provider result.',
        originalUserText: 'Cached provider request',
        urgency: 'soon',
        preferredDate: '2026-09-02',
        preferredTime: 'Morning',
        contactPreference: 'app_update',
        photoCount: 0,
      }),
    ).rejects.toThrow('This service is unavailable for your neighborhood. Check the provider before sending.');

    expect(mockedSupabase.from).not.toHaveBeenCalledWith('job_requests');
  });

  it('creates a request and lets provider accept it', async () => {
    useTableQueries({
      provider_profiles: [createQuery({ data: [{ id: 'prov-01' }], error: null })],
      neighborhoods: [
        createQuery({
          data: [{ id: 'east-legon' }],
          error: null,
        }),
      ],
      job_requests: [
        createQuery({
          data: jobRequestRow(),
          error: null,
        }),
        createQuery({
          data: jobRequestRow(),
          error: null,
        }),
        createQuery({
          data: jobRequestRow({ status: 'Accepted' }),
          error: null,
        }),
        createQuery({
          data: jobRequestRow({ status: 'Accepted' }),
          error: null,
        }),
      ],
      job_request_status_events: [
        createQuery({
          data: [statusEvent('Submitted')],
          error: null,
        }),
        createQuery({
          data: [statusEvent('Submitted')],
          error: null,
        }),
        createQuery({
          data: [statusEvent('Accepted', 'I can come this afternoon.')],
          error: null,
        }),
        createQuery({
          data: [statusEvent('Accepted', 'I can come this afternoon.')],
          error: null,
        }),
      ],
      provider_responses: [
        createQuery({ data: [], error: null }),
        createQuery({ data: [], error: null }),
        createQuery({
          data: [providerResponse('I can come this afternoon.')],
          error: null,
        }),
        createQuery({
          data: [providerResponse('I can come this afternoon.')],
          error: null,
        }),
      ],
    });

    const request = await createJobRequest({
      requesterName: 'Akosua Mensah',
      providerId: 'prov-01',
      categoryId: 'plumbing',
      neighborhood: 'East Legon',
      areaLabel: 'East Legon, general area only',
      title: 'Test sink repair',
      description: 'The sink is leaking under the cabinet.',
      originalUserText: 'Sink leaking under cabinet',
      urgency: 'soon',
      preferredDate: '2026-07-18',
      preferredTime: 'Afternoon',
      contactPreference: 'app_update',
      photoCount: 0,
    });

    expect((await getRequest(request.id))?.status).toBe('Submitted');

    await updateRequestStatus(request.id, 'Accepted', 'I can come this afternoon.');

    expect(supabase.rpc).toHaveBeenCalledWith(
      'respond_neighborhood_hire',
      expect.objectContaining({ request_key: request.id, decision: 'Accepted' }),
    );
    const updated = await getRequest(request.id);

    expect(updated?.status).toBe('Accepted');
    expect(updated?.providerMessage).toBe('I can come this afternoon.');
  });
});
