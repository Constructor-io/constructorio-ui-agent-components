import type { ArgTypes } from '@storybook/react-vite';

import type {
  IFilterExpression,
  IListingPageContext,
  IQueryRefinementProps,
} from '@src/types';

export const DEMO_API_KEY = 'key_x6UnCVRZaJgIHFQD';

/** The listing the demo page opens on: a search for "shirts" on the demo index. */
export const demoPageContext: IListingPageContext = {
  page_type: 'plp',
  search_term: 'shirts',
};

/** The demo's identity: the demo index, which has Query Refinement turned on. */
export const demoIdentity = {
  apiKey: DEMO_API_KEY,
};

/** The stories' args: the component's props, without the ones the demo page owns. */
export type DemoArgs = Omit<IQueryRefinementProps, 'pageContext'>;

/** A product on the demo page. */
export interface DemoProduct {
  id: string;
  name: string;
  imageUrl: string;
}

/** The listing's filters as the search API's `filters` object, as in the Integration Guide. */
function toSearchFilters(
  filters: IListingPageContext['filters']
): Record<string, string | string[]> {
  if (!filters) return {};
  if (!Array.isArray(filters)) return filters;
  return Object.fromEntries(
    filters.map((f: IFilterExpression) => [
      f.name,
      f.range ? [`${f.range[0]}-${f.range[1]}`] : (f.value ?? []),
    ])
  );
}

/** Runs the listing's search on the demo index, as a site's listing page would. */
export async function searchListing(
  pageContext: IListingPageContext,
  signal?: AbortSignal
): Promise<DemoProduct[]> {
  const params = new URLSearchParams({
    key: DEMO_API_KEY,
    c: 'cio-ui-agent-components-storybook',
    i: 'storybook-demo',
    s: '1',
    num_results_per_page: '8',
  });
  Object.entries(toSearchFilters(pageContext.filters)).forEach(
    ([name, value]) => {
      (Array.isArray(value) ? value : [value]).forEach((v) =>
        params.append(`filters[${name}]`, v)
      );
    }
  );
  const response = await fetch(
    `https://ac.cnstrc.com/search/${encodeURIComponent(pageContext.search_term ?? '')}?${params}`,
    { signal }
  );
  const json = (await response.json()) as {
    response?: {
      results?: Array<{
        value: string;
        data: { id: string; image_url?: string };
      }>;
    };
  };
  return (json.response?.results ?? []).map((r) => ({
    id: r.data.id,
    name: r.value,
    imageUrl: r.data.image_url ?? '',
  }));
}

export const argTypes: Partial<ArgTypes<DemoArgs>> = {
  cioJsClient: { control: false },
  theme: {
    description:
      'CSS custom property overrides. See [Customization](./?path=/docs/query-refinement-customization--docs#theming).',
  },
  callbacks: {
    control: false,
    description:
      'See [Callbacks](./?path=/docs/query-refinement-callbacks--docs).',
  },
  abTest: {
    description:
      'See [A/B Testing](./?path=/docs/query-refinement-ab-testing--docs).',
  },
  trackingConfigs: {
    description:
      'See [Tracking](./?path=/docs/query-refinement-tracking--docs).',
  },
  translations: {
    table: { type: { summary: 'Translations' } },
    description:
      'UI string overrides. See [Customization](./?path=/docs/query-refinement-customization--docs#translations).',
  },
};
