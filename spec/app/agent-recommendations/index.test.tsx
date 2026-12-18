// cspell:ignore gizeh footbed
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import CioAgentRecommendations from '@src/app/agent-recommendations';
import { fetchRecommendations } from '@src/app/agent-recommendations/agentRecommendationsClient';
import { type Pod, readPod } from '@src/app/agent-recommendations/podModule';
import { AgentInsightsRequestError } from '@src/app/shared/services/agentInsightsClient';
import { createCioClient } from '@src/app/shared/services/cioClient';
import { componentName } from '@src/utils/libraryTag';

import {
  classicBody,
  exampleBody,
  POD_RESULT_ID,
  products,
} from './zeroStateBody';

const { tracker } = vi.hoisted(() => ({
  tracker: {
    trackRecommendationView: vi.fn(),
    trackRecommendationClick: vi.fn(),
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
 * root, and each carousel tile on the page, numbered by its position among them.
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

  /** A tile's position among the observed tiles still on the page, or `null` for the pod's root. */
  private tileIndex(element: Element): number | null {
    const isTile = (el: Element) =>
      el.getAttribute('data-slot') === 'carousel-item';
    return isTile(element)
      ? [...this.elements]
          .filter((el) => isTile(el) && el.isConnected)
          .indexOf(element)
      : null;
  }

  report(isInView: (element: Element, tile: number | null) => boolean) {
    const entries = [...this.elements].map((target) => {
      // As in a browser, an element taken off the page is never in view.
      const visible =
        target.isConnected && isInView(target, this.tileIndex(target));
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

/** RFC Example 1: a heading, the item sets "Dressier" and "For water", and a note. */
const pod = readPod(exampleBody()) as Pod;

const props = {
  apiKey: 'key_test',
  podId: 'pdp_alternatives',
  itemId: 'arizona-suede',
};

describe('CioAgentRecommendations', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
  });

  it('should show its label over a placeholder, then the title, description, products and item sets', async () => {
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
      await screen.findByRole('heading', { name: 'Other ways to go' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Same easy slip-on, different strengths.')
    ).toHaveClass('cio-agent-recommendations-description');
    expect(screen.getByText('Madrid Big Buckle')).toBeInTheDocument();
    // The title leads the pod, then the item sets with no visible lead-in text.
    expect(screen.queryByText(/looking for/i)).not.toBeInTheDocument();
    const options = screen.getByRole('group', {
      name: 'Recommendation sets',
    });
    expect(
      screen.getByRole('heading').compareDocumentPosition(options) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    const chips = screen
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'));
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'Dressier',
      'For water',
    ]);
    chips.forEach((chip) => {
      expect(chip).toHaveClass('cio-agent-recommendations-option');
      expect(chip).toHaveAttribute('aria-pressed', 'false');
    });
  });

  it("should switch to a pressed item set's products and description without a request, and back on a second press", async () => {
    mockedFetch.mockResolvedValue(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Other ways to go' });

    const option = screen.getByRole('button', { name: 'Dressier' });
    fireEvent.click(option);

    expect(option).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'For water' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(screen.getByText('Gizeh Gold')).toBeInTheDocument();
    expect(screen.queryByText('Boston Suede')).not.toBeInTheDocument();
    expect(
      screen.getByText('Polished buckles for a night out.')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Same easy slip-on, different strengths.')
    ).not.toBeInTheDocument();
    // The sparkle marks the AI label only, not the options.
    // eslint-disable-next-line testing-library/no-node-access
    expect(option.querySelector('svg')).toBeNull();

    fireEvent.click(option);

    expect(option).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Boston Suede')).toBeInTheDocument();
    expect(screen.queryByText('Gizeh Gold')).not.toBeInTheDocument();
    expect(
      screen.getByText('Same easy slip-on, different strengths.')
    ).toBeInTheDocument();
    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });

  it('should show a note on its card, wherever the card is shown', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(<CioAgentRecommendations {...props} />);

    const note = await screen.findByText(
      (_, element) =>
        !!element?.classList.contains('cio-agent-recommendations-card-note') &&
        element.textContent === 'Waterproof EVA, same footbed.'
    );
    expect(note).toHaveClass('cio-agent-product-note');
    // The sparkle beside the text is decorative.
    expect(note.innerHTML).toMatch(/^<svg[^>]*aria-hidden="true"/);
    expect(screen.getByRole('link', { name: /Arizona EVA/ })).toContainElement(
      note
    );

    fireEvent.click(screen.getByRole('button', { name: 'For water' }));
    expect(
      screen.getByText('Waterproof EVA, same footbed.')
    ).toBeInTheDocument();
    expect(screen.getAllByText('Waterproof EVA, same footbed.')).toHaveLength(
      1
    );
  });

  it('should show a classic pod without item sets, notes or description', async () => {
    mockedFetch.mockResolvedValue(readPod(classicBody()));
    const { container } = render(<CioAgentRecommendations {...props} />);

    expect(
      await screen.findByRole('heading', { name: 'You might also consider' })
    ).toBeInTheDocument();
    expect(screen.getByText('Arizona EVA')).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Recommendation sets' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Waterproof EVA, same footbed.')
    ).not.toBeInTheDocument();
    /* eslint-disable testing-library/no-container, testing-library/no-node-access */
    expect(
      container.querySelector('.cio-agent-recommendations-description')
    ).toBeNull();
    /* eslint-enable testing-library/no-container, testing-library/no-node-access */
  });

  it('should announce loading and done to screen readers', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading recommendations'
    );
    await screen.findByRole('heading', { name: 'Other ways to go' });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Recommendations loaded'
    );
  });

  it('should show add to cart only with onAddToCart, outside the product link, without tracking a product click', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { unmount } = render(<CioAgentRecommendations {...props} />);
    await screen.findByText('Madrid Big Buckle');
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
      products.madrid
    );
    // The button sits beside the product link, not inside it, so a click never reaches the link.
    expect(screen.getAllByRole('link')[0]).not.toContainElement(button);
    expect(onProductClick).not.toHaveBeenCalled();
    expect(tracker.trackRecommendationClick).not.toHaveBeenCalled();
  });

  it('should label the pod as AI picks, and hide the label when its translation is blank', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { unmount } = render(<CioAgentRecommendations {...props} />);
    await screen.findByText('Madrid Big Buckle');
    expect(screen.getByText('AI picks')).toBeInTheDocument();
    unmount();

    render(
      <CioAgentRecommendations
        {...props}
        translations={{ 'CioAgentRecommendations.badge': '' }}
      />
    );
    await screen.findByText('Madrid Big Buckle');
    expect(screen.queryByText('AI picks')).not.toBeInTheDocument();
  });

  it('should show prices in dollars, or as callbacks.formatPrice formats them', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { unmount } = render(<CioAgentRecommendations {...props} />);
    expect(await screen.findByText('$120.00')).toBeInTheDocument();
    unmount();

    render(
      <CioAgentRecommendations
        {...props}
        callbacks={{ formatPrice: (product) => `£${product.price}` }}
      />
    );
    expect(await screen.findByText('£120')).toBeInTheDocument();
  });

  it("should show the heading and item sets of a pod whose tiles all sit in its sets, and a set's tiles once tapped", async () => {
    const body = exampleBody();
    const response = body.item_results[0].response as { results: unknown[] };
    const event = body.item_set_lists[0] as { results: unknown[] };
    event.results = [...response.results, ...event.results];
    response.results = [];
    mockedFetch.mockResolvedValue(readPod(body));
    render(<CioAgentRecommendations {...props} />);

    expect(
      await screen.findByRole('heading', { name: 'Other ways to go' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Recommendation sets' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dressier' }));

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      [
        expect.stringContaining('Madrid Big Buckle'),
        expect.stringContaining('Gizeh Gold'),
      ]
    );
  });

  it('should render nothing when the pod has no products and no item sets', async () => {
    mockedFetch.mockResolvedValue({ ...pod, products: [], itemSets: [] });
    const { container } = render(<CioAgentRecommendations {...props} />);

    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('should render nothing when the body has no pod', async () => {
    mockedFetch.mockResolvedValue(null);
    const { container } = render(<CioAgentRecommendations {...props} />);

    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('should render nothing when the request fails, and warn why once without logging an error', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockedFetch.mockRejectedValue(
      new AgentInsightsRequestError(403, 'Key has no access', {
        code: 'forbidden',
        traceId: 'trace-9',
      })
    );
    const { container } = render(<CioAgentRecommendations {...props} />);

    await waitFor(() => expect(consoleWarn).toHaveBeenCalledTimes(1));
    expect(container).toBeEmptyDOMElement();
    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).toHaveBeenCalledWith(
      expect.stringMatching(
        new RegExp(`^\\[${componentName('agent-recommendations')}\\]`)
      ),
      expect.objectContaining({
        status: 403,
        code: 'forbidden',
        traceId: 'trace-9',
      })
    );
    consoleError.mockRestore();
    consoleWarn.mockRestore();
  });
});

