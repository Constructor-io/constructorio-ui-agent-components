import type { SearchResponse } from '@constructor-io/constructorio-client-javascript';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import {
  controlledStream,
  end,
  itemResults,
  message,
  start,
  streamOf,
} from '@spec/__tests__/controlledStream';
import * as factories from '@spec/factory';

import CioAgentOverview from '@src/app/agent-overview';
import { streamAgentOverview } from '@src/app/agent-overview/agentOverviewClient';
import { AgentInsightsRequestError } from '@src/app/shared/services/agentInsightsClient';
import type { IAgentOverviewProps, IListingPageContext } from '@src/types';

vi.mock(
  '@src/app/agent-overview/agentOverviewClient',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    streamAgentOverview: vi.fn(),
  })
);

const mockedStream = vi.mocked(streamAgentOverview);

// Overrides replace the built props: fishery would merge a search response into the default one.
function renderOverview(overrides: Partial<IAgentOverviewProps> = {}) {
  const props = { ...factories.agentOverviewProps.build(), ...overrides };
  return render(<CioAgentOverview {...props} />);
}

// The DOM classes are public API (customers style against them), so tests find elements by class.
function find(container: HTMLElement, selector: string): Element | null {
  return container.querySelector(selector);
}

function findAll(container: HTMLElement, selector: string): Element[] {
  return [...container.querySelectorAll(selector)];
}

function root(container: HTMLElement): HTMLElement {
  return find(container, '.cio-agent-overview-root') as HTMLElement;
}

// Nothing visible: no card, and the always-mounted status message is silent.
function expectNothingShown(container: HTMLElement) {
  expect(find(container, '.cio-agent-overview-card')).toBeNull();
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
}

