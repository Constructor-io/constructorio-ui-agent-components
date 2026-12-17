import type { Meta, StoryObj } from '@storybook/react-vite';

import { CioAgentOverview } from '@src/index';

import {
  argTypes,
  DEMO_API_KEY,
  type DemoArgs,
  demoArgs,
  demoSearchResponse,
} from '../fixtures';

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
  title: 'Agent Overview/Components & Utilities/CioAgentOverview',
  component: CioAgentOverview as Meta<DemoArgs>['component'],
  tags: ['autodocs'],
  parameters: {
    a11y: { test: 'error' },
    controls: { expanded: true },
    docs: {
      description: {
        component:
          'Streams an AI Overview for the search on screen: a short summary, then the products picked for the search. Pass your Constructor client (or `apiKey`), the search as `pageContext`, and its search response as `searchResponse`: the overview is requested only when that response holds an AI Overview agentic promise. See the [Integration Guide](./?path=/docs/agent-overview-integration-guide--docs).',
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
