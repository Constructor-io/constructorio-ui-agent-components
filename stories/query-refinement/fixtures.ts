import type { ArgTypes } from '@storybook/react-vite';

import type {
  IFilterExpression,
  IListingPageContext,
  IQueryRefinementProps,
} from '@src/types';

/**
 * The listing the demo page opens on: a search for "sneakers" filtered to men, as in the
 * Integration Guide.
 */
export const demoPageContext: IListingPageContext = {
  page_type: 'plp',
  search_term: 'sneakers',
  filters: { facet_gender: ['men'] },
};

/** The demo's identity. The requests never leave the page: `installDemoAgent` answers them. */
export const demoIdentity = {
  apiKey: 'key_demo',
};

/** The stories' args: the component's props, without the ones the demo page owns. */
export type DemoArgs = Omit<IQueryRefinementProps, 'pageContext'>;

const QR_PATH = '/v1/agent_insights/query_refinement';
const STEP_MS = 250;

type Body = { shopper_input?: string; page_context: IListingPageContext };

function filtersOf(pageContext: IListingPageContext): IFilterExpression[] {
  const { filters } = pageContext;
  if (!filters) return [];
  if (Array.isArray(filters)) return filters;
  return Object.entries(filters).map(([name, value]) => ({
    name,
    value: Array.isArray(value) ? value : [value],
  }));
}

function product(name: string) {
  return {
    value: name,
    data: {
      id: name,
      url: '#',
      image_url: 'https://example.com/sneaker.jpg',
      price: 90,
    },
  };
}

const chips = (question: string, name: string, values: string[]) => ({
  question,
  options: values,
  choices: values.map((value) => ({
    label: value,
    filter: { name, value: [value] },
  })),
});

/**
 * A scripted Query Refinement agent for the demo index, which has no Query Refinement domain. Typed
 * words add white and under 1000; chips offer the next facet not yet filtered, color then brand.
 */
function demoTurn(body: Body): Array<[string, Record<string, unknown>]> {
  const base = { result_id: 'demo-result', thread_id: 'demo-thread' };
  let filters = filtersOf(body.page_context);
  let text = 'Sneakers for men, from 120 styles.';
  if (body.shopper_input) {
    filters = [
      ...filters.filter((f) => f.name !== 'facet_color' && f.name !== 'price'),
      { name: 'facet_color', value: ['white'] },
      { name: 'price', value: ['0-1000'] },
    ];
    text = 'White sneakers for men under 1000, from Nike, Adidas and more.';
  }
  const has = (name: string) => filters.some((f) => f.name === name);
  if (has('brand')) {
    text = `${filters.find((f) => f.name === 'brand')?.value?.[0]} sneakers that match your filters.`;
  }
  const listing = { ...body.page_context, filters };
  const next = !has('facet_color')
    ? chips('Any color in mind?', 'facet_color', ['White', 'Black', 'Grey'])
    : !has('brand')
      ? chips('Any brand in mind?', 'brand', ['Nike', 'Adidas', 'New Balance'])
      : null;

  return [
    ['start', { ...base, mode: 'query_refinement' }],
    ['message', { ...base, text }],
    [
      'item_results',
      {
        ...base,
        response: {
          result_id: 'demo-search',
          results: [product('Court Low'), product('Runner')],
        },
        listing: { page_context: listing, added: [], removed: [] },
      },
    ],
    ...(next
      ? [
          ['follow_up_refinement', { ...base, ...next }] as [
            string,
            Record<string, unknown>,
          ],
        ]
      : []),
    ['end', base],
  ];
}

function streamOf(
  frames: Array<[string, Record<string, unknown>]>,
  signal?: AbortSignal | null
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      for (const [event, data] of frames) {
        await new Promise((resolve) => setTimeout(resolve, STEP_MS));
        if (signal?.aborted) return;
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      }
      controller.close();
    },
  });
}

let installed = false;

/**
 * Answers the page's Query Refinement requests with `demoTurn`, streamed a step at a time; every
 * other request goes to the network as usual.
 */
export function installDemoAgent(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const realFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (!url.includes(QR_PATH)) return realFetch(input, init);
    const body = JSON.parse(
      typeof init?.body === 'string' ? init.body : '{}'
    ) as Body;
    return Promise.resolve(
      new Response(streamOf(demoTurn(body), init?.signal), {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })
    );
  };
}

export const argTypes: Partial<ArgTypes<DemoArgs>> = {
  cioJsClient: {
    control: false,
    table: { type: { summary: 'ConstructorIOClient' } },
    description:
      'The Constructor client your site searches with. See the [Integration Guide](?path=/docs/query-refinement-integration-guide--docs).',
  },
  theme: {
    description:
      'CSS custom property overrides. See [Customization](?path=/docs/query-refinement-customization--docs#theming).',
  },
  callbacks: {
    control: false,
    description:
      '`onListingChange`, `onError` and `formatFilter`. See the [Integration Guide](?path=/docs/query-refinement-integration-guide--docs).',
  },
  abTest: {
    description:
      'See [A/B Testing](?path=/docs/query-refinement-ab-testing--docs).',
  },
  trackingConfigs: {
    description: 'See [Tracking](?path=/docs/query-refinement-tracking--docs).',
  },
  translations: {
    table: { type: { summary: 'Translations' } },
    description:
      'UI string overrides. See [Customization](?path=/docs/query-refinement-customization--docs#translations).',
  },
};
