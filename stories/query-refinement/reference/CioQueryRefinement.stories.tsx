import type { Meta, StoryObj } from '@storybook/react-vite';
import { within } from 'storybook/test';

import { CioQueryRefinement } from '@src/index';

import DemoPlp from '../DemoPlp';
import { argTypes, type DemoArgs } from '../fixtures';

const meta: Meta<DemoArgs> = {
  title: 'Query Refinement/Components & Utilities/CioQueryRefinement',
  component: CioQueryRefinement as Meta<DemoArgs>['component'],
  tags: ['autodocs'],
  parameters: {
    a11y: { test: 'error' },
    controls: { expanded: true },
    docs: {
      description: {
        component:
          'Lets shoppers narrow your product listing page in their own words or with a chip. Pass the listing on screen as `pageContext`, run your search with the one `callbacks.onListingChange` reports, and pass that back. This demo runs on the demo index, so try any words, then a chip. See the [Integration Guide](./?path=/docs/query-refinement-integration-guide--docs).',
      },
    },
  },
  argTypes,
  render: (args) => <DemoPlp {...args} />,
};

export default meta;

type Story = StoryObj<DemoArgs>;

export const Default: Story = {
  // Wait for the page-open turn's chips, so the accessibility check sees them.
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('group', {}, { timeout: 30000 });
  },
};
