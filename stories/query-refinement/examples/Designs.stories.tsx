import type { Meta, StoryObj } from '@storybook/react-vite';

import { CioQueryRefinement } from '@src/index';

import { type DemoArgs, demoIdentity, demoPageContext } from '../fixtures';

import './designs.css';

/**
 * Alternative designs built only from `theme` and the documented classes. Each story's CSS is in
 * designs.css under its wrapper class, as shown on the Customization page.
 */
function Demo({ wrapper, ...props }: DemoArgs & { wrapper: string }) {
  return (
    <div className={wrapper}>
      <CioQueryRefinement {...props} pageContext={demoPageContext} />
    </div>
  );
}

const meta: Meta<DemoArgs> = {
  title: 'Query Refinement/Examples/Designs',
  component: CioQueryRefinement as Meta<DemoArgs>['component'],
  tags: ['!dev'],
  parameters: { a11y: { test: 'error' } },
  args: demoIdentity,
};

export default meta;

type Story = StoryObj<DemoArgs>;

export const DarkStore: Story = {
  args: {
    theme: {
      background: '#16181d',
      backgroundMuted: '#22252c',
      primaryColor: '#f2f2f2',
      mutedColor: '#a6aab3',
      borderColor: '#3a3e47',
      accentColor: '#8ab4ff',
    },
  },
  render: (args) => <Demo {...args} wrapper="dark-store-refinement" />,
};

export const Editorial: Story = {
  args: {
    theme: {
      fontFamily: 'Georgia, "Times New Roman", serif',
      primaryColor: '#111111',
      accentColor: '#111111',
      backgroundMuted: '#ffffff',
      radiusLg: '0',
      chipRadius: '0',
    },
  },
  render: (args) => <Demo {...args} wrapper="editorial-refinement" />,
};

export const BrandTint: Story = {
  args: {
    theme: {
      backgroundMuted: '#fff4ec',
      borderColor: '#f3d3bd',
      accentColor: '#b93a0b',
      radiusLg: '20px',
    },
  },
  render: (args) => <Demo {...args} wrapper="brand-tint-refinement" />,
};

export const TextLinks: Story = {
  render: (args) => <Demo {...args} wrapper="text-links-refinement" />,
};
