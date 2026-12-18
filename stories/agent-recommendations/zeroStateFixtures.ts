// TODO: remove once POST /v1/agent_insights/recommendations/zero_state is served for the demo key.
// Until then the Recommendations stories answer that request with these bodies, shaped as the
// RFC's examples (a pod with item sets, a heading and notes; a classic pod) but with demo-catalog
// products, so the module can be seen and checked in Storybook.
// cspell:disable

import { installRecommendationsZeroState } from './sdkRecommendationsZeroState';

/** A pod with the `item_sets` module: a heading, two item sets, a module-only tile and notes. */
export const modulePodBody = {
  result_id: 'fixture-response',
  status: 'complete',
  item_results: [
    {
      result_id: 'fixture-pod',
      title: 'Complete the look',
      request: {
        type: 'recommendations',
        pod_id: 'complementary_items',
        params: {
          item_id: 'CSHRT00585-blue black seersucker check',
          module_types: ['item_sets'],
        },
      },
      response: {
        result_id: 'fixture-pod',
        pod: {
          id: 'complementary_items',
          display_name: 'Complete the look',
        },
        results: [
          {
            data: {
              id: 'PANTS00262-deep navy',
              variation_id: 'BPT10629A0001B3030',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT10629S0001B_1_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/PANTS00262-deep%20navy',
              price: 99,
            },
            value: 'Stretch Washed Chino 2.0 (Deep Navy)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'PANTS00159-tuesday black',
              variation_id: '20727-BK389-31X30',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_DRESS-PANT_BWB00288SBK389_1_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/PANTS00159-tuesday%20black',
              price: 119,
            },
            value: 'Stretch Weekday Warrior Dress Pants (Tuesday Black)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'PANTS00262-graphites',
              variation_id: 'BPT10629A1052G2830',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT10629S1052G_1_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/PANTS00262-graphites',
              price: 99,
            },
            value: 'Stretch Washed Chino 2.0 (Graphites)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'SHORT00085-the khakis',
              variation_id: 'BSR10877A1050G297',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/SHORT_CHINO-SHORT_BSR10877D1050G-32-7_3_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/SHORT00085-the%20khakis',
              price: 89,
            },
            value: 'Stretch Washed Chino Short 2.0 (The Khakis)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'CSHRT00585-solid white oxford',
              variation_id: 'BSH01757D1176WLL',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/WOVEN-CASUAL-SHIRT_BUTTON-DOWN-WOVEN-SHIRT_BSH01757S1176W_3_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/CSHRT00585-solid%20white%20oxford',
              price: 79,
            },
            value: 'Stretch Riviera Short Sleeve Shirt (Solid White Oxford)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'GOLFG00102-daphne blue stripe',
              variation_id: 'GKT10928DB1801L',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/KNIT-CASUAL-SHIRT_POLO-SHIRT_GKT10928SB1801_3_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/GOLFG00102-daphne%20blue%20stripe',
              price: 49,
            },
            value: 'The Performance Golf Polo (Daphne Blue Stripe)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
        ],
        total_num_results: 6,
        module_type: 'item_sets',
      },
    },
  ],
  headings: [
    {
      target_result_id: 'fixture-pod',
      title: 'Wear it your way',
      description: 'Pieces that go with the seersucker check.',
    },
  ],
  item_set_lists: [
    {
      target_result_id: 'fixture-pod',
      selection: 'single',
      item_sets: [
        {
          id: 'c_weekend',
          label: 'For the weekend',
          description: 'Easy pieces for days off.',
          items: [
            {
              item_id: 'SHORT00085-the khakis',
              variation_id: 'BSR10877A1050G297',
            },
            {
              item_id: 'GOLFG00102-daphne blue stripe',
              variation_id: 'GKT10928DB1801L',
            },
            {
              item_id: 'DENIM00035-rockville charcoal',
              variation_id: '27719-BK746-28X30',
            },
          ],
        },
        {
          id: 'c_office',
          label: 'For the office',
          description: 'Smart enough for a meeting.',
          items: [
            {
              item_id: 'PANTS00159-tuesday black',
              variation_id: '20727-BK389-31X30',
            },
            {
              item_id: 'PANTS00262-graphites',
              variation_id: 'BPT10629A1052G2830',
            },
            {
              item_id: 'CSHRT00585-solid white oxford',
              variation_id: 'BSH01757D1176WLL',
            },
          ],
        },
      ],
      results: [
        {
          data: {
            id: 'DENIM00035-rockville charcoal',
            variation_id: '27719-BK746-28X30',
            image_url:
              'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/DENIM_5-POCKET-JEAN_27719-BK746_1_category.jpg',
            url: 'https://demos.constructor.io/tikus/product/DENIM00035-rockville%20charcoal',
            price: 99,
          },
          value: 'Extra Stretch Travel Jeans (Rockville Charcoal)',
          is_slotted: false,
          labels: {},
          strategy: {
            id: 'module_generated',
          },
        },
      ],
    },
  ],
  item_note_lists: [
    {
      target_result_id: 'fixture-pod',
      item_notes: [
        {
          item_id: 'SHORT00085-the khakis',
          variation_id: 'BSR10877A1050G297',
          text: 'Same easy fit, for warm days.',
        },
        {
          item_id: 'DENIM00035-rockville charcoal',
          variation_id: '27719-BK746-28X30',
          text: 'Dark wash dresses the shirt down.',
        },
      ],
    },
  ],
};

