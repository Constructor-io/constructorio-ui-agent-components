import type { ArgTypes } from '@storybook/react-vite';

import type { IAgenticPromise, IAgentOverviewProps } from '@src/index';

export const DEMO_API_KEY = 'key_x6UnCVRZaJgIHFQD';
/** The demo index answers this with one product from each of several categories. */
export const multiCategorySearch = 'I want to buy casual style';
/** The demo index answers this with one set of products. */
export const singleCategorySearch =
  'comfortable shirts for a summer beach wedding';

/** The stories' args: the component's props, plus the search on screen. */
export type DemoArgs = IAgentOverviewProps & {
  /** The search on screen, which the demo's search response promises an overview for. */
  search: string;
};

/**
 * Stands in for the site's search response's `agentic_promises`: the AI Overview's promise for the
 * search, as Constructor search returns it when its classifier finds the query intent-rich.
 */
export function demoPromises(search: string): IAgenticPromise[] {
  return [
    {
      pod: { id: 'search_ai_overview' },
      body: { page_context: { page_type: 'plp', search_term: search } },
    },
  ];
}

export const demoArgs: Pick<DemoArgs, 'search'> = {
  search: multiCategorySearch,
};

export const argTypes: Partial<ArgTypes<DemoArgs>> = {
  search: {
    control: 'text',
    description:
      'Not a prop: the search on screen. The demo builds agentic promises whose AI Overview promise names it.',
    table: { category: 'Demo' },
  },
  agenticPromises: {
    control: false,
    table: { type: { summary: 'IAgenticPromise[] | null' } },
    description:
      "Your search response's `response.agentic_promises`. The overview is requested only when it holds a promise with `pod.id` `search_ai_overview`, for the search and filters in its `body.page_context`. Set by this demo to that promise.",
  },
  cioJsClient: { control: false },
  theme: {
    description:
      'CSS custom property overrides. See [Customization](./?path=/docs/agent-overview-customization--docs#theming).',
  },
  callbacks: {
    control: false,
    description:
      'See [Callbacks](./?path=/docs/agent-overview-callbacks--docs).',
  },
  abTest: {
    description:
      'See [A/B Testing](./?path=/docs/agent-overview-ab-testing--docs).',
  },
  trackingConfigs: {
    description: 'See [Tracking](./?path=/docs/agent-overview-tracking--docs).',
  },
  translations: {
    table: { type: { summary: 'Translations' } },
    description:
      'UI string overrides. See [Customization](./?path=/docs/agent-overview-customization--docs#translations).',
  },
};
