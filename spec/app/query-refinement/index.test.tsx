/* eslint-disable testing-library/no-node-access, testing-library/no-container --
   the DOM classes are public API (customers style against them), so tests find elements by class */
import { useState } from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { controlledStream, streamOf } from '@spec/__tests__/controlledStream';
import {
  qrEnd,
  qrItemResults,
  qrMessage,
  qrStart,
  refinedTurn,
  sneakers,
} from '@spec/__tests__/queryRefinementEvents';
import * as factories from '@spec/factory';

import CioQueryRefinement from '@src/app/query-refinement';
import { streamQueryRefinement } from '@src/app/query-refinement/queryRefinementClient';
import { AgentInsightsRequestError } from '@src/app/shared/services/agentInsightsClient';
import type { IQueryRefinementProps } from '@src/types';

vi.mock(
  '@src/app/query-refinement/queryRefinementClient',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    streamQueryRefinement: vi.fn(),
  })
);

const mockedStream = vi.mocked(streamQueryRefinement);

const client = factories.hostClient();

function bodyOf(n: number): { shopper_input?: string } {
  return mockedStream.mock.calls[n][0].body as {
    shopper_input?: string;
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
      'white New',
      '$0–$1,000 New',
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
    ).toEqual(['Nike', 'Adidas', 'New Balance']);
    // The sparkle marks the AI label only, not the chips.
    expect(chips.querySelector('svg')).toBeNull();
    // A turn the page started shows the listing; it never reports one back.
    expect(onListingChange).not.toHaveBeenCalled();
  });

  it("should send the shopper's words when they submit, by button or Enter", async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValue(controlledStream().stream);
    renderRefinement();

    const input = screen.getByRole('textbox', { name: 'Refine these results' });
    expect(input).toHaveAttribute(
      'placeholder',
      'Try "for summer" or "in blue"'
    );
    await user.type(input, 'white ones under 1000');
    await user.click(screen.getByRole('button', { name: 'Refine' }));
    expect(bodyOf(1).shopper_input).toBe('white ones under 1000');

    await user.clear(input);
    await user.type(input, 'black ones{Enter}');
    expect(bodyOf(2).shopper_input).toBe('black ones');
  });

  it('should reach and apply a chip with the keyboard, sending no shopper input', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    renderRefinement();
    await screen.findByRole('button', { name: 'Nike' });
    mockedStream.mockReturnValue(controlledStream().stream);

    screen.getByRole('textbox').focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Refine' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Nike' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(bodyOf(1)).not.toHaveProperty('shopper_input');
  });

  it('should move focus to the refine box after a chip tap, as the chips go', async () => {
    const user = userEvent.setup();
    mockedStream.mockReturnValueOnce(streamOf(...refinedTurn()));
    renderRefinement();
    const nike = await screen.findByRole('button', { name: 'Nike' });
    mockedStream.mockReturnValue(controlledStream().stream);
    await user.click(nike);
    expect(
      screen.getByRole('textbox', { name: 'Refine these results' })
    ).toHaveFocus();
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
    expect(mockedStream.mock.calls[1][0].body).not.toHaveProperty(
      'shopper_input'
    );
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
        'CioQueryRefinement.submit': 'Narrow',
      },
      callbacks: { formatFilter: (f) => `${f.name}: ${f.value?.join('/')}` },
    });
    await screen.findByText('Narrowed by AI');
    expect(screen.getByRole('button', { name: 'Narrow' })).toBeInTheDocument();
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
