import type {
  IFilterExpression,
  IListingPageContext,
  IRefinementChoice,
} from '../../../types/queryRefinement';

import type { AgentStreamResultItem } from './agentStreamTypes';

/**
 * One entry of a Constructor search response's `agentic_promises`, as search sent it: a request
 * to an agent_insights endpoint that search wrote for the query, filters and shopper it served.
 * Send it as it is; don't build or change it.
 */
export interface AgentInsightsPromise {
  /** The slot the promise fills, e.g. `search_ai_overview`, and its label. */
  pod: { id: string; display_name?: string };
  /** The agent_insights mode, e.g. `search`. */
  mode?: string;
  /** Always `POST`. */
  method?: string;
  /** Ready to call: carries `key`, the shopper identity sent to search, and `parent_result_id`. */
  callback_url: string;
  /** The request body, sent as JSON without changes. */
  body: unknown;
}

/**
 * What `streamAgentInsights` sends: a body to a URL that already carries the key and the shopper's
 * identity. A search promise is one, as search wrote it; Query Refinement builds its own.
 */
export type AgentInsightsRequest = Pick<
  AgentInsightsPromise,
  'callback_url' | 'method' | 'body'
>;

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
