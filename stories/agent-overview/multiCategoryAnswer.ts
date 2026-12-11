import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import { DEMO_API_KEY } from './fixtures';

/** Products from the demo index, as the stories' fixed answer shows them. */
interface DemoProduct {
  name: string;
  imageUrl: string;
  url: string;
  price: number;
}

/**
 * Several categories of several products each. The demo index answers every search with one product
 * per category, so this answer is fixed: it is served from a `data:` URL, in the agent's own
 * event-stream format.
 */
const CATEGORIES: Array<{ title: string; products: DemoProduct[] }> = [
  {
    title: 'Casual Shirts',
    products: [
      {
        name: 'The Stretch Everyday Shirt (Breezy Blue Ripley Plaid)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/WOVEN-CASUAL-SHIRT_BUTTON-DOWN-WOVEN-SHIRT_BSH01760SY1785_3_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/CSHRT00586-breezy%20blue%20ripley%20plaid',
        price: 59.0,
      },
      {
        name: 'The Desk To Dinner Shirt (Blue Texture)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/DRESS-SHIRT_DRESS-SHIRT_BSH01725SBOW86_3_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/DSHRT00176-blue%20texture',
        price: 99.0,
      },
      {
        name: 'Easy Linen Shirt (Blue Ripley Plaid)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/WOVEN-CASUAL-SHIRT_BUTTON-DOWN-WOVEN-SHIRT_BSH10936SB1659_3_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/CSHRT00630-blue%20ripley%20plaid',
        price: 69.0,
      },
      {
        name: 'Jetsetter Stretch Dress Shirt (Rose Stain Floral)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/DRESS-SHIRT_DRESS-SHIRT_BSH00550SP1716_3_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/DSHRT00147-rose%20stain%20floral',
        price: 89.0,
      },
    ],
  },
  {
    title: 'Chinos',
    products: [
      {
        name: 'Stretch Washed Chino 2.0 (The Khakis)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT10629S1050G_3_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/PANTS00262-the%20khakis',
        price: 99.0,
      },
      {
        name: 'Stretch Washed Chino 2.0 (Deep Navy)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT10629S0001B_1_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/PANTS00262-deep%20navy',
        price: 99.0,
      },
      {
        name: 'Stretch Washed Chino 2.0 (Graphites)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT10629S1052G_1_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/PANTS00262-graphites',
        price: 99.0,
      },
      {
        name: 'Italian Stretch Chinos (Khaki Seersucker)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/PANT_CHINO-PANT_BPT05342SK1852_1_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/PANTS00199-khaki%20seersucker',
        price: 109.0,
      },
    ],
  },
  {
    title: 'Shorts',
    products: [
      {
        name: 'Performance Link Shorts (Heather Grey)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/SHORT_ACTIVE-SHORT_GSR00472D1133G-32-9_1_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/SHORT00090-heather%20grey',
        price: 89.0,
      },
      {
        name: 'Performance Link Shorts (Navy)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/SHORT_ACTIVE-SHORT_GSR00472D1092N-32-7_3_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/SHORT00090-navy',
        price: 89.0,
      },
      {
        name: 'Performance Link Shorts (Heather Azure Blue)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/SHORT_ACTIVE-SHORT_GSR00472D1194B-32-7_3_category.jpg',
        url: 'https://demos.constructor.io/tikus/product/SHORT00090-heather%20azure%20blue',
        price: 59.0,
      },
      {
        name: 'Easy Lightweight Shorts (Fossil)',
        imageUrl:
          'https://constructorio-integrations.s3.amazonaws.com/tikus-threads/2022-06-29/SHORT_NOVELTY-SHORT_BSR00469N1129K-M-9_40_outfitter.jpg',
        url: 'https://demos.constructor.io/tikus/product/SHORT00091-fossil',
        price: 79.0,
      },
    ],
  },
];

const MESSAGE =
  'A relaxed summer wardrobe: easy shirts, chinos that work from desk to dinner, and shorts for the weekend.';

function event(name: string, data: object): string {
  return `event: ${name}\ndata: ${JSON.stringify({ result_id: 'demo', ...data })}\n\n`;
}

const stream = [
  event('start', {}),
  event('message', { text: MESSAGE }),
  ...CATEGORIES.map((category, index) =>
    event('item_results', {
      title: category.title,
      response: {
        result_id: `demo-${index}`,
        results: category.products.map((product) => ({
          value: product.name,
          data: {
            id: product.url,
            image_url: product.imageUrl,
            url: product.url,
            price: product.price,
          },
        })),
      },
    })
  ),
  event('end', {}),
].join('');

/** The search the fixed answer is for. */
export const multiCategoryFixedSearch = 'summer wardrobe';

/**
 * A Constructor client whose agent requests are answered by the fixed stream above, without calling
 * the agent. Its other requests (tracking) go to the network as usual.
 */
export function multiCategoryClient(): ConstructorIOClient {
  return new ConstructorIOClient({
    apiKey: DEMO_API_KEY,
    fetch: (input: string, init?: RequestInit) =>
      input.includes('/v1/agent_insights/')
        ? Promise.resolve(
            new Response(stream, {
              headers: { 'Content-Type': 'text/event-stream' },
            })
          )
        : fetch(input, init),
  });
}
