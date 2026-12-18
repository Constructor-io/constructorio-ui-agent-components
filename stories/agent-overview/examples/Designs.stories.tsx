import type { Meta, StoryObj } from '@storybook/react-vite';

import { CioAgentOverview } from '@src/index';

import {
  DEMO_API_KEY,
  type DemoArgs,
  demoArgs,
  demoPromises,
  singleCategorySearch,
} from '../fixtures';

import './designs.css';

/**
 * Alternative designs built only from `theme` and the documented classes. Each story's CSS is in
 * designs.css under its wrapper class, as shown on the Customization page.
 */
function Demo({ search, wrapper, ...props }: DemoArgs & { wrapper: string }) {
  return (
    <div className={wrapper}>
      <CioAgentOverview
        apiKey={DEMO_API_KEY}
        {...props}
        agenticPromises={demoPromises(search)}
      />
    </div>
  );
}

const meta: Meta<DemoArgs> = {
  title: 'Agent Overview/Examples/Designs',
  component: CioAgentOverview as Meta<DemoArgs>['component'],
  tags: ['!dev'],
  parameters: { a11y: { test: 'error' } },
  args: demoArgs,
};

export default meta;

type Story = StoryObj<DemoArgs>;

export const DarkStore: Story = {
  args: {
    theme: {
      background: '#16181d',
      backgroundMuted: '#22252c',
      primaryColor: '#f2f2f2',
      productNameColor: '#f2f2f2',
      mutedColor: '#a6aab3',
      borderColor: '#3a3e47',
      accentColor: '#8ab4ff',
    },
  },
  render: (args) => <Demo {...args} wrapper="dark-store-overview" />,
};

export const Editorial: Story = {
  args: {
    theme: {
      fontFamily: 'Georgia, "Times New Roman", serif',
      primaryColor: '#111111',
      backgroundMuted: '#ffffff',
      radiusLg: '0',
      chipRadius: '0',
    },
  },
  render: (args) => <Demo {...args} wrapper="editorial-overview" />,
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
  render: (args) => <Demo {...args} wrapper="brand-tint-overview" />,
};

export const TallCards: Story = {
  args: { search: singleCategorySearch },
  render: (args) => <Demo {...args} wrapper="tall-cards-overview" />,
};
