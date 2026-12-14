import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import { fetchRecommendations } from '@src/app/agent-recommendations/agentRecommendationsClient';
import { AgentInsightsRequestError } from '@src/app/shared/services/agentInsightsClient';
import { componentTag } from '@src/utils/libraryTag';

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

/** The site's Constructor client, sending through `fetchMock`. */
const clientWith = (options: Record<string, unknown>) =>
  new ConstructorIOClient({
    sendTrackingEvents: false,
    ...options,
    fetch: fetchMock,
  } as unknown as ConstructorParameters<typeof ConstructorIOClient>[0]);

function respondWith(body: unknown, status = 200) {
  fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
  return fetchMock;
}

function sentRequest(fetchMock: ReturnType<typeof respondWith>) {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { url, init, body: JSON.parse(init.body as string) as unknown };
}

describe('fetchRecommendations', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should POST the pod request with the client's shopper identity", async () => {
    const fetchMock = respondWith({});

    await fetchRecommendations(
      clientWith({
        apiKey: 'key_test',
        version: 'cio-js-test',
        clientId: 'client-1',
        sessionId: 3,
        userId: 'user-1',
        segments: ['vip', 'new'],
        testCells: { exp: 'cell_a' },
        agentServiceUrl: 'https://agent.example.com/',
      }),
      {
        podId: 'complementary_items',
        itemId: '119801',
        variationId: '156837',
        shopperInput: 'Slim cardholders',
        threadId: 'thread-1',
      }
    );

    const { url, init, body } = sentRequest(fetchMock);
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://agent.example.com/v1/agent_insights/recommendations'
    );
    expect(Object.fromEntries(parsed.searchParams)).toMatchObject({
      key: 'key_test',
      c: componentTag('agent-recommendations'),
      i: 'client-1',
      s: '3',
      ui: 'user-1',
      'ef-exp': 'cell_a',
      thread_id: 'thread-1',
    });
    expect(parsed.searchParams.getAll('us')).toEqual(['vip', 'new']);
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });
    expect(body).toEqual({
      shopper_input: 'Slim cardholders',
      parameters: { strategy: 'complementary_pod' },
      page_context: {
        page_type: 'pdp',
        item_id: '119801',
        variation_id: '156837',
      },
    });
  });

  it('should leave out what a first load does not have', async () => {
    const fetchMock = respondWith({});

    await fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
      podId: 'complementary_items',
      itemId: '119801',
    });

    const { url, body } = sentRequest(fetchMock);
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://agent.cnstrc.com/v1/agent_insights/recommendations'
    );
    expect(parsed.searchParams.get('key')).toBe('key_test');
    expect(parsed.searchParams.get('c')).toBe(
      componentTag('agent-recommendations')
    );
    ['thread_id', 'ui', 'us'].forEach((param) =>
      expect(parsed.searchParams.has(param)).toBe(false)
    );
    expect(body).toEqual({
      parameters: { strategy: 'complementary_pod' },
      page_context: { page_type: 'pdp', item_id: '119801' },
    });
  });

  it('should map the response to a pod', async () => {
    respondWith({
      result_id: 'result-1',
      thread_id: 'thread-1',
      status: 'complete',
      message: ' Everyday Carry ',
      item_results: [
        {
          response: {
            results: [
              {
                value: 'Card Holder',
                data: {
                  image_url: 'https://example.com/a.jpg',
                  url: 'https://example.com/a',
                  price: 15,
                },
              },
              {
                value: 'Chino',
                data: {
                  image_url: 'https://example.com/c.jpg',
                  url: 'https://example.com/c',
                  price: 79,
                },
              },
              { value: 'No image', data: { url: 'https://example.com/b' } },
            ],
          },
        },
      ],
      follow_up_refinement: { options: ['Slim cardholders', '', 3] },
    });

    const result = await fetchRecommendations(
      clientWith({ apiKey: 'key_test' }),
      { podId: 'complementary_items', itemId: '1' }
    );

    expect(result).toEqual({
      title: 'Everyday Carry',
      products: [
        {
          itemName: 'Card Holder',
          imageUrl: 'https://example.com/a.jpg',
          price: 15,
          url: 'https://example.com/a',
        },
        {
          itemName: 'Chino',
          imageUrl: 'https://example.com/c.jpg',
          price: 79,
          url: 'https://example.com/c',
        },
      ],
      refinementOptions: ['Slim cardholders'],
      threadId: 'thread-1',
      resultId: 'result-1',
      status: 'complete',
    });
  });

  it('should reject with the status of a failed response', async () => {
    respondWith({ message: 'Unknown pod' }, 400);

    const request = fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
      podId: 'nope',
      itemId: '1',
    });

    await expect(request).rejects.toBeInstanceOf(AgentInsightsRequestError);
    await expect(request).rejects.toMatchObject({ status: 400 });
  });
});