/** The same pod served classic: no module events. */
export const classicPodBody = {
  result_id: 'fixture-classic-response',
  status: 'complete',
  item_results: [
    {
      result_id: 'fixture-classic-pod',
      title: 'You may also like',
      request: {
        type: 'recommendations',
        pod_id: 'complementary_items',
      },
      response: {
        result_id: 'fixture-classic-pod',
        pod: {
          id: 'complementary_items',
          display_name: 'You may also like',
        },
        results: [
          {
            data: {
              id: 'PANTS00262-deep navy',
              variation_id: 'BPT10629A0001B3030',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT10629S0001B_1_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/PANTS00262-deep%20navy',
              price: 99,
            },
            value: 'Stretch Washed Chino 2.0 (Deep Navy)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'PANTS00159-tuesday black',
              variation_id: '20727-BK389-31X30',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_DRESS-PANT_BWB00288SBK389_1_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/PANTS00159-tuesday%20black',
              price: 119,
            },
            value: 'Stretch Weekday Warrior Dress Pants (Tuesday Black)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'PANTS00262-graphites',
              variation_id: 'BPT10629A1052G2830',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT10629S1052G_1_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/PANTS00262-graphites',
              price: 99,
            },
            value: 'Stretch Washed Chino 2.0 (Graphites)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'SHORT00085-the khakis',
              variation_id: 'BSR10877A1050G297',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/SHORT_CHINO-SHORT_BSR10877D1050G-32-7_3_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/SHORT00085-the%20khakis',
              price: 89,
            },
            value: 'Stretch Washed Chino Short 2.0 (The Khakis)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'CSHRT00585-solid white oxford',
              variation_id: 'BSH01757D1176WLL',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/WOVEN-CASUAL-SHIRT_BUTTON-DOWN-WOVEN-SHIRT_BSH01757S1176W_3_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/CSHRT00585-solid%20white%20oxford',
              price: 79,
            },
            value: 'Stretch Riviera Short Sleeve Shirt (Solid White Oxford)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
          {
            data: {
              id: 'GOLFG00102-daphne blue stripe',
              variation_id: 'GKT10928DB1801L',
              image_url:
                'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/KNIT-CASUAL-SHIRT_POLO-SHIRT_GKT10928SB1801_3_category.jpg',
              url: 'https://demos.constructor.io/tikus/product/GOLFG00102-daphne%20blue%20stripe',
              price: 49,
            },
            value: 'The Performance Golf Polo (Daphne Blue Stripe)',
            is_slotted: false,
            labels: {},
            strategy: {
              id: 'complementary_items',
            },
          },
        ],
        total_num_results: 6,
      },
    },
  ],
};

const ZERO_STATE_PATH = '/v1/agent_insights/recommendations/zero_state';

/** The pod id the classic fixture answers; every other pod gets the module fixture. */
export const CLASSIC_POD_ID = 'classic_items';

/** The pod id that gets the module fixture with "For the weekend" selected on load. */
export const DEFAULT_SET_POD_ID = 'weekend_items';

const defaultSetPodBody = {
  ...modulePodBody,
  item_set_lists: modulePodBody.item_set_lists.map((list) => ({
    ...list,
    default_item_set_id: 'c_weekend',
  })),
};

function bodyFor(podId: string | undefined) {
  if (podId === CLASSIC_POD_ID) return classicPodBody;
  return podId === DEFAULT_SET_POD_ID ? defaultSetPodBody : modulePodBody;
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}

function podIdOf(init?: RequestInit): string | undefined {
  try {
    const body = JSON.parse(
      typeof init?.body === 'string' ? init.body : '{}'
    ) as {
      parameters?: { pod_id?: string };
    };
    return body.parameters?.pod_id;
  } catch {
    return undefined;
  }
}

/**
 * A story `beforeEach` that answers the pod's zero_state request, by its `pod_id`, and passes every
 * other request through, restoring `fetch` after the story. One answer for every story on a docs
 * page, which renders them all at once. Also stands in for the JS client's zero_state method
 * until client-js ships it.
 */
export function answerZeroState() {
  const removeMethod = installRecommendationsZeroState();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    if (!urlOf(input).includes(ZERO_STATE_PATH)) return realFetch(input, init);
    const body = bodyFor(podIdOf(init));
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
  };
  return () => {
    globalThis.fetch = realFetch;
    removeMethod();
  };
}
