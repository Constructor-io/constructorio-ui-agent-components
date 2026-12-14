import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { CioAgentRecommendations } from '@src/index';

import { demoArgs } from '../fixtures';
import { answerZeroStateWith, modulePodBody } from '../zeroStateFixtures';

const meta: Meta<typeof CioAgentRecommendations> = {
  title: 'Agent Recommendations/Examples/Layout',
  component: CioAgentRecommendations,
  tags: ['!dev'],
  parameters: { a11y: { test: 'error' } },
  args: demoArgs,
  // TODO: remove once the demo key is served on /recommendations/zero_state.
  beforeEach: answerZeroStateWith(modulePodBody),
  render: (args) => (
    <div data-testid="container" style={{ width: 360 }}>
      <CioAgentRecommendations {...args} />
    </div>
  ),
};

export default meta;

type Story = StoryObj<typeof CioAgentRecommendations>;

async function rendered(canvasElement: HTMLElement) {
  await waitFor(
    () => {
      if (!canvasElement.querySelector('.cio-agent-recommendations-card')) {
        throw new Error('The products have not rendered yet');
      }
    },
    { timeout: 60_000 }
  );
  return canvasElement.querySelector(
    '[data-testid="container"]'
  ) as HTMLElement;
}

export const SmallContainer: Story = {
  // On a phone-sized container the pod stays inside it: the item sets and the products scroll
  // sideways in their own rows, and the next card peeks in.
  play: async ({ canvasElement }) => {
    const container = await rendered(canvasElement);
    await expect(container.scrollWidth).toBe(container.clientWidth);
    const edge = container.getBoundingClientRect().right;
    const cards = [
      ...canvasElement.querySelectorAll<HTMLElement>(
        '.cio-agent-carousel [data-slot="carousel-item"]'
      ),
    ];
    await expect(cards[0].getBoundingClientRect().right).toBeLessThan(edge);
    await expect(cards[1].getBoundingClientRect().left).toBeLessThan(edge);
  },
};

export const LongOption: Story = {
  // An item set's label comes from the pod's content and can be longer than the pod is wide: the
  // chip wraps inside the row rather than running past its edge.
  play: async ({ canvasElement }) => {
    const container = await rendered(canvasElement);
    const option = await waitFor(() => {
      const element = canvasElement.querySelector(
        '.cio-agent-recommendations-option'
      );
      if (!element) throw new Error('The options have not rendered yet');
      return element as HTMLElement;
    });
    option.textContent =
      'Lightweight breathable linen-blend options for hot summer weather';
    const row = canvasElement.querySelector(
      '.cio-agent-recommendations-refinement'
    ) as HTMLElement;
    await expect(option.getBoundingClientRect().width).toBeLessThanOrEqual(
      row.clientWidth
    );
    await expect(container.scrollWidth).toBe(container.clientWidth);
  },
};
