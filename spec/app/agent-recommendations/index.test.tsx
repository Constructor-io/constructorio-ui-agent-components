import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import CioAgentRecommendations from '@src/app/agent-recommendations';
import { fetchRecommendations } from '@src/app/agent-recommendations/agentRecommendationsClient';
import { PLACEHOLDER_STRATEGY_ID } from '@src/app/agent-recommendations/useAgentRecommendationsTracking';
import { createCioClient } from '@src/app/shared/services/cioClient';

const { tracker } = vi.hoisted(() => ({
  tracker: {
    trackRecommendationView: vi.fn(),
    trackRecommendationClick: vi.fn(),
    trackProductInsightsAgentQuestionClick: vi.fn(),
  },
}));

vi.mock('@src/app/agent-recommendations/agentRecommendationsClient', () => ({
  fetchRecommendations: vi.fn(),
}));

vi.mock('@src/app/shared/services/cioClient', () => ({
  createCioClient: vi.fn(() => ({ tracker })),
}));

const mockedFetch = vi.mocked(fetchRecommendations);

/**
 * Stands in for the browser's IntersectionObserver, so a test decides what is in view: the pod's
 * root, and each carousel tile, numbered by its position among them.
 */
const observers: FakeIntersectionObserver[] = [];
const box = (size: number) =>
  ({ width: size, height: size }) as DOMRectReadOnly;
class FakeIntersectionObserver {
  private readonly elements = new Set<Element>();

  constructor(private readonly callback: IntersectionObserverCallback) {
    observers.push(this);
  }

  observe(element: Element) {
    this.elements.add(element);
  }

  unobserve(element: Element) {
    this.elements.delete(element);
  }

  disconnect() {
    this.elements.clear();
  }

  /** A carousel tile's position among the observed tiles, or `null` for the pod's root. */
  private tileIndex(element: Element): number | null {
    const isTile = (el: Element) =>
      el.getAttribute('data-slot') === 'carousel-item';
    return isTile(element)
      ? [...this.elements].filter(isTile).indexOf(element)
      : null;
  }

