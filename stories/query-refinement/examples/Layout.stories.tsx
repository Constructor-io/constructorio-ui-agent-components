import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { CioQueryRefinement } from '@src/index';

import { type DemoArgs, demoIdentity, demoPageContext } from '../fixtures';

const meta: Meta<DemoArgs> = {
  title: 'Query Refinement/Examples/Layout',
  component: CioQueryRefinement as Meta<DemoArgs>['component'],
  tags: ['!dev'],
  parameters: { a11y: { test: 'error' } },
  args: demoIdentity,
  render: (args) => (
    <div style={{ width: 360 }}>
      <CioQueryRefinement {...args} pageContext={demoPageContext} />
    </div>
  ),
};

export default meta;

type Story = StoryObj<DemoArgs>;

export const SmallContainer: Story = {
  // Below 480px the Refine button goes under the field, and both keep their full height.
  play: async ({ canvasElement }) => {
    const input = await waitFor(() => {
      const element = canvasElement.querySelector(
        '.cio-query-refinement-input'
      );
      if (!element) throw new Error('The refine field has not rendered yet');
      return element as HTMLElement;
    });
    const button = canvasElement.querySelector(
      '.cio-query-refinement-submit'
    ) as HTMLElement;
    const field = input.getBoundingClientRect();
    const submit = button.getBoundingClientRect();
    await expect(submit.top).toBeGreaterThanOrEqual(field.bottom);
    await expect(Math.round(field.height)).toBe(36);
    await expect(Math.round(submit.height)).toBe(36);
  },
};
