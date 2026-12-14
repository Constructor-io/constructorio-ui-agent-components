// cspell:ignore gizeh footbed
/**
 * `/v1/agent_insights/recommendations/zero_state` bodies shaped as the RFC's Example 1: the
 * `pdp_alternatives` pod with a heading, two item sets (one resolving a module-only tile) and a
 * note. Tiles carry an image, URL and price, since a tile without a name and image is dropped.
 */

export const POD_RESULT_ID = 'pod-result-1';

type Body = Record<string, unknown> & {
  item_results: Array<Record<string, unknown>>;
  headings: Array<Record<string, unknown>>;
  item_set_lists: Array<Record<string, unknown>>;
  item_note_lists: Array<Record<string, unknown>>;
};

/** One result tile, as `response.results` and an item_sets event's `results` carry it. */
export function tile(
  id: string,
  name: string,
  { variationId, strategy = 'alternative_items', price = 100 } = {} as {
    variationId?: string;
    strategy?: string;
    price?: number;
  }
) {
  return {
    value: name,
    data: {
      id,
      ...(variationId && { variation_id: variationId }),
      image_url: `https://example.com/${id}.jpg`,
      url: `https://example.com/${id}`,
      price,
    },
    strategy: { id: strategy },
  };
}

/** The products each tile maps to, as the pod renders them. */
export const products = {
  madrid: {
    itemName: 'Madrid Big Buckle',
    imageUrl: 'https://example.com/madrid-bb.jpg',
    url: 'https://example.com/madrid-bb',
    price: 120,
    itemId: 'madrid-bb',
    strategyId: 'alternative_items',
  },
  arizona: {
    itemName: 'Arizona EVA',
    imageUrl: 'https://example.com/arizona-eva.jpg',
    url: 'https://example.com/arizona-eva',
    price: 50,
    itemId: 'arizona-eva',
    variationId: 'arizona-eva-black',
    strategyId: 'alternative_items',
  },
  boston: {
    itemName: 'Boston Suede',
    imageUrl: 'https://example.com/boston.jpg',
    url: 'https://example.com/boston',
    price: 160,
    itemId: 'boston',
    strategyId: 'alternative_items',
  },
  gizeh: {
    itemName: 'Gizeh Gold',
    imageUrl: 'https://example.com/gizeh-gold.jpg',
    url: 'https://example.com/gizeh-gold',
    price: 110,
    itemId: 'gizeh-gold',
    strategyId: 'module_generated',
  },
};

/** RFC Example 1, as a fresh object a test may change. */
export function exampleBody(): Body {
  return {
    result_id: 'response-1',
    status: 'complete',
    item_results: [
      {
        result_id: POD_RESULT_ID,
        title: 'You might also consider',
        request: {
          type: 'recommendations',
          pod_id: 'pdp_alternatives',
          params: { item_id: 'arizona-suede', module_types: ['item_sets'] },
        },
        response: {
          result_id: POD_RESULT_ID,
          pod: {
            id: 'pdp_alternatives',
            display_name: 'You might also consider',
          },
          results: [
            tile('madrid-bb', 'Madrid Big Buckle', { price: 120 }),
            tile('arizona-eva', 'Arizona EVA', {
              variationId: 'arizona-eva-black',
              price: 50,
            }),
            tile('boston', 'Boston Suede', { price: 160 }),
          ],
          total_num_results: 3,
          module_type: 'item_sets',
        },
      },
    ],
    headings: [
      {
        target_result_id: POD_RESULT_ID,
        title: 'Other ways to go',
        description: 'Same easy slip-on, different strengths.',
      },
    ],
    item_set_lists: [
      {
        target_result_id: POD_RESULT_ID,
        selection: 'single',
        item_sets: [
          {
            id: 'dressier',
            label: 'Dressier',
            description: 'Polished buckles for a night out.',
            items: [{ item_id: 'madrid-bb' }, { item_id: 'gizeh-gold' }],
          },
          {
            id: 'for_water',
            label: 'For water',
            description: 'Rinse off and go.',
            items: [
              { item_id: 'arizona-eva', variation_id: 'arizona-eva-black' },
              { item_id: 'boston' },
            ],
          },
        ],
        results: [
          tile('gizeh-gold', 'Gizeh Gold', {
            strategy: 'module_generated',
            price: 110,
          }),
        ],
      },
    ],
    item_note_lists: [
      {
        target_result_id: POD_RESULT_ID,
        item_notes: [
          {
            item_id: 'arizona-eva',
            variation_id: 'arizona-eva-black',
            text: 'Waterproof EVA, same footbed.',
          },
        ],
      },
    ],
  };
}

/** The same pod without a module: no `module_type`, so its module events are dropped. */
export function classicBody(): Body {
  const body = exampleBody();
  const response = body.item_results[0].response as Record<string, unknown>;
  delete response.module_type;
  return body;
}
