import type {
  IFilterExpression,
  IListingPageContext,
  IRefinementChoice,
} from '@src/types';

import type { AgentStreamResultItem } from './agentStreamTypes';

interface AgentInsightsEventBase {
  /** The response's id, the same on every event of one response. */
  resultId: string;
  /** The conversation thread, when the response opened or continued one. */
  threadId?: string;
}

/**
 * The stream events a component acts on, with camel-cased fields. A listing's `pageContext` keeps
 * the API's own shape, since it is sent back as the next request's `page_context`. Events the
 * library doesn't use (`article_reference`, `clarification_quiz`, …) are dropped.
 */
export type AgentInsightsEvent =
  | (AgentInsightsEventBase & { type: 'start' })
  | (AgentInsightsEventBase & { type: 'message'; text: string })
  | (AgentInsightsEventBase & {
      type: 'item_results';
      title: string;
      /** The id of the search or browse response that produced these results. */
      searchResultId?: string;
      results: AgentStreamResultItem[];
      /** Query Refinement only: the refined listing these results belong to. */
      listing?: {
        pageContext: IListingPageContext;
        added: IFilterExpression[];
        removed: IFilterExpression[];
      };
    })
  | (AgentInsightsEventBase & {
      type: 'follow_up_refinement';
      question: string;
      /** The chips, each applying one filter value. */
      choices: IRefinementChoice[];
    })
  | (AgentInsightsEventBase & {
      type: 'server_error';
      statusCode: number;
      message: string;
    })
  | (AgentInsightsEventBase & { type: 'end' });