  report(isInView: (element: Element, tile: number | null) => boolean) {
    const entries = [...this.elements].map((target) => {
      const visible = isInView(target, this.tileIndex(target));
      return {
        target,
        isIntersecting: visible,
        boundingClientRect: box(100),
        intersectionRect: box(visible ? 100 : 0),
        rootBounds: box(1000),
      } as unknown as IntersectionObserverEntry;
    });
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}
vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
/** Reports the pod in or out of view, with the tiles at `tiles` (all by default) in view too. */
const setInView = (isInView: boolean, tiles?: number[]) =>
  act(() =>
    observers
      .at(-1)
      ?.report((_, tile) =>
        tile === null ? isInView : isInView && (!tiles || tiles.includes(tile))
      )
  );

function resetTracking() {
  Object.values(tracker).forEach((track) => track.mockReset());
  observers.length = 0;
}

const pod = {
  title: 'Everyday Carry',
  products: [
    {
      itemName: 'Card Holder',
      imageUrl: 'https://example.com/a.jpg',
      price: 15,
      url: 'https://example.com/a',
      itemId: '127684',
      variationId: '156837',
      strategyId: 'alternative_items',
    },
    {
      itemName: 'Key Ring',
      imageUrl: 'https://example.com/b.jpg',
      price: 9,
      url: 'https://example.com/b',
      itemId: '127685',
    },
  ],
  refinementOptions: ['Slim cardholders', 'Commuter bags'],
  threadId: 'thread-1',
  resultId: 'result-1',
  status: 'complete',
};

const props = {
  apiKey: 'key_test',
  podId: 'complementary_items',
  itemId: '119801',
};

describe('CioAgentRecommendations', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
  });

  it('should show its label over a placeholder, then the title, products and options', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { container } = render(<CioAgentRecommendations {...props} />);

    // Loading keeps the pod's one AI label, over a placeholder of the title and cards.
    /* eslint-disable testing-library/no-container, testing-library/no-node-access */
    expect(container.querySelectorAll('.cio-agent-label')).toHaveLength(1);
    expect(screen.getByText('AI picks')).toBeInTheDocument();
    expect(
      container.querySelector('.cio-agent-skeleton-recommendations')
    ).toBeInTheDocument();
    /* eslint-enable testing-library/no-container, testing-library/no-node-access */

    expect(
      await screen.findByRole('heading', { name: 'Everyday Carry' })
    ).toBeInTheDocument();
    expect(screen.getByText('Card Holder')).toBeInTheDocument();
    // The title leads the pod, then the options with no visible lead-in text.
    expect(screen.queryByText(/looking for/i)).not.toBeInTheDocument();
    const options = screen.getByRole('group', {
      name: 'Refine recommendations',
    });
    expect(
      screen.getByRole('heading').compareDocumentPosition(options) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Slim cardholders' })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('should reload for a clicked option and mark it pressed', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    mockedFetch.mockResolvedValueOnce({ ...pod, title: 'Slim Card Carry' });
    fireEvent.click(screen.getByRole('button', { name: 'Slim cardholders' }));

    expect(
      await screen.findByRole('heading', { name: 'Slim Card Carry' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Slim cardholders' })
    ).toHaveAttribute('aria-pressed', 'true');
    // The sparkle marks the AI label only, not the options.
    const pressed = screen.getByRole('button', { name: 'Slim cardholders' });
    // eslint-disable-next-line testing-library/no-node-access
    expect(pressed.querySelector('svg')).toBeNull();
    expect(mockedFetch).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        shopperInput: 'Slim cardholders',
        threadId: 'thread-1',
      }),
      expect.any(AbortSignal)
    );
  });

  it('should keep focus on a pressed option while it reloads, and ignore presses until then', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    let resolve: (value: typeof pod) => void = () => {};
    mockedFetch.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const option = screen.getByRole('button', { name: 'Slim cardholders' });
    option.focus();
    fireEvent.click(option);

    await waitFor(() =>
      expect(option).toHaveAttribute('aria-disabled', 'true')
    );
    expect(option).not.toBeDisabled();
    expect(option).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Commuter bags' }));
    expect(mockedFetch).toHaveBeenCalledTimes(2);

    act(() => resolve({ ...pod, title: 'Slim Card Carry' }));
    expect(
      await screen.findByRole('heading', { name: 'Slim Card Carry' })
    ).toBeInTheDocument();
    expect(option).not.toHaveAttribute('aria-disabled');
  });

  it('should announce loading and done to screen readers', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading recommendations'
    );
    await screen.findByRole('heading', { name: 'Everyday Carry' });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Recommendations loaded'
    );
  });

  it('should keep the chosen option in the row, selected, when the new options leave it out', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    mockedFetch.mockResolvedValueOnce({
      ...pod,
      title: 'Slim Card Carry',
      refinementOptions: ['Leather wallets'],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Slim cardholders' }));
    await screen.findByRole('heading', { name: 'Slim Card Carry' });

    const chips = screen
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'));
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'Slim cardholders',
      'Leather wallets',
    ]);
    expect(chips[0]).toHaveAttribute('aria-pressed', 'true');

    // Clicking the selected option again does not reload the pod.
    fireEvent.click(chips[0]);
    expect(mockedFetch).toHaveBeenCalledTimes(2);
  });

  it('should show add to cart only with onAddToCart, outside the product link, without tracking a product click', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { unmount } = render(<CioAgentRecommendations {...props} />);
    await screen.findByText('Card Holder');
    expect(
      screen.queryByRole('button', { name: 'Add to cart' })
    ).not.toBeInTheDocument();
    unmount();

    const onAddToCart = vi.fn();
    const onProductClick = vi.fn();
    render(
      <CioAgentRecommendations
        {...props}
        callbacks={{ onAddToCart, onProductClick }}
      />
    );
    const [button] = await screen.findAllByRole('button', {
      name: 'Add to cart',
    });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    fireEvent(button, click);

    expect(onAddToCart).toHaveBeenCalledWith(
      expect.anything(),
      pod.products[0]
    );
    // The button sits beside the product link, not inside it, so a click never reaches the link.
    expect(screen.getAllByRole('link')[0]).not.toContainElement(button);
    expect(onProductClick).not.toHaveBeenCalled();
    expect(tracker.trackRecommendationClick).not.toHaveBeenCalled();
  });

  it('should label the pod as AI picks, and hide the label when its translation is blank', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { unmount } = render(<CioAgentRecommendations {...props} />);
    await screen.findByText('Card Holder');
    expect(screen.getByText('AI picks')).toBeInTheDocument();
    unmount();

    render(
      <CioAgentRecommendations
        {...props}
        translations={{ 'CioAgentRecommendations.badge': '' }}
      />
    );
    await screen.findByText('Card Holder');
    expect(screen.queryByText('AI picks')).not.toBeInTheDocument();
  });

  it('should show prices in dollars, or as callbacks.formatPrice formats them', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { unmount } = render(<CioAgentRecommendations {...props} />);
    expect(await screen.findByText('$15.00')).toBeInTheDocument();
    unmount();

    render(
      <CioAgentRecommendations
        {...props}
        callbacks={{ formatPrice: (product) => `£${product.price}` }}
      />
    );
    expect(await screen.findByText('£15')).toBeInTheDocument();
  });

  it('should render nothing when the pod has no products', async () => {
    mockedFetch.mockResolvedValue({ ...pod, products: [] });
    const { container } = render(<CioAgentRecommendations {...props} />);

    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('should render nothing when the request fails', async () => {
    mockedFetch.mockRejectedValue(new Error('status 400'));
    const { container } = render(<CioAgentRecommendations {...props} />);

    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});

describe('CioAgentRecommendations tracking', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
  });

  const item = {
    itemId: '127684',
    itemName: 'Card Holder',
    variationId: '156837',
  };

  it('should send one view per response, once the pod and a tile are in view, listing the tiles in view', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    // Half the pod is on screen, but none of its tiles yet.
    setInView(true, []);
    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();

    setInView(true, [0]);
    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith({
      url: window.location.href,
      podId: 'complementary_items',
      numResultsViewed: 1,
      resultCount: 2,
      items: [item],
      resultId: 'result-1',
      seedItemIds: '119801',
      section: 'Products',
    });

    // Scrolling away and back sends nothing more.
    setInView(false);
    setInView(true);
    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);

    // A refinement is a new response, so it gets its own view.
    mockedFetch.mockResolvedValueOnce({
      ...pod,
      title: 'Slim Card Carry',
      resultId: 'result-2',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Slim cardholders' }));
    await screen.findByRole('heading', { name: 'Slim Card Carry' });
    setInView(true);

    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(2);
    expect(tracker.trackRecommendationView).toHaveBeenLastCalledWith(
      expect.objectContaining({ resultId: 'result-2', numResultsViewed: 2 })
    );
  });

  it('should send a click with the pod, the strategy and the 1-based position', async () => {
    mockedFetch.mockResolvedValue(pod);
    const onProductClick = vi.fn((event: React.MouseEvent) =>
      event.preventDefault()
    );
    render(
      <CioAgentRecommendations {...props} callbacks={{ onProductClick }} />
    );

    fireEvent.click(await screen.findByRole('link', { name: /Card Holder/ }));
    fireEvent.click(screen.getByRole('link', { name: /Key Ring/ }));

    expect(tracker.trackRecommendationClick).toHaveBeenNthCalledWith(1, {
      ...item,
      podId: 'complementary_items',
      strategyId: 'alternative_items',
      resultId: 'result-1',
      resultCount: 2,
      resultPositionOnPage: 1,
      numResultsPerPage: 2,
      seedItemIds: '119801',
      section: 'Products',
    });
    // A tile the response gives no strategy falls back to the placeholder.
    expect(tracker.trackRecommendationClick).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        itemId: '127685',
        strategyId: PLACEHOLDER_STRATEGY_ID,
        resultPositionOnPage: 2,
      })
    );
    expect(onProductClick).toHaveBeenCalled();
  });

  it('should send a refinement option click with the product, the option and the thread', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(<CioAgentRecommendations {...props} variationId="119802" />);
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    fireEvent.click(screen.getByRole('button', { name: 'Slim cardholders' }));

    expect(
      tracker.trackProductInsightsAgentQuestionClick
    ).toHaveBeenCalledExactlyOnceWith({
      itemId: '119801',
      variationId: '119802',
      question: 'Slim cardholders',
      threadId: 'thread-1',
      section: 'Products',
    });
    // The option on screen reloads nothing, so it sends nothing.
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Slim cardholders' })
      ).toHaveAttribute('aria-pressed', 'true')
    );
    fireEvent.click(screen.getByRole('button', { name: 'Slim cardholders' }));
    expect(
      tracker.trackProductInsightsAgentQuestionClick
    ).toHaveBeenCalledTimes(1);
  });

  it('should send nothing when tracking is turned off', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(
      <CioAgentRecommendations
        {...props}
        trackingConfigs={{ enabled: false }}
        callbacks={{ onProductClick: (event) => event.preventDefault() }}
      />
    );

    fireEvent.click(await screen.findByRole('link', { name: /Card Holder/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Slim cardholders' }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Slim cardholders' })
      ).toHaveAttribute('aria-pressed', 'true')
    );
    setInView(true);

    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();
    expect(tracker.trackRecommendationClick).not.toHaveBeenCalled();
    expect(
      tracker.trackProductInsightsAgentQuestionClick
    ).not.toHaveBeenCalled();
  });
});