describe('CioAgentOverview', () => {
  afterEach(() => {
    mockedStream.mockReset();
  });

  it('should render nothing and send nothing for the control arm of an A/B test', () => {
    const { container } = renderOverview({ abTest: { isControl: true } });
    expect(container).toBeEmptyDOMElement();
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it('should keep its status message hidden without the stylesheet', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    renderOverview();
    const status = screen.getByRole('status');
    expect(status.style.position).toBe('absolute');
    expect(status.style.overflow).toBe('hidden');
  });

  it('should show the skeleton while loading', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    const { container } = renderOverview();
    expect(find(container, '.cio-agent-skeleton-answer')).toBeInTheDocument();
  });

  it("should hold the answer's place while loading, under the one AI label", () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    const { container } = renderOverview();
    expect(screen.getAllByText('AI Overview')).toHaveLength(1);
    expect(screen.queryByText('Finding products for you')).toBeNull();
    expect(
      find(container, '.cio-agent-skeleton-answer .cio-agent-skeleton-tile')
    ).toBeInTheDocument();
  });

  it('should show the badge and message as soon as the message arrives', async () => {
    const controlled = controlledStream();
    mockedStream.mockReturnValue(controlled.stream);
    const { container } = renderOverview();

    act(() => {
      controlled.push(start);
      controlled.push(message('A casual selection.'));
    });

    expect(await screen.findByText('A casual selection.')).toHaveClass(
      'cio-agent-overview-message'
    );
    expect(screen.getByText('AI Overview')).toHaveClass(
      'cio-agent-overview-badge'
    );
    // Products are still on their way: a carousel placeholder holds their place.
    expect(
      find(
        container,
        '.cio-agent-overview-section .cio-agent-skeleton-products'
      )
    ).toBeInTheDocument();
  });

  function chips() {
    const group = screen.getByRole('group', { name: 'Product categories' });
    return within(group)
      .getAllByRole('button')
      .map(
        (chip) =>
          `${chip.textContent}${chip.getAttribute('aria-pressed') === 'true' ? '*' : ''}`
      );
  }

  function productLinks() {
    return screen.getAllByRole('link').map((link) => link.getAttribute('href'));
  }

  function cardCategories(container: HTMLElement) {
    return findAll(container, '.cio-agent-overview-product').map(
      (card) =>
        find(card as HTMLElement, '.cio-agent-product-label')?.textContent
    );
  }

  it('should show a chip per category, the first selected, and only its products', async () => {
    mockedStream.mockReturnValue(
      streamOf(
        start,
        message('A routine for dry curls.'),
        itemResults('Shampoo', 's1', ['a', 'b']),
        itemResults('Conditioner', 's2', ['c', 'd']),
        end
      )
    );
    const { container } = renderOverview();
    await waitFor(() => expect(chips()).toEqual(['Shampoo*', 'Conditioner']));
    expect(productLinks()).toEqual(['/p/a', '/p/b']);
    expect(findAll(container, '.cio-agent-overview-products')).toHaveLength(1);
    expect(cardCategories(container)).toEqual(['Shampoo', 'Shampoo']);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    // Under the answer, over the products.
    const answer = find(container, '.cio-agent-overview-answer')!;
    const row = find(container, '.cio-agent-overview-categories')!;
    expect(
      answer.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      row.compareDocumentPosition(
        find(container, '.cio-agent-overview-products')!
      ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("should show a category's products when its chip is pressed", async () => {
    mockedStream.mockReturnValue(
      streamOf(
        start,
        itemResults('Shampoo', 's1', ['a', 'b']),
        itemResults('Conditioner', 's2', ['c', 'd']),
        end
      )
    );
    const { container } = renderOverview();
    fireEvent.click(await screen.findByRole('button', { name: 'Conditioner' }));
    expect(chips()).toEqual(['Shampoo', 'Conditioner*']);
    expect(productLinks()).toEqual(['/p/c', '/p/d']);
    expect(cardCategories(container)).toEqual(['Conditioner', 'Conditioner']);
  });

  it('should treat an answer with one category of several products, and others of one, as categories', async () => {
    mockedStream.mockReturnValue(
      streamOf(
        start,
        itemResults('Shampoo', 's1', ['a']),
        itemResults('Conditioner', 's2', ['b', 'c']),
        end
      )
    );
    renderOverview();
    await waitFor(() => expect(chips()).toEqual(['Shampoo*', 'Conditioner']));
    expect(productLinks()).toEqual(['/p/a']);
  });

  it('should show every product, each naming its category, for categories of one product each', async () => {
    mockedStream.mockReturnValue(
      streamOf(
        start,
        itemResults('Casual Shirt', 's1', ['Shirt']),
        itemResults('Casual Pants', 's2', ['Pants']),
        end
      )
    );
    const { container } = renderOverview();
    await waitFor(() =>
      expect(productLinks()).toEqual(['/p/Shirt', '/p/Pants'])
    );
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(cardCategories(container)).toEqual(['Casual Shirt', 'Casual Pants']);
  });

  it('should show no chips, and its name on each card, for a single category', async () => {
    mockedStream.mockReturnValue(
      streamOf(start, itemResults('Summer Shirts', 's1', ['a', 'b']), end)
    );
    const { container } = renderOverview();
    await waitFor(() => expect(productLinks()).toEqual(['/p/a', '/p/b']));
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(cardCategories(container)).toEqual([
      'Summer Shirts',
      'Summer Shirts',
    ]);
  });

  it('should show every product, without chips, when a category has no title', async () => {
    mockedStream.mockReturnValue(
      streamOf(
        start,
        itemResults('Shampoo', 's1', ['a']),
        itemResults('  ', 's2', ['b', 'c']),
        end
      )
    );
    const { container } = renderOverview();
    await waitFor(() =>
      expect(productLinks()).toEqual(['/p/a', '/p/b', '/p/c'])
    );
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(cardCategories(container)).toEqual([
      'Shampoo',
      undefined,
      undefined,
    ]);
  });

  it('should keep the first category on screen as more categories stream in', async () => {
    const controlled = controlledStream();
    mockedStream.mockReturnValue(controlled.stream);
    renderOverview();
    act(() => {
      controlled.push(start);
      controlled.push(itemResults('Shampoo', 's1', ['a', 'b']));
    });
    await waitFor(() => expect(productLinks()).toEqual(['/p/a', '/p/b']));
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    act(() => {
      controlled.push(itemResults('Conditioner', 's2', ['c']));
      controlled.push(end);
      controlled.finish();
    });
    await waitFor(() => expect(chips()).toEqual(['Shampoo*', 'Conditioner']));
    expect(productLinks()).toEqual(['/p/a', '/p/b']);
  });

  it('should start on the first category again for a new search', async () => {
    mockedStream.mockReturnValueOnce(
      streamOf(
        start,
        itemResults('Shampoo', 's1', ['a', 'b']),
        itemResults('Conditioner', 's2', ['c', 'd']),
        end
      )
    );
    const props = factories.agentOverviewProps.build();
    const { rerender } = render(<CioAgentOverview {...props} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Conditioner' }));
    expect(chips()).toEqual(['Shampoo', 'Conditioner*']);

    mockedStream.mockReturnValueOnce(
      streamOf(
        start,
        itemResults('Mask', 's3', ['e', 'f']),
        itemResults('Oil', 's4', ['g']),
        end
      )
    );
    const next = {
      ...props,
      searchResponse: factories.searchResponseFor('shampoo for dry hair'),
    };
    rerender(<CioAgentOverview {...next} />);
    await waitFor(() => expect(chips()).toEqual(['Mask*', 'Oil']));
    expect(productLinks()).toEqual(['/p/e', '/p/f']);
  });

  it("should hold the chips' place while the answer and products load", async () => {
    const controlled = controlledStream();
    mockedStream.mockReturnValue(controlled.stream);
    const { container } = renderOverview();
    expect(
      find(container, '.cio-agent-skeleton-answer .cio-agent-skeleton-chips')
    ).toBeInTheDocument();
    act(() => {
      controlled.push(start);
      controlled.push(message('A routine for dry curls.'));
    });
    await screen.findByText('A routine for dry curls.');
    expect(find(container, '.cio-agent-skeleton-chips')).toBeInTheDocument();
  });

  // jsdom has no layout: give the answer a two-line box, and content that fits it or runs past it.
  // Expanded, the box grows to fit its content.
  function mockAnswerHeights(content: number) {
    const box = 42;
    const spies = [
      vi
        .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
        .mockReturnValue(content),
      vi
        .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
        .mockImplementation(function height(this: HTMLElement) {
          return this.hasAttribute('data-expanded') ? content : box;
        }),
    ];
    return () => spies.forEach((spy) => spy.mockRestore());
  }

  it('should not offer "Show more" while the answer fits in two lines', async () => {
    const restore = mockAnswerHeights(42);
    mockedStream.mockReturnValue(
      streamOf(
        start,
        message('Casual looks.'),
        itemResults('Casual Shirt', 's1', ['Shirt']),
        end
      )
    );
    const { container } = renderOverview();
    await screen.findByText('Casual looks.');
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
    expect(find(container, '.cio-agent-overview-answer')).toBeInTheDocument();
    restore();
  });

  it('should offer "Show more" when the answer runs past two lines, and expand and collapse it', async () => {
    const restore = mockAnswerHeights(120);
    mockedStream.mockReturnValue(
      streamOf(
        start,
        message('A long answer.'),
        itemResults('Casual Shirt', 's1', ['Shirt']),
        end
      )
    );
    const { container } = renderOverview();
    const more = await screen.findByRole('button', { name: 'Show more' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    const answer = find(container, '.cio-agent-overview-answer');
    expect(more).toHaveAttribute('aria-controls', answer?.id);

    more.focus();
    fireEvent.click(more);
    const less = screen.getByRole('button', { name: 'Show less' });
    expect(less).toHaveAttribute('aria-expanded', 'true');

    // Collapsing keeps the same button, so keyboard focus stays on it.
    fireEvent.click(less);
    expect(screen.getByRole('button', { name: 'Show more' })).toBe(more);
    expect(more).toHaveFocus();
    restore();
  });

  it('should show the loading state inside the overview card with its badge', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    const { container } = renderOverview();
    const card = find(
      container,
      '.cio-agent-overview-section.cio-agent-overview-card'
    );
    expect(card).toContainElement(screen.getByText('AI Overview'));
    expect(
      find(container, '.cio-agent-overview-section .cio-agent-skeleton-answer')
    ).toBeInTheDocument();
  });

  it('should take the badge text from translations', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    renderOverview({
      translations: { 'CioAgentOverview.badge': 'AI summary' },
    });
    expect(screen.getByText('AI summary')).toBeInTheDocument();
  });

  it('should render nothing, without throwing, when searchResponse is not an object', () => {
    const { container } = renderOverview({
      searchResponse: 'oops' as never,
    });
    expectNothingShown(container);
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it('should render products that share a URL as separate cards', async () => {
    const shared = itemResults('Shirts', 's1', ['Shirt', 'Shirt']);
    mockedStream.mockReturnValue(streamOf(start, shared, end));
    renderOverview();
    await waitFor(() => expect(screen.getAllByRole('link')).toHaveLength(2));
  });

  it('should leave out the badge when its translation is blank', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    const { container } = renderOverview({
      translations: { 'CioAgentOverview.badge': '' },
    });
    expect(find(container, '.cio-agent-overview-badge')).toBeNull();
  });

  it('should mark the card busy until the overview has finished', async () => {
    const controlled = controlledStream();
    mockedStream.mockReturnValue(controlled.stream);
    const { container } = renderOverview();
    const card = () => find(container, '.cio-agent-overview-card');
    expect(card()).toHaveAttribute('aria-busy', 'true');

    act(() => {
      controlled.push(start);
      controlled.push(itemResults('A', 's1', ['a']));
      controlled.push(end);
    });
    await waitFor(() => expect(card()).toHaveAttribute('aria-busy', 'false'));
  });

  it('should show a text-only answer without a product row or its placeholder', async () => {
    mockedStream.mockReturnValue(
      streamOf(start, message('Look for a gentle cleanser.'), end)
    );
    const { container } = renderOverview();
    const text = await screen.findByText('Look for a gentle cleanser.');
    await waitFor(() =>
      expect(find(container, '.cio-agent-overview-card')).toHaveAttribute(
        'aria-busy',
        'false'
      )
    );
    expect(find(container, '.cio-agent-overview-products')).toBeNull();
    expect(find(container, '.cio-agent-skeleton-products')).toBeNull();
    expect(find(container, '.cio-agent-overview-answer')).toHaveAttribute(
      'data-text-only',
      'true'
    );
    expect(text).toHaveClass('cio-agent-overview-message');
  });

  it('should keep the product placeholder while a text answer streams', async () => {
    const controlled = controlledStream();
    mockedStream.mockReturnValue(controlled.stream);
    const { container } = renderOverview();
    act(() => {
      controlled.push(start);
      controlled.push(message('Look for a gentle cleanser.'));
    });
    await screen.findByText('Look for a gentle cleanser.');
    expect(find(container, '.cio-agent-skeleton-products')).not.toBeNull();
    expect(find(container, '.cio-agent-overview-answer')).not.toHaveAttribute(
      'data-text-only'
    );
  });

  it('should split the message into paragraphs', async () => {
    mockedStream.mockReturnValue(
      streamOf(
        start,
        message('One.'),
        message('Two.'),
        itemResults('A', 's1', ['a']),
        end
      )
    );
    renderOverview();
    expect(await screen.findByText('One.')).toBeInTheDocument();
    expect(screen.getByText('Two.')).toHaveClass('cio-agent-overview-message');
  });

  it('should render nothing for no-overview', async () => {
    const onNoOverview = vi.fn();
    mockedStream.mockReturnValue(streamOf());
    mockedStream.mockImplementation(() => {
      const c = controlledStream();
      c.fail(new AgentInsightsRequestError(204, 'no content'));
      return c.stream;
    });
    const { container } = renderOverview({ callbacks: { onNoOverview } });

    await waitFor(() => expect(onNoOverview).toHaveBeenCalled());
    expectNothingShown(container);
  });

  it('should keep products already shown when a server_error follows, without onError', async () => {
    const onError = vi.fn();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const controlled = controlledStream();
    mockedStream.mockReturnValue(controlled.stream);
    const { container } = renderOverview({ callbacks: { onError } });
    act(() => {
      controlled.push(start);
      controlled.push(itemResults('A', 's1', ['a']));
    });
    await screen.findByRole('link');

    act(() => {
      controlled.push({
        type: 'server_error',
        resultId: 'r1',
        statusCode: 500,
        message: 'boom',
      });
      controlled.push(end);
    });
    await waitFor(() =>
      expect(console.warn).toHaveBeenCalledWith(expect.any(String), {
        resultId: 'r1',
      })
    );
    expect(onError).not.toHaveBeenCalled();
    expect(find(container, '.cio-agent-overview-card')).not.toBeNull();
    expect(screen.getByRole('link')).toBeInTheDocument();
    vi.mocked(console.warn).mockRestore();
  });

  it('should render nothing for an error', async () => {
    const onError = vi.fn();
    mockedStream.mockImplementation(() => {
      const c = controlledStream();
      c.fail(new AgentInsightsRequestError(503, 'down'));
      return c.stream;
    });
    const { container } = renderOverview({ callbacks: { onError } });

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expectNothingShown(container);
  });

  it('should render nothing, and make no request, when the promise names no search term', () => {
    const { container } = renderOverview({
      searchResponse: factories.searchResponseFor({ page_type: 'plp' }),
    });
    expectNothingShown(container);
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it("should pass the product's section to onProductClick", async () => {
    const onProductClick = vi.fn((event: React.MouseEvent) =>
      event.preventDefault()
    );
    mockedStream.mockReturnValue(
      streamOf(
        start,
        itemResults('Casual Shirt', 's1', ['Shirt']),
        itemResults('Casual Pants', 's2', ['Pants']),
        end
      )
    );
    const { container } = renderOverview({ callbacks: { onProductClick } });

    await waitFor(() =>
      expect(
        find(container, '.cio-agent-overview-products a[href="/p/Pants"]')
      ).toBeInTheDocument()
    );
    fireEvent.click(
      find(container, '.cio-agent-overview-products a[href="/p/Pants"]')!
    );

    expect(onProductClick).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ itemName: 'Pants' }),
      expect.objectContaining({ title: 'Casual Pants', searchResultId: 's2' })
    );
  });

  it("should show add to cart only with onAddToCart, with the product's section, outside the link", async () => {
    mockedStream.mockReturnValue(
      streamOf(
        start,
        itemResults('Casual Shirt', 's1', ['Shirt']),
        itemResults('Casual Pants', 's2', ['Pants']),
        end
      )
    );
    const { unmount } = renderOverview();
    await screen.findByText('Shirt');
    expect(
      screen.queryByRole('button', { name: 'Add to cart' })
    ).not.toBeInTheDocument();
    unmount();

    mockedStream.mockReturnValue(
      streamOf(
        start,
        itemResults('Casual Shirt', 's1', ['Shirt']),
        itemResults('Casual Pants', 's2', ['Pants']),
        end
      )
    );
    const onAddToCart = vi.fn();
    const onProductClick = vi.fn();
    renderOverview({ callbacks: { onAddToCart, onProductClick } });
    await screen.findByText('Pants');
    const buttons = screen.getAllByRole('button', { name: 'Add to cart' });
    // Every button has the same name; its product's name tells them apart.
    expect(buttons[1]).toHaveAccessibleDescription('Pants');
    fireEvent.click(buttons[1]);

    expect(onAddToCart).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ itemName: 'Pants' }),
      expect.objectContaining({ title: 'Casual Pants', searchResultId: 's2' })
    );
    expect(screen.getAllByRole('link')[0]).not.toContainElement(buttons[0]);
    expect(onProductClick).not.toHaveBeenCalled();
  });

  it('should show prices in dollars, or as callbacks.formatPrice formats them', async () => {
    mockedStream.mockReturnValue(
      streamOf(start, itemResults('A', 's1', ['Shirt']), end)
    );
    const { container, unmount } = renderOverview();
    await screen.findByText('Shirt');
    const price = find(container, '.cio-agent-product-price')!;
    expect(price).toHaveTextContent('$10.00');
    unmount();

    mockedStream.mockReturnValue(
      streamOf(start, itemResults('A', 's1', ['Shirt']), end)
    );
    renderOverview({
      callbacks: { formatPrice: (product) => `£${product.price}` },
    });
    await screen.findByText('Shirt');
    expect(screen.getByText(/^£/)).toHaveClass('cio-agent-product-price');
  });

  it('should use getProductUrl for card links', async () => {
    mockedStream.mockReturnValue(
      streamOf(start, itemResults('A', 's1', ['Shirt']), end)
    );
    const { container } = renderOverview({
      callbacks: { getProductUrl: (product) => `/custom/${product.itemName}` },
    });
    await waitFor(() =>
      expect(find(container, 'a[href="/custom/Shirt"]')).toBeInTheDocument()
    );
  });

  it('should apply theme variables to the root', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    const { container } = renderOverview({
      theme: { primaryColor: '#123456' },
    });
    expect(root(container).style.getPropertyValue('--cio-color-primary')).toBe(
      '#123456'
    );
  });

  describe('with the search response', () => {
    const searched = () =>
      mockedStream.mock.calls.map(([, pageContext]) => pageContext);
    const show = (searchResponse: IAgentOverviewProps['searchResponse']) => ({
      ...factories.agentOverviewProps.build(),
      searchResponse,
    });

    it("should take the JS client's search response as it comes", () => {
      mockedStream.mockReturnValue(controlledStream().stream);
      // Typed as getSearchResults returns it: the type check fails if a site would need a cast.
      const searchResponse =
        factories.searchResponseFor() as unknown as SearchResponse;
      render(<CioAgentOverview {...show(searchResponse)} />);
      expect(mockedStream).toHaveBeenCalledTimes(1);
    });

    it('should request the overview for the search and filters its promise names', () => {
      mockedStream.mockReturnValue(controlledStream().stream);
      const promised: IListingPageContext = {
        page_type: 'plp',
        search_term: 'comfortable shoes for standing all day',
        filters: { color: ['Black'] },
      };
      const { container } = render(
        <CioAgentOverview
          {...show(
            factories.searchResponseWith(
              factories.overviewPromise('other', 'search_other'),
              factories.overviewPromise(promised)
            )
          )}
        />
      );
      expect(searched()).toEqual([promised]);
      expect(find(container, '.cio-agent-overview-card')).not.toBeNull();
    });

    it.each([
      ['without a search response', undefined],
      ['for a null search response', null],
      ['for a response without agentic promises', { response: {} }],
      [
        'for a response whose promises are null',
        { response: { agentic_promises: null } },
      ],
      ['for a response with no promises', factories.searchResponseWith()],
      [
        "for a response with another pod's promise only",
        factories.searchResponseWith(
          factories.overviewPromise(undefined, 'search_other')
        ),
      ],
    ])(
      'should render nothing, and make no request, %s',
      (_, searchResponse) => {
        const { container } = render(
          <CioAgentOverview {...show(searchResponse)} />
        );
        expect(find(container, '.cio-agent-overview-card')).toBeNull();
        expect(mockedStream).not.toHaveBeenCalled();
      }
    );

    it('should keep the overview, without a new request, for a new response with the same promise', async () => {
      mockedStream.mockReturnValue(
        streamOf(start, message('Comfy picks.'), end)
      );
      const props = show(factories.searchResponseFor('buy shoes'));
      const { container, rerender } = render(<CioAgentOverview {...props} />);
      await screen.findByText('Comfy picks.');
      // A sort or a second page: a new response, whose promise names the same search.
      rerender(
        <CioAgentOverview
          {...props}
          searchResponse={factories.searchResponseFor('buy shoes')}
        />
      );
      expect(mockedStream).toHaveBeenCalledTimes(1);
      expect(find(container, '.cio-agent-overview-card')).not.toBeNull();
    });

    it('should keep the overview while the next response loads', async () => {
      mockedStream.mockReturnValue(
        streamOf(start, message('Comfy picks.'), end)
      );
      const props = show(factories.searchResponseFor('buy shoes'));
      const { rerender } = render(<CioAgentOverview {...props} />);
      await screen.findByText('Comfy picks.');
      rerender(<CioAgentOverview {...props} searchResponse={null} />);
      expect(screen.getByText('Comfy picks.')).toBeInTheDocument();
      rerender(<CioAgentOverview {...props} searchResponse={undefined} />);
      expect(screen.getByText('Comfy picks.')).toBeInTheDocument();
      expect(mockedStream).toHaveBeenCalledTimes(1);
    });

    it('should keep streaming while the next response loads', async () => {
      const controlled = controlledStream();
      mockedStream.mockReturnValue(controlled.stream);
      const props = show(factories.searchResponseFor('buy shoes'));
      const { rerender } = render(<CioAgentOverview {...props} />);
      rerender(<CioAgentOverview {...props} searchResponse={null} />);
      act(() => {
        controlled.push(start);
        controlled.push(message('Still here.'));
        controlled.push(end);
      });
      expect(await screen.findByText('Still here.')).toBeInTheDocument();
      expect(mockedStream).toHaveBeenCalledTimes(1);
    });

    it('should clear the overview for a response without the promise', async () => {
      mockedStream.mockReturnValue(
        streamOf(start, message('Comfy picks.'), end)
      );
      const props = show(factories.searchResponseFor('buy shoes'));
      const { container, rerender } = render(<CioAgentOverview {...props} />);
      await screen.findByText('Comfy picks.');
      rerender(
        <CioAgentOverview
          {...props}
          searchResponse={factories.searchResponseWith()}
        />
      );
      expectNothingShown(container);
      expect(mockedStream).toHaveBeenCalledTimes(1);
    });

    it("should request a new overview for a new search's promise", () => {
      mockedStream.mockReturnValue(controlledStream().stream);
      const props = show(factories.searchResponseFor('buy shoes'));
      const { rerender } = render(<CioAgentOverview {...props} />);
      rerender(
        <CioAgentOverview
          {...props}
          searchResponse={factories.searchResponseFor('buy boots')}
        />
      );
      expect(searched().map((search) => search.search_term)).toEqual([
        'buy shoes',
        'buy boots',
      ]);
    });
  });
});