describe('CioAgentRecommendations tracking', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
  });

  const arizona = {
    itemId: 'arizona-eva',
    itemName: 'Arizona EVA',
    variationId: 'arizona-eva-black',
  };

  it('should send one view per response, once the pod and a tile are in view, listing the tiles in view', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Other ways to go' });

    // Half the pod is on screen, but none of its tiles yet.
    setInView(true, []);
    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();

    setInView(true, [1]);
    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith({
      url: window.location.href,
      podId: 'pdp_alternatives',
      numResultsViewed: 1,
      resultCount: 3,
      items: [arizona],
      resultId: POD_RESULT_ID,
      seedItemIds: 'arizona-suede',
      section: 'Products',
    });

    // Scrolling away and back, or switching item sets, sends nothing more: it is the same response.
    setInView(false);
    setInView(true);
    fireEvent.click(screen.getByRole('button', { name: 'For water' }));
    setInView(true);
    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);
    expect(mockedFetch).toHaveBeenCalledTimes(1);
  });

  it('should watch the tiles of an item set picked before any tile was in view, and send one view for them', async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Other ways to go' });

    // The pod is on screen, but none of its tiles yet.
    setInView(true, []);
    fireEvent.click(screen.getByRole('button', { name: 'For water' }));
    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();

    setInView(true);

    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith(
      expect.objectContaining({
        numResultsViewed: 2,
        resultCount: 2,
        items: [arizona, { itemId: 'boston', itemName: 'Boston Suede' }],
        resultId: POD_RESULT_ID,
      })
    );
  });

  it("should list the selected item set's tiles in the view", async () => {
    mockedFetch.mockResolvedValueOnce(pod);
    render(<CioAgentRecommendations {...props} />);
    await screen.findByRole('heading', { name: 'Other ways to go' });

    fireEvent.click(screen.getByRole('button', { name: 'For water' }));
    setInView(true);

    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith(
      expect.objectContaining({
        numResultsViewed: 2,
        resultCount: 2,
        items: [arizona, { itemId: 'boston', itemName: 'Boston Suede' }],
        resultId: POD_RESULT_ID,
      })
    );
  });

  it("should send a click with the pod's result id, the tile's strategy and the 1-based position", async () => {
    mockedFetch.mockResolvedValue(pod);
    const onProductClick = vi.fn((event: React.MouseEvent) =>
      event.preventDefault()
    );
    render(
      <CioAgentRecommendations {...props} callbacks={{ onProductClick }} />
    );

    fireEvent.click(await screen.findByRole('link', { name: /Arizona EVA/ }));

    expect(tracker.trackRecommendationClick).toHaveBeenNthCalledWith(1, {
      ...arizona,
      podId: 'pdp_alternatives',
      strategyId: 'alternative_items',
      resultId: POD_RESULT_ID,
      resultCount: 3,
      resultPositionOnPage: 2,
      numResultsPerPage: 3,
      seedItemIds: 'arizona-suede',
      section: 'Products',
    });

    // A module-only tile carries the strategy the module gave it.
    fireEvent.click(screen.getByRole('button', { name: 'Dressier' }));
    fireEvent.click(screen.getByRole('link', { name: /Gizeh Gold/ }));
    expect(tracker.trackRecommendationClick).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        itemId: 'gizeh-gold',
        strategyId: 'module_generated',
        resultId: POD_RESULT_ID,
        resultCount: 2,
        resultPositionOnPage: 2,
      })
    );
    expect(onProductClick).toHaveBeenCalledTimes(2);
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

    fireEvent.click(
      await screen.findByRole('link', { name: /Madrid Big Buckle/ })
    );
    setInView(true);

    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();
    expect(tracker.trackRecommendationClick).not.toHaveBeenCalled();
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
      podId: 'pdp_alternatives',
      numResultsViewed: 0,
      resultCount: 0,
      seedItemIds: 'arizona-suede',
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
    await screen.findByRole('heading', { name: 'Other ways to go' });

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
    await screen.findByRole('heading', { name: 'Other ways to go' });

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
    await screen.findByRole('heading', { name: 'Other ways to go' });

    const warned = warn.mock.calls.some(([message]) =>
      String(message).includes('sendTrackingEvents off')
    );
    expect(warned).toBe(warns);
    warn.mockRestore();
  });
});
