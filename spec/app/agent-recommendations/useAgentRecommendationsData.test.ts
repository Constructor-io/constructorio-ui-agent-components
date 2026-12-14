// cspell:ignore gizeh footbed
import { act, renderHook, waitFor } from '@testing-library/react';

import * as factories from '@spec/factory';

import { fetchRecommendations } from '@src/app/agent-recommendations/agentRecommendationsClient';
import { type Pod, readPod } from '@src/app/agent-recommendations/podModule';
import useAgentRecommendationsData from '@src/app/agent-recommendations/useAgentRecommendationsData';
import { AgentInsightsRequestError } from '@src/app/shared/services/agentInsightsClient';
import { componentName } from '@src/utils/libraryTag';

import {
  classicBody,
  exampleBody,
  POD_RESULT_ID,
  products,
} from './zeroStateBody';

vi.mock('@src/app/agent-recommendations/agentRecommendationsClient', () => ({
  fetchRecommendations: vi.fn(),
}));

const mockedFetch = vi.mocked(fetchRecommendations);

const { madrid, arizona, boston, gizeh } = products;

/** The pod a body reads as: RFC Example 1 by default, after `change` edits the body. */
function pod(
  change: (body: ReturnType<typeof exampleBody>) => void = () => {},
  body = exampleBody()
): Pod {
  change(body);
  return readPod(body) as Pod;
}

const client = factories.hostClient({ apiKey: 'key_test' });

/** Moves the pod's results into its item_sets event: every tile then sits only in a set. */
function moduleOnly(body: ReturnType<typeof exampleBody>) {
  const response = body.item_results[0].response as { results: unknown[] };
  const event = body.item_set_lists[0] as { results: unknown[] };
  event.results = [...response.results, ...event.results];
  response.results = [];
}

const baseProps = {
  podId: 'pdp_alternatives',
  itemId: 'arizona-suede',
};

