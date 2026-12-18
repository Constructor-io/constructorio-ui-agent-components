import type { Meta, StoryObj } from '@storybook/react-vite';

import { CioAgentOverview } from '@src/index';

import {
  argTypes,
  DEMO_API_KEY,
  type DemoArgs,
  demoArgs,
  demoPromises,
} from '../fixtures';

function Demo({ search, ...props }: DemoArgs) {
  return (
    <CioAgentOverview
      apiKey={DEMO_API_KEY}
      {...props}
      agenticPromises={demoPromises(search)}
    />
  );
}

const meta: Meta<DemoArgs> = {
  title: 'Agent Overview/Components & Utilities/CioAgentOverview',
  component: CioAgentOverview as Meta<DemoArgs>['component'],
  tags: ['autodocs'],
  parameters: {
    a11y: { test: 'error' },
    controls: { expanded: true },
    docs: {
      description: {
        component:
          'Streams an AI Overview for the search on screen: a short summary, then the products picked for the search. Pass your Constructor client (or `apiKey`) and the search response `agentic_promises` as `agenticPromises`: the overview is requested only when they hold an AI Overview promise, for the search that promise names. See the [Integration Guide](./?path=/docs/agent-overview-integration-guide--docs).',
      },
    },
  },
  argTypes,
  render: (args) => <Demo {...args} />,
};

export default meta;

type Story = StoryObj<DemoArgs>;

export const Default: Story = {
  args: {
    ...demoArgs,
    callbacks: {
      onAddToCart: (_event, product) => console.log('Add to cart', product),
    },
  },
};
