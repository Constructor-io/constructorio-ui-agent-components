import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import { PLACEHOLDER_STRATEGY_ID } from '@src/app/hooks/useRecommendationsTracking';
import CioAgentRecommendations from '@src/app/recommendations';
import {
  createRecommendationsClient,
  fetchRecommendations,
} from '@src/app/services/agentRecommendationsClient';

const { tracker } = vi.hoisted(() => ({
  tracker: {
    trackRecommendationView: vi.fn(),
    trackRecommendationClick: vi.fn(),
  },
}));

vi.mock('@src/app/services/agentRecommendationsClient', () => ({
  fetchRecommendations: vi.fn(),
  createRecommendationsClient: vi.fn(() => ({ tracker })),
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

  /** A tile's position in `products`, or `null` for the pod's root. */
  private tileIndex(element: Element): number | null {
    const own = element.getAttribute('data-cio-agent-recommendations-tile');
    if (own !== null) return Number(own);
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

  it('should show a skeleton, then the title, products and options', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(<CioAgentRecommendations {...props} />);

    expect(screen.getByText('Thinking')).toBeInTheDocument();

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
    expect(mockedFetch).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        shopperInput: 'Slim cardholders',
        threadId: 'thread-1',
      }),
      expect.any(AbortSignal)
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

  it('should show the color, and a sale price beside the struck-through full price', async () => {
    mockedFetch.mockResolvedValue({
      ...pod,
      products: [
        { ...pod.products[0], price: 12, fullPrice: 15, color: 'Black' },
      ],
    });
    render(<CioAgentRecommendations {...props} />);

    expect(await screen.findByText('Black')).toBeInTheDocument();
    const card = screen.getByRole('link');
    expect(card).toHaveAttribute('data-on-sale', 'true');
    expect(card).toHaveTextContent('12.00');
    expect(card).toHaveTextContent('15.00');
  });

  it('should show add to cart only with onAddToCart, without navigating or tracking a product click', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { unmount } = render(<CioAgentRecommendations {...props} />);
    await screen.findByText('Card Holder');
    expect(
      screen.queryByRole('button', { name: 'Add to bag' })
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
      name: 'Add to bag',
    });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    fireEvent(button, click);

    expect(onAddToCart).toHaveBeenCalledWith(
      expect.anything(),
      pod.products[0]
    );
    expect(click.defaultPrevented).toBe(true);
    expect(onProductClick).not.toHaveBeenCalled();
    expect(tracker.trackRecommendationClick).not.toHaveBeenCalled();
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

describe('CioAgentRecommendations component overrides', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
  });

  it('should render children in place of the pod, with the pod state', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(
      <CioAgentRecommendations {...props}>
        {({ title, products, isLoading }) =>
          isLoading ? null : (
            <p>
              {title}: {products.length} products
            </p>
          )
        }
      </CioAgentRecommendations>
    );

    expect(
      await screen.findByText('Everyday Carry: 2 products')
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('should prefer children over componentOverrides.reactNode', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(
      <CioAgentRecommendations
        {...props}
        componentOverrides={{ reactNode: <p>From overrides</p> }}
      >
        <p>From children</p>
      </CioAgentRecommendations>
    );

    expect(await screen.findByText('From children')).toBeInTheDocument();
    expect(screen.queryByText('From overrides')).not.toBeInTheDocument();
  });

  it('should still render a root override when the pod has no products', async () => {
    mockedFetch.mockRejectedValue(new Error('status 400'));
    render(
      <CioAgentRecommendations
        {...props}
        componentOverrides={{
          reactNode: ({ error }) => <p>Failed: {String(error)}</p>,
        }}
      />
    );

    expect(await screen.findByText('Failed: status 400')).toBeInTheDocument();
  });

  it('should override the title, product cards and loading state', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(
      <CioAgentRecommendations
        {...props}
        componentOverrides={{
          loading: { reactNode: <p>Finding picks</p> },
          title: { reactNode: ({ title }) => <h3>Custom {title}</h3> },
          productCard: {
            reactNode: ({ product, index }) => (
              <span>
                {index + 1}. {product.itemName}
              </span>
            ),
          },
        }}
      />
    );

    expect(screen.getByText('Finding picks')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Custom Everyday Carry' })
    ).toBeInTheDocument();
    expect(screen.getByText('1. Card Holder')).toBeInTheDocument();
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
    setInView(true);

    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();
    expect(tracker.trackRecommendationClick).not.toHaveBeenCalled();
  });

  it('should hand a productCard override the click tracking, and still find its tiles', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(
      <CioAgentRecommendations
        {...props}
        componentOverrides={{
          productCard: {
            reactNode: ({ product, trackClick }) => (
              <button type="button" onClick={trackClick}>
                Open {product.itemName}
              </button>
            ),
          },
        }}
      />
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Open Card Holder' })
    );
    setInView(true, [1]);

    expect(tracker.trackRecommendationClick).toHaveBeenCalledWith(
      expect.objectContaining({ itemId: '127684', resultPositionOnPage: 1 })
    );
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith(
      expect.objectContaining({
        numResultsViewed: 1,
        items: [{ itemId: '127685', itemName: 'Key Ring' }],
      })
    );
  });

  it("should track a root override's own product elements through getProductProps", async () => {
    mockedFetch.mockResolvedValue(pod);
    const onClick = vi.fn();
    render(
      <CioAgentRecommendations {...props}>
        {({ title, products, getProductProps }) => (
          <div>
            <h2>{title}</h2>
            {products.map((product, index) => (
              <button
                key={product.url}
                type="button"
                {...getProductProps(product, index, { onClick })}
              >
                {product.itemName}
              </button>
            ))}
          </div>
        )}
      </CioAgentRecommendations>
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Key Ring' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(tracker.trackRecommendationClick).toHaveBeenCalledWith(
      expect.objectContaining({ itemId: '127685', resultPositionOnPage: 2 })
    );

    // The pod alone is not enough: a product must be in view too.
    setInView(true, []);
    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();

    setInView(true, [1]);
    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith(
      expect.objectContaining({
        numResultsViewed: 1,
        items: [{ itemId: '127685', itemName: 'Key Ring' }],
      })
    );
  });

  it('should send a view listing every product when custom markup marks no products', async () => {
    mockedFetch.mockResolvedValue(pod);
    render(
      <CioAgentRecommendations {...props}>
        {({ title }) => <h2>{title}</h2>}
      </CioAgentRecommendations>
    );
    await screen.findByRole('heading', { name: 'Everyday Carry' });

    setInView(true);

    expect(tracker.trackRecommendationView).toHaveBeenCalledTimes(1);
    expect(tracker.trackRecommendationView).toHaveBeenCalledWith(
      expect.objectContaining({ numResultsViewed: 2 })
    );
  });
});

describe('CioAgentRecommendations A/B tests', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    resetTracking();
    vi.mocked(createRecommendationsClient).mockClear();
  });

  it('should render a tracking-only placeholder for the control arm, with no request', () => {
    render(
      <CioAgentRecommendations
        {...props}
        abTest={{ isControl: true }}
        componentOverrides={{ reactNode: <p>Override</p> }}
      />
    );

    const placeholder = screen.getByTestId(
      'cio-agent-recommendations-control-placeholder'
    );
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText('Override')).not.toBeInTheDocument();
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

    expect(createRecommendationsClient).toHaveBeenCalledWith({
      apiKey: 'key_test',
      cioJsClient: undefined,
      testCells: { constructorio: 'cell_a' },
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
