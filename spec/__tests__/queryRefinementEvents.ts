import type { AgentInsightsEvent } from '@src/app/shared/services/agentInsightsTypes';
import type {
  IFilterExpression,
  IListingPageContext,
  IRefinementChoice,
} from '@src/types';

/** The integration guide's example: a search for "sneakers" filtered to men. */
export const sneakers: IListingPageContext = {
  page_type: 'plp',
  search_term: 'sneakers',
  filters: { facet_gender: ['men'] },
};

/** The same listing after "white ones under 1000", as the API reports it. */
export const refinedSneakers: IListingPageContext = {
  page_type: 'plp',
  search_term: 'sneakers',
  filters: [
    { name: 'facet_gender', value: ['men'] },
    { name: 'facet_color', value: ['white'] },
    { name: 'price', value: ['0-1000'] },
  ],
};

export const addedFilters: IFilterExpression[] = [
  { name: 'facet_color', value: ['white'] },
  { name: 'price', value: ['0-1000'] },
];

export const brandChoices: IRefinementChoice[] = [
  { label: 'Nike', filter: { name: 'brand', value: ['Nike'] } },
  { label: 'Adidas', filter: { name: 'brand', value: ['Adidas'] } },
  { label: 'New Balance', filter: { name: 'brand', value: ['New Balance'] } },
];

const base = { resultId: 'r1', threadId: 't1' };

export const qrStart: AgentInsightsEvent = { type: 'start', ...base };
export const qrEnd: AgentInsightsEvent = { type: 'end', ...base };

export function qrMessage(text: string): AgentInsightsEvent {
  return { type: 'message', ...base, text };
}

export function qrItemResults(
  pageContext: IListingPageContext,
  change: { added?: IFilterExpression[]; removed?: IFilterExpression[] } = {},
  names: string[] = ['Air Max', 'Superstar']
): AgentInsightsEvent {
  return {
    type: 'item_results',
    ...base,
    title: '',
    searchResultId: 's1',
    results: names.map((name) => ({
      value: name,
      data: {
        id: `id-${name}`,
        image_url: `https://example.com/${name}.jpg`,
        url: `/p/${name}`,
        price: 100,
      },
    })),
    listing: {
      pageContext,
      added: change.added ?? [],
      removed: change.removed ?? [],
    },
  };
}

export function qrChips(
  question: string,
  choices: IRefinementChoice[] = brandChoices
): AgentInsightsEvent {
  return { type: 'follow_up_refinement', ...base, question, choices };
}

export function qrServerError(message = 'boom'): AgentInsightsEvent {
  return { type: 'server_error', ...base, statusCode: 500, message };
}

/** The guide's typed refinement, start to end. */
export function refinedTurn(): AgentInsightsEvent[] {
  return [
    qrStart,
    qrMessage('White sneakers for men under 1000, from Nike, Adidas and more.'),
    qrItemResults(refinedSneakers, { added: addedFilters }),
    qrChips('Any brand in mind?'),
    qrEnd,
  ];
}
