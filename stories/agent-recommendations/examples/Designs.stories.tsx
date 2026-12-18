import type { Meta, StoryObj } from '@storybook/react-vite';

import type { IAgentRecommendationsProps } from '@src/index';
import { CioAgentRecommendations } from '@src/index';

import { demoArgs } from '../fixtures';
import { answerZeroState, DEFAULT_SET_POD_ID } from '../zeroStateFixtures';

import './designs.css';

/**
 * Alternative designs built only from `theme` and the documented classes. Each story's CSS is in
 * designs.css under its wrapper class, as shown on the Customization page.
 */
function Demo({
  wrapper,
  ...props
}: IAgentRecommendationsProps & { wrapper: string }) {
  return (
    <div className={wrapper} style={{ maxWidth: 640 }}>
      <CioAgentRecommendations {...props} />
    </div>
  );
}

const meta: Meta<typeof CioAgentRecommendations> = {
  title: 'Agent Recommendations/Examples/Designs',
  component: CioAgentRecommendations,
  tags: ['!dev'],
  parameters: { a11y: { test: 'error' } },
  // Each design shows a selected item set and its products' notes.
  args: { ...demoArgs, podId: DEFAULT_SET_POD_ID },
  // TODO: remove once the demo key is served on /recommendations/zero_state.
  beforeEach: answerZeroState,
};

export default meta;

type Story = StoryObj<typeof CioAgentRecommendations>;

export const DarkStore: Story = {
  args: {
    theme: {
      background: '#16181d',
      backgroundMuted: '#22252c',
      imageBackground: '#ffffff',
      primaryColor: '#f2f2f2',
      productNameColor: '#f2f2f2',
      borderColor: '#3a3e47',
      accentColor: '#8ab4ff',
    },
  },
  render: (args) => <Demo {...args} wrapper="dark-store-recommendations" />,
};

export const Editorial: Story = {
  args: {
    theme: {
      fontFamily: 'Georgia, "Times New Roman", serif',
      primaryColor: '#111111',
      accentColor: '#111111',
      radiusLg: '0',
      chipRadius: '0',
    },
  },
  render: (args) => <Demo {...args} wrapper="editorial-recommendations" />,
};

export const BrandTint: Story = {
  args: {
    theme: {
      backgroundMuted: '#fff4ec',
      borderColor: '#f3d3bd',
      accentColor: '#b93a0b',
      radiusLg: '20px',
      radiusMd: '12px',
    },
  },
  render: (args) => <Demo {...args} wrapper="brand-tint-recommendations" />,
};

export const UnderlinedTabs: Story = {
  render: (args) => <Demo {...args} wrapper="tabs-recommendations" />,
};