describe('CioAgentRecommendations A/B tests', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
    vi.mocked(createCioClient).mockClear();
  });

  it('should render a tracking-only placeholder for the control arm, with no request', () => {
    render(<CioAgentRecommendations {...props} abTest={{ isControl: true }} />);

    const placeholder = screen.getByTestId(
      'cio-agent-recommendations-control-placeholder'
    );
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(mockedFetch).not.toHaveBeenCalled();

    setInView(true);
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith({
      url: window.location.href,
      podId: 'complementary_items',
      numResultsViewed: 0,
      resultCount: 0,
      seedItemIds: '119801',
      section: 'Products',
    });
  });

  it('should create its client with the test cells', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(
      <CioAgentRecommendations
        {...props}
        abTest={{ isControl: false, testCells: { constructorio: 'cell_a' } }}
      />
    );
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    expect(createCioClient).toHaveBeenCalledWith({
      apiKey: 'key_test',
      testCells: { constructorio: 'cell_a' },
      component: 'agent-recommendations',
    });
  });

  it('should warn that test cells are ignored next to a supplied client', async () => {
    mockedFetch.mockResolvedValue(pod);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <CioAgentRecommendations
        {...props}
        cioJsClient={{} as never}
        abTest={{ isControl: false, testCells: { constructorio: 'cell_a' } }}
      />
    );
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('abTest.testCells is ignored')
    );
    warn.mockRestore();
  });
});

describe('CioAgentRecommendations with a supplied client', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
  });

  it.each([
    ['warn when it has sendTrackingEvents off', {}, undefined, true],
    [
      'not warn when it sends tracking events',
      { sendTrackingEvents: true },
      undefined,
      false,
    ],
    ['not warn when tracking is turned off', {}, { enabled: false }, false],
  ])('should %s', async (_, options, trackingConfigs, warns) => {
    mockedFetch.mockResolvedValue(pod);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <CioAgentRecommendations
        {...props}
        cioJsClient={{ options, tracker } as never}
        trackingConfigs={trackingConfigs}
      />
    );
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    const warned = warn.mock.calls.some(([message]) =>
      String(message).includes('sendTrackingEvents off')
    );
    expect(warned).toBe(warns);
    warn.mockRestore();
  });
});
