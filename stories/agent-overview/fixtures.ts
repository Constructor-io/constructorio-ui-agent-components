import type { ArgTypes } from '@storybook/react-vite';

import type {
  IAgentOverviewProps,
  IAgentOverviewSearchResponse,
} from '@src/index';

export const DEMO_API_KEY = 'key_x6UnCVRZaJgIHFQD';
/** The demo index answers this with one product from each of several categories. */
export const multiCategorySearch = 'I want to buy casual style';
/** The demo index answers this with one set of products. */
export const singleCategorySearch =
  'comfortable shirts for a summer beach wedding';

/** The stories' args: the component's props, plus the search on screen. */
export type DemoArgs = IAgentOverviewProps & {
  /** The search on screen, passed as `pageContext.search_term`. */
  search: string;
};

/**
 * Stands in for the site's search response: the AI Overview's promise for the search, as
 * Constructor search returns it when its classifier finds the query intent-rich.
 */
export function demoSearchResponse(
  search: string
): IAgentOverviewSearchResponse {
  return {
    result_id: 'demo-search-result',
    response: {
      results: [],
      agentic_promises: [
        {
          pod: { id: 'search_ai_overview', display_name: 'AI Overview' },
          mode: 'search',
          method: 'POST',
          body: {
            shopper_input: search,
            page_context: { page_type: 'plp', search_term: search },
          },
        },
      ],
    },
  };
}

export const demoArgs: Pick<DemoArgs, 'search'> = {
  search: multiCategorySearch,
};

export const argTypes: Partial<ArgTypes<DemoArgs>> = {
  search: {
    control: 'text',
    description:
      'Not a prop: the search on screen. The demo passes it as `pageContext.search_term` with the demo key.',
    table: { category: 'Demo' },
  },
  pageContext: {
    control: false,
    table: { type: { summary: 'IListingPageContext | null' } },
    description:
      "The search on screen: `{ page_type: 'plp', search_term, filters }`. Set by this demo from `search`.",
  },
  searchResponse: {
    control: false,
    table: { type: { summary: 'IAgentOverviewSearchResponse | null' } },
    description:
      'The response of the search on screen. The overview is requested only when its `agentic_promises` holds a promise with `pod.id` `search_ai_overview` for the search term. Set by this demo to a response with that promise.',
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
