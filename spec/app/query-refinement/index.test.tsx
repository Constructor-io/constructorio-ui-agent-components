/* eslint-disable testing-library/no-node-access, testing-library/no-container --
   the DOM classes are public API (customers style against them), so tests find elements by class */
import { useState } from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { controlledStream, streamOf } from '@spec/__tests__/controlledStream';
import {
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

import CioQueryRefinement from '@src/app/query-refinement';
import { streamQueryRefinement } from '@src/app/query-refinement/queryRefinementClient';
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

const client = factories.hostClient();

/** The n-th turn as the API receives it. */
function bodyOf(n: number): {
  shopper_input?: string;
  page_context: IListingPageContext;
} {
  const [, turn] = mockedStream.mock.calls[n];
  const shopperInput = turn.shopperInput?.trim();
  return {
    ...(shopperInput && { shopper_input: shopperInput }),
    page_context: turn.pageContext,
  };
}

function renderRefinement(props: Partial<IQueryRefinementProps> = {}) {
  const onListingChange = vi.fn();
  const view = render(
    <CioQueryRefinement
      cioJsClient={client}
      pageContext={sneakers}
      callbacks={{ onListingChange }}
      {...props}
    />
  );
  return { ...view, onListingChange };
}

const status = (container: HTMLElement) =>
  container.querySelector('[role="status"]')?.textContent;

describe('CioQueryRefinement', () => {
  afterEach(() => {
    mockedStream.mockReset();
  });

  it('should render nothing and send nothing for the control arm of an A/B test', () => {
    const { container } = renderRefinement({ abTest: { isControl: true } });
    expect(container).toBeEmptyDOMElement();
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it('should render the guide example: summary, active filters with the new ones marked, and chips', async () => {
    mockedStream.mockReturnValue(streamOf(...refinedTurn()));
    const { container, onListingChange } = renderRefinement();

    await screen.findByText(
      'White sneakers for men under 1000, from Nike, Adidas and more.'
    );
    expect(screen.getByText('Refined by AI')).toBeInTheDocument();

    const filters = [
      ...container.querySelectorAll('.cio-query-refinement-filter'),
    ];
    expect(filters.map((f) => f.textContent)).toEqual([
      'men',
      'white',
      '$0–$1,000',
    ]);
    expect(
      filters.map((f) =>
        f.classList.contains('cio-query-refinement-filter-added')
      )
    ).toEqual([false, true, true]);
    expect(
      screen.getByRole('list', { name: 'Active filters' })
    ).toBeInTheDocument();

    const chips = screen.getByRole('group', { name: 'Any brand in mind?' });
    expect(
      [...chips.querySelectorAll('button')].map((b) => b.textContent)
    ).toEqual(['Nike', 'Adidas', 'New Balance', 'Something else']);
    // The shopper's own words wait behind "Something else" while there are chips to lead with.
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    // Each active filter the shopper may change can be taken off.
    expect(
      screen
        .getAllByRole('button', { name: /^Remove / })
        .map((b) => b.ariaLabel)
    ).toEqual(['Remove men', 'Remove white', 'Remove $0–$1,000']);
    // The sparkle marks the AI label only, not the chips.
    expect(chips.querySelector('svg')).toBeNull();
    // A turn the page started shows the listing; it never reports one back.
    expect(onListingChange).not.toHaveBeenCalled();
  });

  it("should send the shopper's words from the box Something else opens, by button or Enter", async () => {
    const user = userEvent.setup();
    mockedStream.mockImplementation(() => streamOf(...refinedTurn()));
    renderRefinement();

    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    const input = screen.getByRole('textbox', { name: 'Refine these results' });
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute(
      'placeholder',
      'Try "for summer" or "in blue"'
    );
    // The chips stay, so the shopper can still tap one instead.
    expect(screen.getByRole('button', { name: 'Nike' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Something else' })
    ).not.toBeInTheDocument();
    await user.type(input, 'white ones under 1000');
    await user.click(screen.getByRole('button', { name: 'Refine' }));
    expect(bodyOf(1).shopper_input).toBe('white ones under 1000');

    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    // The refinement went through, so the box opens empty rather than with words already applied.
    expect(screen.getByRole('textbox')).toHaveValue('');
    await user.type(screen.getByRole('textbox'), 'black ones{Enter}');
    expect(bodyOf(2).shopper_input).toBe('black ones');
  });

  it('should drop unsent words once the shopper taps a chip or the site changes the listing', async () => {
    const user = userEvent.setup();
    mockedStream.mockImplementation(() => streamOf(...refinedTurn()));
    const { rerender } = renderRefinement();

    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    await user.type(screen.getByRole('textbox'), 'white ones');
    await user.click(screen.getByRole('button', { name: 'Nike' }));
    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    expect(screen.getByRole('textbox')).toHaveValue('');

    await user.type(screen.getByRole('textbox'), 'black ones');
    rerender(
      <CioQueryRefinement
        cioJsClient={client}
        pageContext={{ ...sneakers, search_term: 'boots' }}
      />
    );
    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('should close the box and return focus to Something else', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValue(streamOf(...refinedTurn()));
    renderRefinement();

    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Something else' })
    ).toHaveFocus();
    expect(mockedStream).toHaveBeenCalledTimes(1);
  });

  it('should close the box with Esc', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValue(streamOf(...refinedTurn()));
    renderRefinement();

    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Something else' })
    ).toHaveFocus();
  });

  it('should close the box when the site changes the listing', async () => {
    const user = userEvent.setup();
    mockedStream.mockImplementation(() => streamOf(...refinedTurn()));
    const { rerender } = renderRefinement();

    await user.click(
      await screen.findByRole('button', { name: 'Something else' })
    );
    rerender(
      <CioQueryRefinement
        cioJsClient={client}
        pageContext={{ ...sneakers, search_term: 'boots' }}
      />
    );
    expect(
      await screen.findByRole('button', { name: 'Something else' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('should reach and apply a chip with the keyboard, sending no shopper input', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    renderRefinement();
    await screen.findByRole('button', { name: 'Nike' });
    mockedStream.mockReturnValue(controlledStream().stream);

    screen.getByRole('button', { name: 'Remove $0–$1,000' }).focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Nike' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(bodyOf(1)).not.toHaveProperty('shopper_input');
  });

  it('should move focus to the answer after a chip tap, as the chips go', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    const { container } = renderRefinement();
    const nike = await screen.findByRole('button', { name: 'Nike' });
    mockedStream.mockReturnValue(controlledStream().stream);
    await user.click(nike);
    expect(
      container.querySelector('.cio-query-refinement-answer')
    ).toHaveFocus();
  });

  it('should take a filter off as a turn of its own, with no shopper input', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    // The site shows the refined listing, so its filters are the ones on screen.
    const { container } = renderRefinement({ pageContext: refinedSneakers });
    const remove = await screen.findByRole('button', { name: 'Remove white' });
    mockedStream.mockReturnValue(controlledStream().stream);

    await user.click(remove);
    const body = bodyOf(1) as unknown as {
      shopper_input?: string;
      page_context: { filters: { name: string }[] };
    };
    expect(body).not.toHaveProperty('shopper_input');
    expect(body.page_context.filters.map((f) => f.name)).toEqual([
      'facet_gender',
      'price',
    ]);
    expect(screen.getByText('Refining with AI')).toBeInTheDocument();
    // No filter can be taken off while the turn runs.
    expect(
      screen.queryByRole('button', { name: /^Remove / })
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('.cio-query-refinement-answer')
    ).toHaveFocus();
  });

  it("should not offer to remove a fixed filter, which is the site's", async () => {
    mockedStream.mockReturnValue(
      streamOf(
        qrStart,
        qrMessage('Sneakers, never from X.'),
        qrItemResults({
          ...sneakers,
          filters: [
            { name: 'facet_gender', value: ['men'] },
            { name: 'brand', value: ['X'], match_type: 'none' },
          ],
        }),
        qrEnd
      )
    );
    renderRefinement();
    await screen.findByText('Sneakers, never from X.');
    expect(
      screen
        .getAllByRole('button', { name: /^Remove / })
        .map((b) => b.ariaLabel)
    ).toEqual(['Remove men']);
  });

  it('should apply a chip with Space', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    renderRefinement();
    const adidas = await screen.findByRole('button', { name: 'Adidas' });
    mockedStream.mockReturnValue(controlledStream().stream);
    adidas.focus();
    await user.keyboard(' ');
    expect(mockedStream).toHaveBeenCalledTimes(2);
    expect(bodyOf(1)).not.toHaveProperty('shopper_input');
  });

  it('should show only the summary when there is nothing to refine', async () => {
    mockedStream.mockReturnValue(
      streamOf(qrStart, qrMessage('These are all the same style.'), qrEnd)
    );
    const { container } = renderRefinement();
    await screen.findByText('These are all the same style.');
    // The page's opening turn summarizes; nothing was refined yet.
    expect(screen.getByText('AI summary')).toBeInTheDocument();
    expect(screen.queryByText('Refined by AI')).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(container.querySelector('.cio-query-refinement-filters')).toBeNull();
    // With no chips to lead with, the box for the shopper's own words shows at once, with no close.
    expect(
      screen.getByRole('textbox', { name: 'Refine these results' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Close' })
    ).not.toBeInTheDocument();
  });

  it('should show the summary and chips when nothing matches, and keep the listing', async () => {
    mockedStream.mockReturnValue(
      streamOf(
        qrStart,
        qrMessage('There is no size 52.'),
        qrItemResults(sneakers),
        {
          type: 'follow_up_refinement',
          resultId: 'r1',
          question: 'Which size?',
          choices: [
            { label: '44', filter: { name: 'size', value: ['44'] } },
            { label: '45', filter: { name: 'size', value: ['45'] } },
          ],
        },
        qrEnd
      )
    );
    const { onListingChange } = renderRefinement();
    await screen.findByText('There is no size 52.');
    expect(
      screen.getByRole('group', { name: 'Which size?' })
    ).toBeInTheDocument();
    expect(onListingChange).not.toHaveBeenCalled();
  });

  it('should show nothing but the refine box when a turn the page started fails', async () => {
    mockedStream.mockReturnValue(
      // eslint-disable-next-line require-yield
      (async function* () {
        await Promise.resolve();
        throw new AgentInsightsRequestError(500, 'down');
      })()
    );
    const onError = vi.fn();
    const { container } = renderRefinement({ callbacks: { onError } });
    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(container.querySelector('.cio-query-refinement-answer')).toBeNull();
    expect(status(container)).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('textbox')).toBeInTheDocument();

    // An empty box sends nothing, so there is still no refinement of the shopper's to fail.
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refine' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(mockedStream).toHaveBeenCalledTimes(1);
  });

  it("should still report the shopper's failed refinement when the site re-renders with an equal listing written inline", async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrMessage('All sneakers.'), qrEnd)
    );
    // A site whose onError sets state, and which writes its pageContext inline: each render passes
    // a new object for the same listing.
    function Site() {
      const [, setFailures] = useState(0);
      return (
        <CioQueryRefinement
          cioJsClient={client}
          pageContext={{ ...sneakers }}
          callbacks={{
            onListingChange: vi.fn(),
            onError: () => setFailures((n) => n + 1),
          }}
        />
      );
    }
    render(<Site />);
    await screen.findByText('All sneakers.');
    mockedStream.mockReturnValue(
      // eslint-disable-next-line require-yield
      (async function* () {
        await Promise.resolve();
        throw new AgentInsightsRequestError(500, 'down');
      })()
    );

    await user.type(screen.getByRole('textbox'), 'white ones{Enter}');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it("should label the shopper's refinement while it runs", async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrMessage('All sneakers.'), qrEnd)
    );
    renderRefinement();
    await screen.findByText('All sneakers.');
    mockedStream.mockReturnValue(controlledStream().stream);

    await user.type(screen.getByRole('textbox'), 'white ones{Enter}');
    expect(await screen.findByText('Refining with AI')).toBeInTheDocument();
  });

  it("should say so when the shopper's refinement fails, keeping their words", async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrMessage('All sneakers.'), qrEnd)
    );
    renderRefinement();
    await screen.findByText('All sneakers.');
    mockedStream.mockReturnValue(
      // eslint-disable-next-line require-yield
      (async function* () {
        await Promise.resolve();
        throw new AgentInsightsRequestError(500, 'down');
      })()
    );

    await user.type(screen.getByRole('textbox'), 'white ones{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "We couldn't refine these results. Try again."
    );
    expect(screen.getByRole('textbox')).toHaveValue('white ones');
    // The answer the shopper's focus was on is gone: focus goes to the box, to try again.
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it('should keep the summary and chips above the failure when the agent fails after sending them', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockedStream.mockReturnValueOnce(
      streamOf(qrStart, qrMessage('All sneakers.'), qrEnd)
    );
    const onError = vi.fn();
    renderRefinement({ callbacks: { onListingChange: vi.fn(), onError } });
    await screen.findByText('All sneakers.');
    mockedStream.mockReturnValue(
      streamOf(
        qrStart,
        qrMessage('White sneakers.'),
        qrChips('Any brand in mind?'),
        qrServerError('model failed'),
        qrEnd
      )
    );

    await user.type(screen.getByRole('textbox'), 'white ones{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "We couldn't refine these results. Try again."
    );
    expect(screen.getByText('White sneakers.')).toBeInTheDocument();
    expect(screen.getByText('Any brand in mind?')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(onError).toHaveBeenCalledTimes(1);
    vi.mocked(console.warn).mockRestore();
  });

  it('should announce loading and done from a status region outside the busy answer', async () => {
    const controlled = controlledStream();
    mockedStream.mockReturnValue(controlled.stream);
    const { container } = renderRefinement();

    expect(status(container)).toBe('Refining results');
    const answer = container.querySelector('.cio-query-refinement-answer');
    expect(answer).toHaveAttribute('aria-busy', 'true');
    expect(answer?.contains(container.querySelector('[role="status"]'))).toBe(
      false
    );

    refinedTurn().forEach(controlled.push);
    controlled.finish();
    await waitFor(() => expect(status(container)).toBe('Results refined'));
    expect(answer).toHaveAttribute('aria-busy', 'false');
  });

  it('should use translations and formatFilter', async () => {
    mockedStream.mockReturnValue(streamOf(...refinedTurn()));
    const { container } = renderRefinement({
      translations: {
        'CioQueryRefinement.badge': 'Narrowed by AI',
        'CioQueryRefinement.other': 'Anything else',
        'CioQueryRefinement.filters.remove': 'Take off',
      },
      callbacks: { formatFilter: (f) => `${f.name}: ${f.value?.join('/')}` },
    });
    await screen.findByText('Narrowed by AI');
    expect(
      screen.getByRole('button', { name: 'Anything else' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Take off facet_gender: men' })
    ).toBeInTheDocument();
    expect(
      container.querySelector('.cio-query-refinement-filter')?.textContent
    ).toBe('facet_gender: men');
  });

  it('should hide the visually hidden text without the stylesheet', () => {
    mockedStream.mockReturnValue(controlledStream().stream);
    const { container } = renderRefinement();
    const hidden = container.querySelector(
      '.cio-query-refinement-visually-hidden'
    ) as HTMLElement;
    expect(hidden.style.position).toBe('absolute');
    expect(hidden.style.width).toBe('1px');
  });
});