describe('useAgentRecommendationsData', () => {
  afterEach(() => {
    mockedFetch.mockReset();
  });

  it('should load the pod for the product on mount, with its item sets as options', async () => {
    mockedFetch.mockResolvedValue(pod());

    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.title).toBe('Other ways to go');
    expect(result.current.description).toBe(
      'Same easy slip-on, different strengths.'
    );
    expect(result.current.products).toEqual([madrid, arizona, boston]);
    expect(result.current.itemSets.options.map((each) => each.label)).toEqual([
      'Dressier',
      'For water',
    ]);
    expect(result.current.itemSets.selected).toEqual([]);
    expect(result.current.resultId).toBe(POD_RESULT_ID);
    expect(result.current.moduleType).toBe('item_sets');
    expect(mockedFetch).toHaveBeenCalledTimes(1);
    expect(mockedFetch).toHaveBeenCalledWith(
      client,
      {
        podId: 'pdp_alternatives',
        itemId: 'arizona-suede',
        variationId: undefined,
      },
      expect.any(AbortSignal)
    );
  });

  it("should switch to a selected set's tiles and description without a request, and back when cleared", async () => {
    mockedFetch.mockResolvedValue(pod());
    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.itemSets.toggle('dressier'));

    expect(result.current.itemSets.selected).toEqual(['dressier']);
    expect(result.current.products).toEqual([madrid, gizeh]);
    expect(result.current.description).toBe(
      'Polished buckles for a night out.'
    );
    expect(result.current.title).toBe('Other ways to go');
    expect(result.current.isLoading).toBe(false);

    act(() => result.current.itemSets.toggle('dressier'));

    expect(result.current.itemSets.selected).toEqual([]);
    expect(result.current.products).toEqual([madrid, arizona, boston]);
    expect(result.current.description).toBe(
      'Same easy slip-on, different strengths.'
    );
    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });

  it('should start with the default set selected', async () => {
    mockedFetch.mockResolvedValue(
      pod((body) => {
        body.item_set_lists[0].default_item_set_id = 'for_water';
      })
    );
    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.itemSets.selected).toEqual(['for_water']);
    expect(result.current.products).toEqual([arizona, boston]);
  });

  it("should hide the options under single_required with one set left, and show that set's tiles", async () => {
    mockedFetch.mockResolvedValue(
      pod((body) => {
        const event = body.item_set_lists[0] as { item_sets: unknown[] };
        body.item_set_lists[0].selection = 'single_required';
        event.item_sets = [event.item_sets[1]];
      })
    );
    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.itemSets.options).toEqual([]);
    expect(result.current.products).toEqual([arizona, boston]);
    expect(result.current.description).toBe('Rinse off and go.');
  });

  it('should ignore a toggle that would leave no tiles, keeping the set selected', async () => {
    mockedFetch.mockResolvedValue(
      pod((body) => {
        moduleOnly(body);
        body.item_set_lists[0].default_item_set_id = 'for_water';
      })
    );
    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.itemSets.selected).toEqual(['for_water']);

    // Clearing the only selected set would show the pod's own results, and it has none.
    act(() => result.current.itemSets.toggle('for_water'));

    expect(result.current.itemSets.selected).toEqual(['for_water']);
    expect(result.current.products).toEqual([arizona, boston]);

    // Another set still has tiles, so switching to it works.
    act(() => result.current.itemSets.toggle('dressier'));

    expect(result.current.itemSets.selected).toEqual(['dressier']);
    expect(result.current.products).toEqual([madrid, gizeh]);
  });

  it("should start a new response's selection afresh when the same product loads again with other sets", async () => {
    const singleRequired = (body: ReturnType<typeof exampleBody>) => {
      body.item_set_lists[0].selection = 'single_required';
    };
    mockedFetch.mockResolvedValueOnce(pod(singleRequired));
    mockedFetch.mockResolvedValueOnce(
      pod((body) => {
        singleRequired(body);
        const event = body.item_set_lists[0] as {
          item_sets: Array<Record<string, unknown>>;
        };
        event.item_sets = [
          { id: 'casual', label: 'Casual', items: [{ item_id: 'boston' }] },
          {
            id: 'buckled',
            label: 'Buckled',
            items: [{ item_id: 'madrid-bb' }],
          },
        ];
      })
    );
    const { result, rerender } = renderHook(
      (hostClient) => useAgentRecommendationsData(baseProps, hostClient),
      { initialProps: client }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    act(() => result.current.itemSets.toggle('for_water'));
    expect(result.current.itemSets.selected).toEqual(['for_water']);

    // A site that builds its client on render passes a new one: the same pod is asked for again.
    rerender(factories.hostClient({ apiKey: 'key_test' }));

    await waitFor(() =>
      expect(result.current.itemSets.options.map((each) => each.id)).toEqual([
        'casual',
        'buckled',
      ])
    );
    expect(mockedFetch).toHaveBeenCalledTimes(2);
    expect(result.current.itemSets.selected).toEqual(['casual']);
    expect(result.current.products).toEqual([boston]);
  });

  it('should give the note on a tile', async () => {
    mockedFetch.mockResolvedValue(pod());
    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.noteFor(arizona)).toBe(
      'Waterproof EVA, same footbed.'
    );
    expect(result.current.noteFor(boston)).toBeUndefined();
  });

  it('should show a classic pod with no options and no notes', async () => {
    mockedFetch.mockResolvedValue(pod(() => {}, classicBody()));
    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.title).toBe('You might also consider');
    expect(result.current.description).toBe('');
    expect(result.current.products).toEqual([madrid, arizona, boston]);
    expect(result.current.itemSets.options).toEqual([]);
    expect(result.current.noteFor(arizona)).toBeUndefined();
    expect(result.current.moduleType).toBeNull();
  });

  it('should fall back to a generic title when neither a heading nor a pod title is sent', async () => {
    mockedFetch.mockResolvedValue(
      pod((body) => {
        body.headings = [];
        delete body.item_results[0].title;
      })
    );

    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.title).toBe('You may also like');
    expect(result.current.products).toHaveLength(3);
  });

  it('should report a failed load with no products', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    mockedFetch.mockRejectedValue(new Error('status 400'));

    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe('status 400');
    expect(result.current.products).toEqual([]);
    expect(result.current.title).toBe('');
    consoleError.mockRestore();
  });

  it("should log a failed request once, tagged with the component's name, with its status, code and trace id", async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    mockedFetch.mockRejectedValue(
      new AgentInsightsRequestError(404, 'Unknown pod', {
        code: 'pod_not_found',
        traceId: 'trace-1',
      })
    );

    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringMatching(
        new RegExp(`^\\[${componentName('agent-recommendations')}\\]`)
      ),
      {
        status: 404,
        code: 'pod_not_found',
        message: 'Unknown pod',
        traceId: 'trace-1',
      }
    );
    expect(result.current.error).toBe('Unknown pod');
    consoleError.mockRestore();
  });

  it('should show no products for a body with no pod', async () => {
    mockedFetch.mockResolvedValue(null);

    const { result } = renderHook(() =>
      useAgentRecommendationsData(baseProps, client)
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.products).toEqual([]);
    expect(result.current.itemSets.options).toEqual([]);
  });

  it('should start a new pod and a new selection when the product changes', async () => {
    // The same pod object for both products: the selection still starts afresh.
    mockedFetch.mockResolvedValue(pod());
    const { result, rerender } = renderHook(
      (props) => useAgentRecommendationsData(props, client),
      { initialProps: baseProps }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    act(() => result.current.itemSets.toggle('for_water'));

    rerender({ ...baseProps, itemId: 'boston-oiled' });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.products).toEqual([]);
    expect(mockedFetch).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ itemId: 'boston-oiled' }),
      expect.any(AbortSignal)
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.itemSets.selected).toEqual([]);
    expect(result.current.products).toEqual([madrid, arizona, boston]);
  });

  it('should drop the response of a request it superseded', async () => {
    let resolveFirst: (value: Pod | null) => void = () => {};
    mockedFetch.mockImplementationOnce(
      (_options, _request, signal) =>
        new Promise((resolve) => {
          resolveFirst = resolve;
          expect(signal).toBeDefined();
        })
    );
    mockedFetch.mockResolvedValueOnce(
      pod((body) => {
        body.headings[0].title = 'Second product';
      })
    );

    const { result, rerender } = renderHook(
      (props) => useAgentRecommendationsData(props, client),
      { initialProps: baseProps }
    );
    rerender({ ...baseProps, itemId: 'boston-oiled' });
    await waitFor(() => expect(result.current.title).toBe('Second product'));

    await act(async () => {
      resolveFirst(
        pod((body) => {
          body.headings[0].title = 'First product';
        })
      );
      await Promise.resolve();
    });
    expect(result.current.title).toBe('Second product');
  });
});
