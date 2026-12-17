import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { CioAgentOverview } from '@src/index';

import {
  DEMO_API_KEY,
  type DemoArgs,
  demoArgs,
  demoSearchResponse,
  singleCategorySearch,
} from '../fixtures';
import {
  multiCategoryClient,
  multiCategoryFixedSearch,
} from '../multiCategoryAnswer';

function Demo({ search, ...props }: DemoArgs) {
  return (
    <CioAgentOverview
      apiKey={DEMO_API_KEY}
      {...props}
      pageContext={{ page_type: 'plp', search_term: search }}
      searchResponse={demoSearchResponse(search)}
    />
  );
}

const meta: Meta<DemoArgs> = {
  title: 'Agent Overview/Examples/Layout',
  component: CioAgentOverview as Meta<DemoArgs>['component'],
  tags: ['!dev'],
  parameters: { a11y: { test: 'error' } },
  args: demoArgs,
  render: (args) => <Demo {...args} />,
};

export default meta;

type Story = StoryObj<DemoArgs>;

export const SmallContainer: Story = {
  // With add to cart, so the accessibility check reaches the cards' round buttons.
  args: { callbacks: { onAddToCart: fn() } },
  render: (args) => (
    <div className="small-container-example-wrapper">
      <div className="small-container-example">
        <Demo {...args} />
      </div>
    </div>
  ),
  // In a narrow container the cards keep their width and the products scroll sideways inside the
  // card, ending where the answer ends rather than spilling into the card's padding.
  play: async ({ canvasElement }) => {
    const row = await waitFor(
      () => {
        const element = canvasElement.querySelector(
          '.cio-agent-overview-products'
        );
        if (!element) throw new Error('The products have not rendered yet');
        return element as HTMLElement;
      },
      { timeout: 60_000 }
    );
    const answer = canvasElement.querySelector('.cio-agent-overview-answer');
    const rowEdge = row.getBoundingClientRect().right;
    const answerEdge = (answer as HTMLElement).getBoundingClientRect().right;
    await expect(Math.round(rowEdge)).toBe(Math.round(answerEdge));
    const cards = [
      ...row.querySelectorAll<HTMLElement>('.cio-agent-overview-product'),
    ];
    const narrowest = Math.min(
      ...cards.map((card) => card.getBoundingClientRect().width)
    );
    await expect(narrowest).toBeGreaterThanOrEqual(240);
    if (cards.length * 240 > row.clientWidth) {
      await expect(row.scrollWidth).toBeGreaterThan(row.clientWidth);
    }
  },
};

/** The demo answers this search with one product from each of several categories. */
export const MultiCategory: Story = {};

/**
 * Several categories of several products each get a chip per category. A fixed answer, since the
 * demo index gives one product per category.
 */
export const MultiCategoryChips: Story = {
  render: ({ search: _search, ...args }) => (
    <CioAgentOverview
      {...args}
      cioJsClient={multiCategoryClient()}
      pageContext={{ page_type: 'plp', search_term: multiCategoryFixedSearch }}
      searchResponse={demoSearchResponse(multiCategoryFixedSearch)}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const shorts = await canvas.findByRole('button', { name: 'Shorts' });
    await expect(
      canvas.getByRole('button', { name: 'Casual Shirts' })
    ).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(shorts);
    await expect(shorts).toHaveAttribute('aria-pressed', 'true');
  },
};

export const SingleCategory: Story = {
  args: { search: singleCategorySearch },
};
