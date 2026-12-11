import { createElement, type ReactNode, StrictMode } from 'react';

import { act, renderHook, waitFor } from '@testing-library/react';

import { controlledStream, streamOf } from '@spec/__tests__/controlledStream';
import {
  addedFilters,
  brandChoices,
  qrChips,
  qrEnd,
  qrItemResults,
  qrMessage,
  qrServerError,
  qrStart,
  refinedSneakers,
  refinedTurn,
  sneakers,
} from '@spec/__tests__/queryRefinementEvents';
import * as factories from '@spec/factory';

import { streamQueryRefinement } from '@src/app/query-refinement/queryRefinementClient';
import useQueryRefinement from '@src/app/query-refinement/useQueryRefinement';
import { AgentInsightsRequestError } from '@src/app/shared/services/agentInsightsClient';
import type { IListingPageContext, IQueryRefinementProps } from '@src/types';

vi.mock(
  '@src/app/query-refinement/queryRefinementClient',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    streamQueryRefinement: vi.fn(),
  })
);

const mockedStream = vi.mocked(streamQueryRefinement);

const identity = { cioJsClient: factories.hostClient() };

type Body = { shopper_input?: string; page_context: IListingPageContext };

/** The n-th turn sent: its client, its request as the API receives it, its thread and signal. */
function call(n: number) {
  const [client, turn, signal] = mockedStream.mock.calls[n];
  const shopperInput = turn.shopperInput?.trim();
  const body: Body = {
    ...(shopperInput && { shopper_input: shopperInput }),
    page_context: turn.pageContext,
  };
  return { client, body, threadId: turn.threadId, signal: signal! };
}

function setup(props: Partial<IQueryRefinementProps> = {}) {
  const onListingChange = vi.fn();
  const onError = vi.fn();
  const initialProps: IQueryRefinementProps = {
    ...identity,
    pageContext: sneakers,
    callbacks: { onListingChange, onError },
    ...props,
  };
  const view = renderHook((p: IQueryRefinementProps) => useQueryRefinement(p), {
    initialProps,
  });
  const rerender = (patch: Partial<IQueryRefinementProps>) =>
    view.rerender({ ...initialProps, ...patch });
  return { ...view, rerender, onListingChange, onError };
}

/** Runs page open to completion with an empty turn, so tests start from a settled listing. */
async function settled(props: Partial<IQueryRefinementProps> = {}) {
  mockedStream.mockReturnValueOnce(streamOf(qrStart, qrEnd));
  const view = setup(props);
  await waitFor(() => expect(view.result.current.status).toBe('done'));
  return view;
}

