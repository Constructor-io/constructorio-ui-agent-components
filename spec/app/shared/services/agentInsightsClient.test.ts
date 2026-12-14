// cspell:ignore unstub -- vitest's vi.unstubAllGlobals
import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import {
  AgentInsightsRequestError,
  fetchInsights,
  type InsightsCall,
  streamInsights,
} from '@src/app/shared/services/agentInsightsClient';
import type { AgentInsightsEvent } from '@src/app/shared/services/agentInsightsTypes';
import { componentTag } from '@src/utils/libraryTag';

type AgentModule = ConstructorIOClient['agent'];

const encoder = new TextEncoder();
const RESULT = { value: 'Oxford Shirt', data: { id: 'S1' } };

function sse(frames: Array<[string, unknown]>): string {
  return frames
    .map(
      ([event, data]) =>
        `event: ${event}\r\ndata: ${typeof data === 'string' ? data : JSON.stringify(data)}\r\n\r\n`
    )
    .join('');
}

function bodyOf(...chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
}

function streamResponse(...chunks: string[]): Response {
  return new Response(bodyOf(...chunks), {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

const END = sse([['end', { result_id: 'r1' }]]);

const SEARCH: InsightsCall = {
  mode: 'search',
  pageContext: {
    page_type: 'plp',
    search_term: 'rain jacket',
    filters: { color: 'blue' },
    filter_match_types: { color: 'any' },
  },
  shopperInput: 'rain jacket',
};

async function collect(
  events: AsyncGenerator<AgentInsightsEvent>
): Promise<AgentInsightsEvent[]> {
  const out: AgentInsightsEvent[] = [];
  for await (const event of events) out.push(event);
  return out;
}

/** The SDK's agent module class, whose methods every client's agent shares. */
function agentPrototype(client: ConstructorIOClient): AgentModule {
  return Object.getPrototypeOf(client.agent) as AgentModule;
}

describe('agentInsightsClient', () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  /** The site's own Constructor client, sending through `fetchMock`. */
  function siteClient(options: Record<string, unknown> = {}) {
    return new ConstructorIOClient({
      apiKey: 'k',
      clientId: 'c1',
      sessionId: 3,
      userId: 'u1',
      segments: ['seg'],
      testCells: { cell: 'a' },
      version: 'site-tag',
      sendTrackingEvents: false,
      fetch: fetchMock,
      ...options,
    });
  }

  const sentUrl = (call = 0) =>
    new URL(fetchMock.mock.calls[call][0] as string);
  const sentBody = (call = 0) =>
    JSON.parse(fetchMock.mock.calls[call][1]?.body as string) as unknown;

  beforeEach(() => {
    fetchMock = vi.fn<typeof fetch>();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('streamInsights', () => {
    it('should send the request through the SDK, tagged as the component, with the shopper identity', async () => {
      fetchMock.mockResolvedValue(streamResponse(END));
      const client = siteClient();
      const spy = vi.spyOn(agentPrototype(client), 'getSearchInsights');

      await collect(streamInsights(client, 'agent-overview', SEARCH));

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          shopperInput: 'rain jacket',
          pageContext: {
            pageType: 'plp',
            searchTerm: 'rain jacket',
            filters: [{ name: 'color', value: ['blue'], match_type: 'any' }],
          },
          stream: true,
        })
      );
      const url = sentUrl();
      expect(`${url.origin}${url.pathname}`).toBe(
        'https://agent.cnstrc.com/v1/agent_insights/search'
      );
      expect(url.searchParams.get('key')).toBe('k');
      expect(url.searchParams.get('c')).toBe(componentTag('agent-overview'));
      expect(url.searchParams.get('i')).toBe('c1');
      expect(url.searchParams.get('s')).toBe('3');
      expect(url.searchParams.get('ui')).toBe('u1');
      expect(url.searchParams.getAll('us')).toEqual(['seg']);
      expect(url.searchParams.get('ef-cell')).toBe('a');
      expect(sentBody()).toEqual({
        shopper_input: 'rain jacket',
        page_context: {
          page_type: 'plp',
          search_term: 'rain jacket',
          filters: [{ name: 'color', value: ['blue'], match_type: 'any' }],
        },
      });
    });

    it("should leave the site's client unchanged", async () => {
      fetchMock.mockResolvedValue(streamResponse(END));
      const client = siteClient();
      const before = { ...client.agent.options };

      await collect(streamInsights(client, 'agent-overview', SEARCH));

      expect(client.agent.options).toEqual(before);
      expect(client.agent.options.version).toBe('site-tag');
    });

    it("should ignore the site client's network timeout", async () => {
      vi.useFakeTimers();
      try {
        let resolve: (response: Response) => void = () => {};
        fetchMock.mockImplementation(
          (_url, init) =>
            new Promise<Response>((res, reject) => {
              resolve = res;
              init?.signal?.addEventListener('abort', () =>
                reject(new DOMException('Aborted', 'AbortError'))
              );
            })
        );
        const client = siteClient({ networkParameters: { timeout: 100 } });
        const events = collect(
          streamInsights(client, 'agent-overview', SEARCH)
        );

        await vi.advanceTimersByTimeAsync(1000);
        resolve(streamResponse(END));

        await expect(events).resolves.toEqual([
          { type: 'end', resultId: 'r1' },
        ]);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should send a refinement turn with its thread and shopper input', async () => {
      fetchMock.mockResolvedValue(streamResponse(END));
      const client = siteClient();
      const spy = vi.spyOn(
        agentPrototype(client),
        'getQueryRefinementInsights'
      );

      await collect(
        streamInsights(client, 'query-refinement', {
          mode: 'query_refinement',
          pageContext: {
            page_type: 'plp',
            browse_filter: { name: 'group_id', value: 'shoes' },
            filters: [{ name: 'brand', value: ['Nike'] }],
          },
          shopperInput: ' under $200 ',
          threadId: 't1',
        })
      );

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          shopperInput: 'under $200',
          threadId: 't1',
          pageContext: {
            pageType: 'plp',
            browseFilter: { name: 'group_id', value: 'shoes' },
            filters: [{ name: 'brand', value: ['Nike'] }],
          },
        })
      );
      expect(sentUrl().pathname).toBe('/v1/agent_insights/query_refinement');
      expect(sentUrl().searchParams.get('thread_id')).toBe('t1');
      expect(sentUrl().searchParams.get('c')).toBe(
        componentTag('query-refinement')
      );
    });

    it('should throw with status 204 when the agent produced nothing', async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

      const error = await collect(
        streamInsights(siteClient(), 'agent-overview', SEARCH)
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AgentInsightsRequestError);
      expect(error).toMatchObject({ status: 204 });
    });

    it('should yield typed events for start, message, item_results, server_error and end', async () => {
      const base = { result_id: 'r1', thread_id: 't1' };
      fetchMock.mockResolvedValue(
        streamResponse(
          sse([
            ['start', { ...base, request: { mode: 'search' } }],
            ['message', { ...base, text: 'Here are shirts.' }],
            [
              'item_results',
              {
                ...base,
                title: 'Casual Shirt',
                response: { result_id: 's1', results: [RESULT] },
              },
            ],
            ['server_error', { ...base, status_code: 500, message: 'x' }],
            ['end', base],
          ])
        )
      );

      expect(
        await collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).toEqual([
        { type: 'start', resultId: 'r1', threadId: 't1' },
        {
          type: 'message',
          resultId: 'r1',
          threadId: 't1',
          text: 'Here are shirts.',
        },
        {
          type: 'item_results',
          resultId: 'r1',
          threadId: 't1',
          title: 'Casual Shirt',
          searchResultId: 's1',
          results: [RESULT],
        },
        {
          type: 'server_error',
          resultId: 'r1',
          threadId: 't1',
          statusCode: 500,
          message: 'x',
        },
        { type: 'end', resultId: 'r1', threadId: 't1' },
      ]);
    });

    it('should skip unknown events and item_results without a results array', async () => {
      fetchMock.mockResolvedValue(
        streamResponse(
          sse([
            ['follow_up_refinement', { result_id: 'r1', options: [] }],
            ['ping', { result_id: 'r1' }],
            ['item_results', { result_id: 'r1', title: 'x', response: {} }],
            ['end', { result_id: 'r1' }],
          ])
        )
      );

      expect(
        await collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).toEqual([{ type: 'end', resultId: 'r1' }]);
    });

    it('should fail the stream on event data that is not JSON', async () => {
      fetchMock.mockResolvedValue(
        streamResponse(sse([['message', '{not json']]))
      );

      await expect(
        collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).rejects.toThrow('malformed event data');
    });

    it('should keep the events when the body closes without an end event', async () => {
      fetchMock.mockResolvedValue(
        streamResponse(sse([['message', { result_id: 'r1', text: 'Hi' }]]))
      );

      expect(
        await collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).toEqual([{ type: 'message', resultId: 'r1', text: 'Hi' }]);
    });

    it('should fail on malformed data after a valid event', async () => {
      fetchMock.mockResolvedValue(
        streamResponse(
          sse([['message', { result_id: 'r1', text: 'Hi' }]]),
          sse([['message', '{not json']])
        )
      );

      await expect(
        collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).rejects.toThrow('malformed event data');
    });

    it('should fail when the connection drops before the body ends', async () => {
      const broken = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              sse([['message', { result_id: 'r1', text: 'Hi' }]])
            )
          );
          controller.error(new TypeError('network error'));
        },
      });
      fetchMock.mockResolvedValue(
        new Response(broken, {
          headers: { 'Content-Type': 'text/event-stream' },
        })
      );

      await expect(
        collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).rejects.toThrow('network error');
    });

    it('should stop after end', async () => {
      fetchMock.mockResolvedValue(
        streamResponse(
          sse([
            ['end', { result_id: 'r1' }],
            ['message', { result_id: 'r1', text: 'late' }],
          ])
        )
      );

      expect(
        await collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).toEqual([{ type: 'end', resultId: 'r1' }]);
    });

    it('should throw AgentInsightsRequestError with status, code and trace id', async () => {
      fetchMock.mockResolvedValue(
        new Response(
          JSON.stringify({
            message: 'not suitable',
            errors: [{ code: 'client_error', message: 'run search' }],
            trace_id: 'tr',
          }),
          { status: 422 }
        )
      );

      const error = await collect(
        streamInsights(siteClient(), 'agent-overview', SEARCH)
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AgentInsightsRequestError);
      expect(error).toMatchObject({
        status: 422,
        code: 'client_error',
        message: 'not suitable',
        traceId: 'tr',
      });
    });

    it('should throw with the status alone when the error body is not JSON', async () => {
      fetchMock.mockResolvedValue(
        new Response('Service Unavailable', { status: 503 })
      );

      const error = await collect(
        streamInsights(siteClient(), 'agent-overview', SEARCH)
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AgentInsightsRequestError);
      expect(error).toMatchObject({ status: 503, code: undefined });
    });

    it('should parse the listing on item_results', async () => {
      const listing = {
        page_context: {
          page_type: 'plp',
          search_term: 'sneakers',
          filters: [
            { name: 'facet_gender', value: ['men'] },
            { name: 'facet_color', value: ['white'] },
          ],
        },
        added: [{ name: 'facet_color', value: ['white'] }],
        removed: [],
      };
      fetchMock.mockResolvedValue(
        streamResponse(
          sse([
            [
              'item_results',
              {
                result_id: 'r1',
                response: { result_id: 's1', results: [RESULT] },
                listing,
              },
            ],
            ['end', { result_id: 'r1' }],
          ])
        )
      );

      const [event] = await collect(
        streamInsights(siteClient(), 'agent-overview', SEARCH)
      );

      expect(event).toMatchObject({
        type: 'item_results',
        listing: {
          pageContext: listing.page_context,
          added: listing.added,
          removed: [],
        },
      });
    });

    it('should parse follow_up_refinement choices, dropping malformed ones', async () => {
      fetchMock.mockResolvedValue(
        streamResponse(
          sse([
            [
              'follow_up_refinement',
              {
                result_id: 'r1',
                question: 'Any brand in mind?',
                options: ['Nike'],
                choices: [
                  {
                    label: 'Nike',
                    filter: { name: 'brand', value: ['Nike'] },
                  },
                  { label: '', filter: { name: 'brand', value: ['X'] } },
                  { label: 'No filter' },
                ],
              },
            ],
            ['end', { result_id: 'r1' }],
          ])
        )
      );

      const events = await collect(
        streamInsights(siteClient(), 'agent-overview', SEARCH)
      );

      expect(events[0]).toEqual({
        type: 'follow_up_refinement',
        resultId: 'r1',
        question: 'Any brand in mind?',
        choices: [
          { label: 'Nike', filter: { name: 'brand', value: ['Nike'] } },
        ],
      });
    });

    it('should report activity for every chunk, keep-alive comments included', async () => {
      fetchMock.mockResolvedValue(streamResponse(': ping\n\n', END));
      const onActivity = vi.fn();

      await collect(
        streamInsights(siteClient(), 'agent-overview', SEARCH, { onActivity })
      );

      expect(onActivity).toHaveBeenCalledTimes(2);
    });

    it('should reject with an AbortError when aborted before the response arrives', async () => {
      fetchMock.mockImplementation(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError'))
            );
          })
      );
      const controller = new AbortController();
      const events = collect(
        streamInsights(siteClient(), 'agent-overview', SEARCH, {
          signal: controller.signal,
        })
      );

      controller.abort();

      await expect(events).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('should stop the request when aborted mid-stream', async () => {
      let sentSignal: AbortSignal | undefined;
      fetchMock.mockImplementation((_url, init) => {
        sentSignal = init?.signal ?? undefined;
        return Promise.resolve(
          new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(
                  encoder.encode(
                    sse([['message', { result_id: 'r1', text: 'Hi' }]])
                  )
                );
                sentSignal?.addEventListener('abort', () =>
                  controller.error(new DOMException('Aborted', 'AbortError'))
                );
              },
            }),
            { headers: { 'Content-Type': 'text/event-stream' } }
          )
        );
      });
      const controller = new AbortController();
      const events = streamInsights(siteClient(), 'agent-overview', SEARCH, {
        signal: controller.signal,
      });

      expect((await events.next()).value).toMatchObject({ type: 'message' });
      controller.abort();

      expect(sentSignal?.aborted).toBe(true);
      await expect(events.next()).rejects.toMatchObject({
        name: 'AbortError',
      });
    });

    it('should stop the request when the caller stops reading', async () => {
      let sentSignal: AbortSignal | undefined;
      fetchMock.mockImplementation((_url, init) => {
        sentSignal = init?.signal ?? undefined;
        // A live stream: it stays open until the request is stopped.
        const open = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              encoder.encode(
                sse([['message', { result_id: 'r1', text: 'Hi' }]])
              )
            );
          },
        });
        return Promise.resolve(
          new Response(open, {
            headers: { 'Content-Type': 'text/event-stream' },
          })
        );
      });
      const events = streamInsights(siteClient(), 'agent-overview', SEARCH);

      await events.next();
      await events.return(undefined);

      expect(sentSignal?.aborted).toBe(true);
    });

    it('should fail as a 500 for a 200 with no body', async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

      await expect(
        collect(streamInsights(siteClient(), 'agent-overview', SEARCH))
      ).rejects.toMatchObject({
        name: 'AgentInsightsRequestError',
        status: 500,
      });
    });

    it('should fail clearly for a client without agent insights methods', async () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      const oldClient = {
        agent: { options: { apiKey: 'k' } },
      } as unknown as ConstructorIOClient;

      const error = await collect(
        streamInsights(oldClient, 'agent-overview', SEARCH)
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AgentInsightsRequestError);
      expect(error).toMatchObject({ status: 0, code: 'unsupported_client' });
      expect((error as Error).message).toContain('2.96.0');
      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('fetchInsights', () => {
    it('should fetch recommendations as one JSON document', async () => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify({ result_id: 'r1', message: 'Pairs' }), {
          headers: { 'Content-Type': 'application/json' },
        })
      );
      const client = siteClient();
      const spy = vi.spyOn(
        agentPrototype(client),
        'getRecommendationsInsights'
      );

      const body = await fetchInsights(client, 'agent-recommendations', {
        mode: 'recommendations',
        strategy: 'complementary_pod',
        pageContext: { page_type: 'pdp', item_id: 'i1', variation_id: 'v1' },
        shopperInput: 'for work',
        threadId: 't1',
      });

      expect(body).toEqual({ result_id: 'r1', message: 'Pairs' });
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          strategy: 'complementary_pod',
          stream: false,
        })
      );
      expect(sentUrl().pathname).toBe('/v1/agent_insights/recommendations');
      expect(sentUrl().searchParams.get('thread_id')).toBe('t1');
      expect(sentUrl().searchParams.get('c')).toBe(
        componentTag('agent-recommendations')
      );
      expect(sentBody()).toEqual({
        shopper_input: 'for work',
        page_context: { page_type: 'pdp', item_id: 'i1', variation_id: 'v1' },
        parameters: { strategy: 'complementary_pod' },
      });
    });

    it("should keep the site client's network timeout", async () => {
      vi.useFakeTimers();
      try {
        fetchMock.mockImplementation(
          (_url, init) =>
            new Promise<Response>((_res, reject) => {
              init?.signal?.addEventListener('abort', () =>
                reject(new DOMException('Aborted', 'AbortError'))
              );
            })
        );
        const client = siteClient({ networkParameters: { timeout: 100 } });
        const body = fetchInsights(client, 'agent-recommendations', {
          mode: 'recommendations',
          strategy: 'complementary_pod',
          pageContext: { page_type: 'pdp', item_id: 'i1' },
        });
        const outcome = body.then(
          () => 'resolved',
          () => 'rejected'
        );

        await vi.advanceTimersByTimeAsync(200);
        await expect(outcome).resolves.toBe('rejected');
      } finally {
        vi.useRealTimers();
      }
    });

    it('should send a numeric item id as a string', async () => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify({ result_id: 'r1' }), {
          headers: { 'Content-Type': 'application/json' },
        })
      );

      await fetchInsights(siteClient(), 'agent-recommendations', {
        mode: 'recommendations',
        strategy: 'complementary_pod',
        pageContext: { page_type: 'pdp', item_id: 123 as unknown as string },
      });

      expect(sentBody()).toMatchObject({
        page_context: { page_type: 'pdp', item_id: '123' },
      });
    });

    it('should throw AgentInsightsRequestError for a failed request', async () => {
      fetchMock.mockResolvedValue(new Response('nope', { status: 500 }));

      await expect(
        fetchInsights(siteClient(), 'agent-recommendations', {
          mode: 'recommendations',
          strategy: 'complementary_pod',
          pageContext: { page_type: 'pdp', item_id: 'i1' },
        })
      ).rejects.toMatchObject({
        name: 'AgentInsightsRequestError',
        status: 500,
      });
    });
  });
});
