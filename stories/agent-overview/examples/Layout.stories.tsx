import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { CioAgentOverview } from '@src/index';

import {
  DEMO_API_KEY,
  type DemoArgs,
  demoArgs,
  singleCategorySearch,
} from '../fixtures';

function Demo({ search, ...props }: DemoArgs) {
  return (
    <CioAgentOverview
      apiKey={DEMO_API_KEY}
      {...props}
      pageContext={{ page_type: 'plp', search_term: search }}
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
  render: (args) => (
    <div className="small-container-example-wrapper">
      <div className="small-container-example">
        <Demo {...args} />
      </div>
    </div>
  ),
  // In a narrow container the products scroll sideways inside the card, ending where the answer
  // ends rather than spilling into the card's padding.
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
  },
};

export const MultiCategory: Story = {};

export const SingleCategory: Story = {
  args: { search: singleCategorySearch },
};
