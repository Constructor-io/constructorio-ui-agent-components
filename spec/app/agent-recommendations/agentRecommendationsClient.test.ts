// cspell:ignore unstub -- vitest's vi.unstubAllGlobals
import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import { fetchRecommendations } from '@src/app/agent-recommendations/agentRecommendationsClient';
import { AgentInsightsRequestError } from '@src/app/shared/services/agentInsightsClient';
import { IDLE_TIMEOUT_MS } from '@src/app/shared/services/agentRequest';
import { componentTag } from '@src/utils/libraryTag';

import { withRecommendationsZeroState } from './sdkRecommendationsZeroState';
import { exampleBody, POD_RESULT_ID, products } from './zeroStateBody';

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let sdk: ReturnType<typeof withRecommendationsZeroState>;

/** The site's Constructor client. Without a `fetch` option, it sends through the global one. */
const clientWith = (options: Record<string, unknown>) =>
  new ConstructorIOClient({
    sendTrackingEvents: false,
    ...options,
  } as unknown as ConstructorParameters<typeof ConstructorIOClient>[0]);

function respondWith(body: unknown, status = 200) {
  fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function sentRequest(fetchMock: ReturnType<typeof respondWith>) {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { url, init, body: JSON.parse(init.body as string) as unknown };
}

describe('fetchRecommendations', () => {
  beforeEach(() => {
    sdk = withRecommendationsZeroState();
  });

  afterEach(() => {
    sdk.restore();
    vi.unstubAllGlobals();
  });

  it("should ask the client's agent module for the pod, as one JSON body", async () => {
    respondWith(exampleBody());

    await fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
      podId: 'pdp_alternatives',
      itemId: 'arizona-suede',
      variationId: 'arizona-suede-taupe',
    });

    expect(sdk.method).toHaveBeenCalledTimes(1);
    expect(sdk.method).toHaveBeenCalledWith(
      {
        podId: 'pdp_alternatives',
        moduleTypes: ['item_sets'],
        pageContext: {
          pageType: 'pdp',
          itemId: 'arizona-suede',
          variationId: 'arizona-suede-taupe',
        },
        stream: false,
      },
      { timeout: IDLE_TIMEOUT_MS }
    );
  });

  it('should leave out a variation the page does not have', async () => {
    respondWith(exampleBody());

    await fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
      podId: 'pdp_alternatives',
      itemId: 'arizona-suede',
    });

    expect(sdk.method.mock.calls[0][0].pageContext).toEqual({
      pageType: 'pdp',
      itemId: 'arizona-suede',
    });
  });

  it("should send as the component, on the client's agent service, without changing the site's client", async () => {
    const fetchMock = respondWith(exampleBody());
    const client = clientWith({
      apiKey: 'key_test',
      version: 'cio-js-site',
      agentServiceUrl: 'https://agent.example.com',
    });

    await fetchRecommendations(client, {
      podId: 'pdp_alternatives',
      itemId: 'arizona-suede',
    });

    const parsed = new URL(sentRequest(fetchMock).url);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://agent.example.com/v1/agent_insights/recommendations/zero_state'
    );
    expect(parsed.searchParams.get('key')).toBe('key_test');
    expect(parsed.searchParams.get('c')).toBe(
      componentTag('agent-recommendations')
    );
    expect(
      (client.agent as unknown as { options: { version: string } }).options
        .version
    ).toBe('cio-js-site');
  });

  it('should send numeric ids from plain JavaScript as strings', async () => {
    respondWith(exampleBody());

    await fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
      podId: 'pdp_alternatives',
      itemId: 119801 as unknown as string,
      variationId: 119802 as unknown as string,
    });

    expect(sdk.method.mock.calls[0][0].pageContext).toMatchObject({
      itemId: '119801',
      variationId: '119802',
    });
  });

  it('should fail, saying so, with a client that has no zero_state method', async () => {
    sdk.restore();
    respondWith(exampleBody());
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await expect(
      fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
        podId: 'pdp_alternatives',
        itemId: 'arizona-suede',
      })
    ).rejects.toMatchObject({
      name: 'AgentInsightsRequestError',
      code: 'unsupported_client',
    });
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('getRecommendationsZeroStateInsights')
    );
    expect(fetchMock).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("should send through the site's fetch when it sets one", async () => {
    const globalFetch = respondWith(exampleBody());
    const siteFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(exampleBody())));

    const pod = await fetchRecommendations(
      clientWith({ apiKey: 'key_test', fetch: siteFetch }),
      { podId: 'pdp_alternatives', itemId: 'arizona-suede' }
    );

    expect(siteFetch).toHaveBeenCalledTimes(1);
    expect(sentRequest(siteFetch).url).toContain(
      '/v1/agent_insights/recommendations/zero_state'
    );
    expect(globalFetch).not.toHaveBeenCalled();
    expect(pod?.resultId).toBe(POD_RESULT_ID);
  });

  it("should call the client's fetch unbound, as the browser's own fetch requires", async () => {
    // The JS client always sets `options.fetch`, to the browser's fetch when the site sets none,
    // and the browser's fetch throws "Illegal invocation" when called on any other object.
    const browserLikeFetch = vi.fn(function (this: unknown) {
      if (this !== undefined && this !== globalThis) {
        return Promise.reject(new TypeError('Illegal invocation'));
      }
      return Promise.resolve(new Response(JSON.stringify(exampleBody())));
    }) as unknown as typeof fetch;
    const client = clientWith({ apiKey: 'key_test', fetch: browserLikeFetch });

    const pod = await fetchRecommendations(client, {
      podId: 'pdp_alternatives',
      itemId: 'arizona-suede',
    });

    expect(pod?.resultId).toBe(POD_RESULT_ID);
  });

  describe('cancelling', () => {
    /** A request that only ends when its signal aborts, as fetch rejects then. */
    function hangUntilAborted() {
      fetchMock = vi.fn<typeof fetch>(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            const abort = () =>
              reject(new DOMException('Aborted', 'AbortError'));
            if (init?.signal?.aborted) abort();
            init?.signal?.addEventListener('abort', abort);
          })
      );
      vi.stubGlobal('fetch', fetchMock);
      return fetchMock;
    }

    afterEach(() => {
      vi.useRealTimers();
    });

    it("should reject with the fetch AbortError when the caller's signal aborts", async () => {
      hangUntilAborted();
      const controller = new AbortController();

      const request = fetchRecommendations(
        clientWith({ apiKey: 'key_test' }),
        { podId: 'pdp_alternatives', itemId: 'arizona-suede' },
        controller.signal
      );
      controller.abort();

      await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('should not send a request for a signal aborted already', async () => {
      const fetchMock = hangUntilAborted();
      const controller = new AbortController();
      controller.abort();

      await expect(
        fetchRecommendations(
          clientWith({ apiKey: 'key_test' }),
          { podId: 'pdp_alternatives', itemId: 'arizona-suede' },
          controller.signal
        )
      ).rejects.toMatchObject({ name: 'AbortError' });
      expect(sentRequest(fetchMock).init.signal?.aborted).toBe(true);
    });

    it('should give up with a timeout error after 30 seconds by default', async () => {
      vi.useFakeTimers();
      hangUntilAborted();

      const request = fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
        podId: 'pdp_alternatives',
        itemId: 'arizona-suede',
      });
      const settled = vi.fn();
      request.catch(settled);

      await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS - 1);
      expect(settled).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);
      await expect(request).rejects.toBeInstanceOf(AgentInsightsRequestError);
      await expect(request).rejects.toMatchObject({
        status: 0,
        code: 'timeout',
      });
    });

    it("should give up after the client's network timeout when it sets one", async () => {
      vi.useFakeTimers();
      hangUntilAborted();

      const request = fetchRecommendations(
        clientWith({
          apiKey: 'key_test',
          networkParameters: { timeout: 5000 },
        }),
        { podId: 'pdp_alternatives', itemId: 'arizona-suede' }
      );
      const settled = vi.fn();
      request.catch(settled);

      // The client's own timeout applies: no default is passed over it.
      expect(sdk.method.mock.calls[0][1]).toBeUndefined();
      await vi.advanceTimersByTimeAsync(4999);
      expect(settled).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);
      await expect(request).rejects.toMatchObject({
        name: 'AgentInsightsRequestError',
        code: 'timeout',
      });
    });

    it.each([0, -1])(
      'should keep the 30-second default over a client timeout of %s',
      async (timeout) => {
        respondWith(exampleBody());

        await fetchRecommendations(
          clientWith({ apiKey: 'key_test', networkParameters: { timeout } }),
          { podId: 'pdp_alternatives', itemId: 'arizona-suede' }
        );

        expect(sdk.method.mock.calls[0][1]).toEqual({
          timeout: IDLE_TIMEOUT_MS,
        });
      }
    );

    it('should not time out a request that answered in time', async () => {
      vi.useFakeTimers();
      respondWith(exampleBody());
      const client = clientWith({ apiKey: 'key_test' });
      const timers = vi.getTimerCount();

      const pod = await fetchRecommendations(client, {
        podId: 'pdp_alternatives',
        itemId: 'arizona-suede',
      });

      expect(pod?.resultId).toBe(POD_RESULT_ID);
      // The timeout is cleared once the response is in.
      expect(vi.getTimerCount()).toBe(timers);
    });
  });

  it('should read the response as a pod', async () => {
    respondWith(exampleBody());

    const pod = await fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
      podId: 'pdp_alternatives',
      itemId: 'arizona-suede',
    });

    expect(pod).toMatchObject({
      resultId: POD_RESULT_ID,
      title: 'Other ways to go',
      description: 'Same easy slip-on, different strengths.',
      moduleType: 'item_sets',
      products: [products.madrid, products.arizona, products.boston],
    });
    expect(pod?.itemSets.map((each) => each.label)).toEqual([
      'Dressier',
      'For water',
    ]);
  });

  it('should give null for a body with no pod', async () => {
    respondWith({ result_id: 'response-1', item_results: [] });

    await expect(
      fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
        podId: 'pdp_alternatives',
        itemId: 'arizona-suede',
      })
    ).resolves.toBeNull();
  });

  it('should reject with the status and code of a failed response', async () => {
    respondWith(
      {
        message: 'Unknown pod',
        errors: [{ code: 'pod_not_found' }],
        trace_id: 'trace-1',
      },
      404
    );

    const request = fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
      podId: 'nope',
      itemId: '1',
    });

    await expect(request).rejects.toBeInstanceOf(AgentInsightsRequestError);
    await expect(request).rejects.toMatchObject({
      status: 404,
      message: 'Unknown pod',
      code: 'pod_not_found',
      traceId: 'trace-1',
    });
  });

  it('should take the trace id from the X-Trace-Id header when the body has none', async () => {
    fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('upstream failed', {
        status: 500,
        headers: { 'X-Trace-Id': 'Root=1-abc' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
        podId: 'pdp_alternatives',
        itemId: 'arizona-suede',
      })
    ).rejects.toMatchObject({ status: 500, traceId: 'Root=1-abc' });
  });

  it('should reject a status other than 200 even when it is a success', async () => {
    fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchRecommendations(clientWith({ apiKey: 'key_test' }), {
        podId: 'pdp_alternatives',
        itemId: 'arizona-suede',
      })
    ).rejects.toMatchObject({
      name: 'AgentInsightsRequestError',
      status: 204,
    });
  });
});
