import type { Meta, StoryObj } from '@storybook/react-vite';

import { CioAgentRecommendations } from '@src/index';

import { argTypes, demoArgs } from '../fixtures';
import {
  answerZeroStateWith,
  classicPodBody,
  modulePodBody,
} from '../zeroStateFixtures';

const meta: Meta<typeof CioAgentRecommendations> = {
  title: 'Agent Recommendations/Components & Utilities/CioAgentRecommendations',
  component: CioAgentRecommendations,
  tags: ['autodocs'],
  parameters: {
    a11y: { test: 'error' },
    controls: { expanded: true },
    docs: {
      description: {
        component:
          "A recommendations pod for a product page: the pod's heading, item sets that switch its products, and a carousel of products picked for `itemId`, with notes on some. See the [Integration Guide](./?path=/docs/agent-recommendations-integration-guide--docs).",
      },
    },
  },
  argTypes,
  // TODO: remove once the demo key is served on /recommendations/zero_state.
  beforeEach: answerZeroStateWith(modulePodBody),
};

export default meta;

type Story = StoryObj<typeof CioAgentRecommendations>;

export const Default: Story = {
  args: {
    ...demoArgs,
    callbacks: {
      onAddToCart: (_event, product) => console.log('Add to cart', product),
    },
  },
};

/** A pod served without a module: its products under its title, with no item sets. */
export const ClassicPod: Story = {
  args: demoArgs,
  beforeEach: answerZeroStateWith(classicPodBody),
};
