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

export const LongChip: Story = {
  // A chip's label comes from the agent and can be longer than the screen is wide: the chip wraps
  // inside the container rather than pushing the page sideways.
  render: (args) => (
    <div data-testid="container" style={{ width: 360 }}>
      <CioQueryRefinement {...args} pageContext={demoPageContext} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const chip = await waitFor(
      () => {
        const element = canvasElement.querySelector(
          '.cio-query-refinement-chip'
        );
        if (!element) throw new Error('The chips have not arrived yet');
        return element as HTMLElement;
      },
      { timeout: 60_000 }
    );
    chip.textContent =
      'Lightweight breathable linen-blend options for hot summer weather';
    const container = canvasElement.querySelector(
      '[data-testid="container"]'
    ) as HTMLElement;
    await expect(container.scrollWidth).toBe(container.clientWidth);
    await expect(chip.getBoundingClientRect().right).toBeLessThanOrEqual(
      container.getBoundingClientRect().right
    );
  },
};
