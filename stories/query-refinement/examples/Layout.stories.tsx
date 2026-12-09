import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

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
  // On a phone-sized container, the box "Something else" opens keeps its height and its buttons
  // stay inside the container, beside the field.
  render: (args) => (
    <div data-testid="container" style={{ width: 360 }}>
      <CioQueryRefinement {...args} pageContext={demoPageContext} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const other = await within(canvasElement).findByRole(
      'button',
      { name: 'Something else' },
      { timeout: 60_000 }
    );
    await userEvent.click(other);
    const form = await waitFor(() => {
      const element = canvasElement.querySelector<HTMLElement>(
        '.cio-query-refinement-form'
      );
      if (!element) throw new Error('The box has not opened yet');
      return element;
    });
    const close = canvasElement.querySelector(
      '.cio-query-refinement-close'
    ) as HTMLElement;
    const container = canvasElement.querySelector(
      '[data-testid="container"]'
    ) as HTMLElement;
    const field = form.getBoundingClientRect();
    await expect(Math.round(field.height)).toBe(40);
    await expect(close.getBoundingClientRect().top).toBeLessThan(field.bottom);
    await expect(close.getBoundingClientRect().right).toBeLessThanOrEqual(
      container.getBoundingClientRect().right
    );
    await expect(container.scrollWidth).toBe(container.clientWidth);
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