describe('useQueryRefinement', () => {
  afterEach(() => {
    mockedStream.mockReset();
    vi.useRealTimers();
  });

  it('should send the listing with no shopper input on page open', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    const { result } = setup();

    expect(result.current.status).toBe('loading');
    expect(mockedStream).toHaveBeenCalledTimes(1);
    const { client, body, threadId } = call(0);
    expect(body).toEqual({ page_context: sneakers });
    expect(client).toBe(identity.cioJsClient);
    expect(threadId).toBeFalsy();
  });

  it('should leave exactly one live request under Strict Mode', () => {
    mockedStream.mockImplementation(() => controlledStream().stream);
    renderHook(
      () => useQueryRefinement({ ...identity, pageContext: sneakers }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(StrictMode, null, children),
      }
    );
    const live = mockedStream.mock.calls.filter(
      ([, , signal]) => !(signal as AbortSignal).aborted
    );
    expect(live).toHaveLength(1);
  });

  it('should stay idle and send nothing without a listing or without a key', () => {
    const noListing = setup({ pageContext: null });
    expect(noListing.result.current.status).toBe('idle');
    noListing.unmount();

    const noKey = setup({ cioJsClient: undefined });
    expect(noKey.result.current.status).toBe('idle');
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it('(a) should report the refined listing after a typed refinement', async () => {
    const { result, onListingChange } = await settled();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));

    act(() => result.current.refine('  white ones under 1000 '));

    expect(call(1).body).toEqual({
      shopper_input: 'white ones under 1000',
      page_context: sneakers,
    });
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(onListingChange).toHaveBeenCalledTimes(1);
    expect(onListingChange).toHaveBeenCalledWith(refinedSneakers, {
      added: addedFilters,
      removed: [],
    });
    expect(result.current.message).toBe(
      'White sneakers for men under 1000, from Nike, Adidas and more.'
    );
    expect(result.current.listing?.added).toEqual(addedFilters);
    expect(result.current.chips).toEqual({
      question: 'Any brand in mind?',
      choices: brandChoices,
    });
  });

  it('should ignore a blank refinement', async () => {
    const { result } = await settled();
    act(() => result.current.refine('   '));
    expect(mockedStream).toHaveBeenCalledTimes(1);
  });

  it('(b) should apply a chip by replacing or adding its filter, with no shopper input', async () => {
    const { result } = await settled();
    mockedStream.mockReturnValue(controlledStream().stream);

    act(() => result.current.selectChip(brandChoices[0]));
    expect(call(1).body).toEqual({
      page_context: {
        page_type: 'plp',
        search_term: 'sneakers',
        filters: [
          { name: 'facet_gender', value: ['men'] },
          { name: 'brand', value: ['Nike'] },
        ],
      },
    });

    act(() =>
      result.current.selectChip({
        label: 'Women',
        filter: { name: 'facet_gender', value: ['women'] },
      })
    );
    expect(call(2).body.page_context.filters).toEqual([
      { name: 'facet_gender', value: ['women'] },
    ]);
  });

  it('(b) should report the listing a chip tap produced, with the chip as the added filter', async () => {
    const { result, onListingChange } = await settled();
    const withNike: IListingPageContext = {
      page_type: 'plp',
      search_term: 'sneakers',
      filters: [
        { name: 'facet_gender', value: ['men'] },
        { name: 'brand', value: ['Nike'] },
      ],
    };
    // The chip's filter is already in the request, so the API reports no change against it.
    mockedStream.mockReturnValueOnce(
      streamOf(
        qrStart,
        qrMessage('Nike sneakers.'),
        qrItemResults(withNike),
        qrEnd
      )
    );

    act(() => result.current.selectChip(brandChoices[0]));
    await waitFor(() => expect(result.current.status).toBe('done'));

    expect(onListingChange).toHaveBeenCalledWith(withNike, {
      added: [{ name: 'brand', value: ['Nike'] }],
      removed: [],
    });
    expect(result.current.listing?.added).toEqual([
      { name: 'brand', value: ['Nike'] },
    ]);
  });

  it('should remove a filter as a turn of its own, and report the listing without it', async () => {
    const { result, onListingChange } = await settled({
      pageContext: refinedSneakers,
    });
    const without: IListingPageContext = {
      page_type: 'plp',
      search_term: 'sneakers',
      filters: [
        { name: 'facet_gender', value: ['men'] },
        { name: 'price', value: ['0-1000'] },
      ],
    };
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrMessage('Any color.'), qrItemResults(without), qrEnd)
    );

    act(() =>
      result.current.removeFilter({ name: 'facet_color', value: ['white'] })
    );
    expect(call(1).body).toEqual({ page_context: without });
    await waitFor(() => expect(result.current.status).toBe('done'));

    expect(onListingChange).toHaveBeenCalledWith(without, {
      added: [],
      removed: [{ name: 'facet_color', value: ['white'] }],
    });
  });

  it('should refine the listing the site changed by hand, and not report it back', async () => {
    const { result, rerender, onListingChange } = await settled();
    const women: IListingPageContext = {
      ...sneakers,
      filters: { facet_gender: ['women'] },
    };
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrItemResults(women), qrChips('Any brand?'), qrEnd)
    );

    rerender({ pageContext: women });
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(onListingChange).not.toHaveBeenCalled();
    expect(result.current.listing?.added).toEqual([]);

    mockedStream.mockReturnValue(controlledStream().stream);
    act(() => result.current.refine('white ones'));
    expect(call(2).body.page_context).toEqual(women);
  });

  it('should not report a listing from a turn the site started, so a reshaped echo cannot loop', async () => {
    const { result, rerender, onListingChange } = await settled();
    // The site maps the range the API reported onto its own form; the API answers in range form.
    const asSite: IListingPageContext = {
      ...sneakers,
      filters: { price: ['0-1000'] },
    };
    const asApi: IListingPageContext = {
      ...sneakers,
      filters: [{ name: 'price', range: [0, 1000] }],
    };
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrItemResults(asApi), qrEnd)
    );

    rerender({ pageContext: asSite });
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(onListingChange).not.toHaveBeenCalled();
    expect(mockedStream).toHaveBeenCalledTimes(2);
  });

  it('should recognize an older reported listing the site passes back late', async () => {
    const { result, rerender, onListingChange } = await settled();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    act(() => result.current.refine('white ones under 1000'));
    await waitFor(() => expect(onListingChange).toHaveBeenCalledTimes(1));

    const withNike: IListingPageContext = {
      ...refinedSneakers,
      filters: [
        ...(refinedSneakers.filters as []),
        { name: 'brand', value: ['Nike'] },
      ],
    };
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrItemResults(withNike), qrEnd)
    );
    act(() => result.current.selectChip(brandChoices[0]));
    await waitFor(() => expect(onListingChange).toHaveBeenCalledTimes(2));

    // The site's slow search for the first refinement finishes, then the one for the chip.
    rerender({ pageContext: refinedSneakers });
    rerender({ pageContext: withNike });
    expect(mockedStream).toHaveBeenCalledTimes(3);
  });

  it('(c) should abort a turn that a new refinement replaces, and never apply its listing', async () => {
    const { result, onListingChange } = await settled();
    const first = controlledStream();
    const second = controlledStream();
    mockedStream
      .mockReturnValueOnce(first.stream)
      .mockReturnValueOnce(second.stream);

    act(() => result.current.refine('white ones'));
    act(() => result.current.refine('black ones'));

    expect(call(1).signal.aborted).toBe(true);
    expect(call(2).signal.aborted).toBe(false);

    act(() => {
      first.push(qrItemResults(refinedSneakers, { added: addedFilters }));
      first.push(qrEnd);
      first.finish();
    });
    act(() => {
      second.push(qrStart);
      second.push(qrMessage('Black sneakers.'));
      second.push(qrEnd);
      second.finish();
    });
    await waitFor(() => expect(result.current.message).toBe('Black sneakers.'));
    expect(onListingChange).not.toHaveBeenCalled();
  });

  it('(d) should keep the search term and the category on every request', async () => {
    const category: IListingPageContext = {
      page_type: 'plp',
      search_term: 'sandals',
      browse_filter: { name: 'group_id', value: 'women-sandals' },
      filters: [{ name: 'facet_color', value: ['black'] }],
    };
    const { result } = await settled({ pageContext: category });
    mockedStream.mockReturnValue(controlledStream().stream);

    act(() => result.current.refine('flat ones'));
    act(() => result.current.selectChip(brandChoices[0]));

    for (const n of [0, 1, 2]) {
      expect(call(n).body.page_context.search_term).toBe('sandals');
      expect(call(n).body.page_context.browse_filter).toEqual(
        category.browse_filter
      );
    }
  });

  it('(e) should keep the listing when nothing matches, and send it on the next turn', async () => {
    const { result, onListingChange } = await settled();
    mockedStream.mockReturnValueOnce(
      streamOf(
        qrStart,
        qrMessage('There is no size 52. Sizes 40 to 46 are available.'),
        qrItemResults(sneakers),
        qrChips('Which size?', [
          { label: '44', filter: { name: 'size', value: ['44'] } },
          { label: '45', filter: { name: 'size', value: ['45'] } },
        ]),
        qrEnd
      )
    );

    act(() => result.current.refine('only size 52'));
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(onListingChange).not.toHaveBeenCalled();
    expect(result.current.message).toMatch(/no size 52/);
    expect(result.current.chips?.choices).toHaveLength(2);

    mockedStream.mockReturnValue(controlledStream().stream);
    act(() => result.current.refine('size 44 then'));
    expect(call(2).body.page_context).toEqual(sneakers);
  });

  it('should not send again when the site passes back the reported listing, reshaped', async () => {
    const { result, rerender } = await settled();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    act(() => result.current.refine('white ones under 1000'));
    await waitFor(() => expect(result.current.status).toBe('done'));

    rerender({
      pageContext: {
        page_type: 'plp',
        search_term: 'sneakers',
        filters: {
          price: '0-1000',
          facet_color: ['white'],
          facet_gender: ['men'],
        },
      },
    });

    expect(mockedStream).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('done');
  });

  it('should send a filter changed by hand in the same thread, and start a new thread for a new search', async () => {
    const { rerender } = await settled();
    mockedStream.mockReturnValue(controlledStream().stream);

    rerender({
      pageContext: { ...sneakers, filters: { facet_gender: ['women'] } },
    });
    expect(call(1).body).toEqual({
      page_context: { ...sneakers, filters: { facet_gender: ['women'] } },
    });
    expect(call(1).threadId).toBe('t1');

    rerender({ pageContext: { page_type: 'plp', search_term: 'boots' } });
    expect(call(2).threadId).toBeFalsy();
  });

  it('should refine the reported listing when the site has not passed it back yet', async () => {
    const { result } = await settled();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    act(() => result.current.refine('white ones under 1000'));
    await waitFor(() => expect(result.current.status).toBe('done'));

    mockedStream.mockReturnValue(controlledStream().stream);
    act(() => result.current.refine('cheaper'));
    expect(call(2).body.page_context).toEqual(refinedSneakers);
  });

  it('should keep the summary and chips when the agent fails before any results', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result, onListingChange, onError } = await settled();
    mockedStream.mockReturnValueOnce(
      streamOf(
        qrStart,
        qrMessage('Any brand in mind?'),
        qrChips('Any brand in mind?'),
        qrServerError('model failed'),
        qrEnd
      )
    );

    act(() => result.current.refine('white ones'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(onListingChange).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(result.current.message).toBe('Any brand in mind?');
    expect(result.current.chips?.question).toBe('Any brand in mind?');
    vi.mocked(console.warn).mockRestore();
  });

  it('should keep the summary and chips when the agent fails after keeping the listing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result, onListingChange } = await settled();
    mockedStream.mockReturnValueOnce(
      streamOf(
        qrStart,
        qrMessage('Sneakers.'),
        qrItemResults(sneakers),
        qrChips('Any brand in mind?'),
        qrServerError('model failed'),
        qrEnd
      )
    );

    act(() => result.current.refine('show me these'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(onListingChange).not.toHaveBeenCalled();
    expect(result.current.message).toBe('Sneakers.');
    expect(result.current.chips?.question).toBe('Any brand in mind?');
    vi.mocked(console.warn).mockRestore();
  });

  it('should drop the summary, chips and listing when the agent fails after its results', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result, onListingChange, onError } = await settled();
    mockedStream.mockReturnValueOnce(
      streamOf(
        qrStart,
        qrMessage('White sneakers.'),
        qrItemResults(refinedSneakers, { added: addedFilters }),
        qrChips('Any brand in mind?'),
        qrServerError('model failed'),
        qrEnd
      )
    );

    act(() => result.current.refine('white ones'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(onListingChange).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith({
      status: 500,
      message: 'model failed',
    });
    // They describe the refined listing, which isn't applied: a chip would refine the wrong one.
    expect(result.current.message).toBe('');
    expect(result.current.chips).toBeNull();
    expect(result.current.listing).toBeNull();
    expect(consoleWarn).toHaveBeenCalledWith(expect.any(String), {
      resultId: 'r1',
    });

    mockedStream.mockReturnValue(controlledStream().stream);
    act(() => result.current.refine('again'));
    expect(call(2).body.page_context).toEqual(sneakers);
    consoleWarn.mockRestore();
  });

  it('should show nothing when the agent fails before any summary or chips', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result, onError } = await settled();
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrServerError('model failed'), qrEnd)
    );

    act(() => result.current.refine('white ones'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(result.current.message).toBe('');
    expect(result.current.chips).toBeNull();
    vi.mocked(console.warn).mockRestore();
  });

  it('should report a status other than 200 as an error', async () => {
    const { result, onError } = await settled();
    mockedStream.mockReturnValueOnce(
      // eslint-disable-next-line require-yield
      (async function* () {
        await Promise.resolve();
        throw new AgentInsightsRequestError(429, 'Too many requests', {
          code: 'rate_limit_exceeded',
        });
      })()
    );

    act(() => result.current.refine('white ones'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(onError).toHaveBeenCalledWith({
      status: 429,
      code: 'rate_limit_exceeded',
      message: 'Too many requests',
    });
  });

  it('should time out after 30 seconds without an event', async () => {
    const { result, onError } = await settled();
    vi.useFakeTimers();
    mockedStream.mockImplementationOnce((_client, _turn, signal) =>
      // Never yields, and rejects when aborted, as fetch does.
      // eslint-disable-next-line require-yield
      (async function* () {
        await new Promise((_, reject) =>
          signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError'))
          )
        );
      })()
    );

    act(() => result.current.refine('white ones'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(result.current.status).toBe('error');
    expect(call(1).signal.aborted).toBe(true);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ status: 0, code: 'timeout' })
    );
  });

  it('should not time out while keep-alive comments arrive', async () => {
    const { result, onError } = await settled();
    vi.useFakeTimers();
    let activity: (() => void) | undefined;
    mockedStream.mockImplementationOnce(
      (_client, _turn, signal, onActivity) => {
        activity = onActivity;
        // Never yields, and rejects when aborted, as fetch does.
        // eslint-disable-next-line require-yield
        return (async function* () {
          await new Promise((_, reject) =>
            signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError'))
            )
          );
        })();
      }
    );

    act(() => result.current.refine('white ones'));
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
      });
      act(() => activity?.());
    }

    expect(result.current.status).toBe('loading');
    expect(onError).not.toHaveBeenCalled();
  });

  it('should clear the filters of a turn whose listing has no products', async () => {
    const { result, rerender } = await settled();
    mockedStream.mockReturnValueOnce(
      streamOf(
        qrStart,
        qrItemResults({ ...sneakers, filters: { size: ['52'] } }, {}, []),
        qrEnd
      )
    );
    rerender({ pageContext: { ...sneakers, filters: { size: ['52'] } } });
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.listing).toBeNull();
  });

  it('should offer no chips when fewer than two arrive', async () => {
    const { result } = await settled();
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrChips('Any brand?', brandChoices.slice(0, 1)), qrEnd)
    );
    act(() => result.current.refine('white ones'));
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.chips).toBeNull();
  });

  it('should send the previous listing after a filter changed by hand matches nothing', async () => {
    const { result, rerender } = await settled();
    const narrow: IListingPageContext = {
      ...sneakers,
      filters: { size: ['52'] },
    };
    mockedStream.mockReturnValueOnce(
      streamOf(
        qrStart,
        qrMessage('No size 52.'),
        qrItemResults(narrow, {}, []),
        qrEnd
      )
    );

    rerender({ pageContext: narrow });
    await waitFor(() => expect(result.current.status).toBe('done'));

    mockedStream.mockReturnValue(controlledStream().stream);
    act(() => result.current.refine('white ones'));
    expect(call(2).body.page_context).toEqual(sneakers);
  });

  it("should log a callback that throws, not report it as the refinement's failure", async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const onError = vi.fn();
    const { result } = await settled({
      callbacks: {
        onListingChange: () => {
          throw new Error('site bug');
        },
        onError,
      },
    });
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));

    act(() => result.current.refine('white ones under 1000'));
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(consoleError).toHaveBeenCalledWith(
      'CioQueryRefinement: a callback threw',
      expect.any(Error)
    );
    expect(onError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
