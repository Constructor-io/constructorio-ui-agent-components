import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import type { IListingPageContext } from '@src/types';

import { demoIdentity, demoPageContext, installDemoAgent } from '../fixtures';

import HeadlessTemplate from './HeadlessTemplate';

installDemoAgent();

function Demo() {
  const [pageContext, setPageContext] =
    useState<IListingPageContext>(demoPageContext);
  return (
    <HeadlessTemplate
      {...demoIdentity}
      pageContext={pageContext}
      callbacks={{ onListingChange: setPageContext }}
    />
  );
}

const meta: Meta = {
  title: 'Query Refinement/Examples/Headless',
  component: HeadlessTemplate,
  tags: ['!dev'],
  parameters: { a11y: { test: 'error' } },
  render: () => <Demo />,
};

export default meta;

type Story = StoryObj;

export const Default: Story = {};
