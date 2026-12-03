import type {
  IFilterExpression,
  IListingChange,
  IListingPageContext,
  IQueryRefinementProps,
  IRefinementChoice,
} from '../../types';
import version from '../../version';

import { streamAgentInsights } from './agentInsightsClient';
import type {
  AgentInsightsEvent,
  AgentInsightsRequest,
} from './agentInsightsTypes';

const DEFAULT_SERVICE_URL = 'https://agent.cnstrc.com';
const PATH = '/v1/agent_insights/query_refinement';

/** Who is refining: the key and the shopper identity sent with every refinement. */
export interface QueryRefinementIdentity {
  apiKey: string;
  clientId?: string;
  sessionId?: number;
  userId?: string;
  segments?: string[];
  testCells?: Record<string, string>;
  serviceUrl: string;
}

type IdentityProps = Pick<
  IQueryRefinementProps,
  'cioJsClient' | 'apiKey' | 'clientId' | 'sessionId' | 'userId'
>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const asString = (value: unknown) =>
  typeof value === 'string' && value !== '' ? value : undefined;

/**
 * The key and shopper identity, from the site's Constructor client (the options its agent module
 * reads, so refinements carry the same identity as the site's searches and events) or from explicit
 * props. Null without a key. A client is never created here: it would pull the whole client library
 * into the JavaScript bundle, and it can't run on a server.
 */
export function resolveIdentity(
  props: IdentityProps
): QueryRefinementIdentity | null {
  const client = props.cioJsClient;
  const options: Record<string, unknown> | null = isObject(client)
    ? isObject(client.agent) && isObject(client.agent.options)
      ? client.agent.options
      : isObject(client.options)
        ? client.options
        : null
    : null;

  const source = options ?? {
    apiKey: props.apiKey,
    clientId: props.clientId,
    sessionId: props.sessionId,
    userId: props.userId,
  };
  const apiKey = asString(source.apiKey);
  if (!apiKey) return null;

  const userId =
    typeof source.userId === 'number'
      ? String(source.userId)
      : asString(source.userId);
  return {
    apiKey,
    ...(asString(source.clientId) && { clientId: source.clientId as string }),
    ...(typeof source.sessionId === 'number' && {
      sessionId: source.sessionId,
    }),
    ...(userId && { userId }),
    ...(Array.isArray(source.segments) &&
      source.segments.length > 0 && { segments: source.segments as string[] }),
    ...(isObject(source.testCells) &&
      Object.keys(source.testCells).length > 0 && {
        testCells: source.testCells as Record<string, string>,
      }),
    serviceUrl: asString(source.agentServiceUrl) ?? DEFAULT_SERVICE_URL,
  };
}

/** One refinement turn: the listing on screen, and the shopper's words when they typed some. */
export function buildRequest(args: {
  identity: QueryRefinementIdentity;
  pageContext: IListingPageContext;
  shopperInput?: string;
  threadId?: string | null;
  parentResultId?: string;
}): AgentInsightsRequest {
  const { identity, pageContext, threadId, parentResultId } = args;
  const params = new URLSearchParams({
    key: identity.apiKey,
    c: `cio-ui-agent-components-query-refinement-${version}`,
  });
  if (identity.clientId) params.set('i', identity.clientId);
  if (identity.sessionId !== undefined) {
    params.set('s', String(identity.sessionId));
  }
  if (identity.userId) params.set('ui', identity.userId);
  identity.segments?.forEach((segment) => params.append('us', segment));
  Object.entries(identity.testCells ?? {}).forEach(([cell, value]) =>
    params.set(`ef-${cell}`, value)
  );
  if (threadId) params.set('thread_id', threadId);
  if (parentResultId) params.set('parent_result_id', parentResultId);

  const shopperInput = args.shopperInput?.trim();
  return {
    callback_url: `${identity.serviceUrl.replace(/\/$/, '')}${PATH}?${params}`,
    method: 'POST',
    body: {
      ...(shopperInput && { shopper_input: shopperInput }),
      page_context: pageContext,
    },
  };
}

/** A listing's filters as expressions, whichever form the site sent them in. */
export function toFilterList(
  filters: IListingPageContext['filters'],
  matchTypes: Record<string, string> = {}
): IFilterExpression[] {
  if (!filters) return [];
  if (Array.isArray(filters)) return filters;
  return Object.entries(filters).map(([name, value]) => {
    const matchType = matchTypes[name];
    return {
      name,
      value: Array.isArray(value) ? value : [value],
      ...(matchType && {
        match_type: matchType as IFilterExpression['match_type'],
      }),
    };
  });
}

/**
 * The listing after a chip tap: the chip's filter replaces the editable filter with the same name,
 * or is added. A fixed filter (`match_type` `all` or `none`) is never changed.
 */
export function applyChoice(
  pageContext: IListingPageContext,
  choice: IRefinementChoice
): IListingPageContext {
  const { filters, filter_match_types: matchTypes, ...rest } = pageContext;
  const list = toFilterList(filters, matchTypes);
  const index = list.findIndex(
    (filter) =>
      filter.name === choice.filter.name &&
      (!filter.match_type || filter.match_type === 'any')
  );
  const next =
    index === -1
      ? [...list, choice.filter]
      : list.map((filter, i) => (i === index ? choice.filter : filter));
  return { ...rest, filters: next };
}

/** A filter's identity by value: the same whatever the order of its values. */
export function filterKey(filter: IFilterExpression): string {
  return JSON.stringify([
    filter.name,
    filter.value ? [...filter.value].map(String).sort() : null,
    filter.range ? filter.range.map(String) : null,
    filter.match_type ?? 'any',
  ]);
}

/**
 * A listing's identity, the same for the list and object forms of its filters and for any filter
 * order. A site that reshapes the listing it was given before passing it back still matches it.
 */
export function listingKey(pageContext: IListingPageContext | null): string {
  if (!pageContext) return '';
  const filters = toFilterList(
    pageContext.filters,
    pageContext.filter_match_types
  )
    .map(filterKey)
    .sort();
  return JSON.stringify([
    pageContext.search_term ?? '',
    pageContext.browse_filter
      ? `${pageContext.browse_filter.name}=${pageContext.browse_filter.value}`
      : '',
    filters,
  ]);
}

/**
 * The filters `after` has that `before` doesn't, and the reverse; a filter whose value changed is in
 * both. Compared by value, so the two forms of one listing differ in nothing.
 */
export function diffListings(
  before: IListingPageContext | null,
  after: IListingPageContext
): IListingChange {
  const list = (pageContext: IListingPageContext | null) =>
    toFilterList(pageContext?.filters, pageContext?.filter_match_types);
  const beforeList = list(before);
  const afterList = list(after);
  const beforeIds = new Set(beforeList.map(filterKey));
  const afterIds = new Set(afterList.map(filterKey));
  return {
    added: afterList.filter((filter) => !beforeIds.has(filterKey(filter))),
    removed: beforeList.filter((filter) => !afterIds.has(filterKey(filter))),
  };
}

/** Whether two listings are the same search or category, whatever their filters. */
export function sameScope(
  a: IListingPageContext | null,
  b: IListingPageContext | null
): boolean {
  if (!a || !b) return false;
  return (
    (a.search_term ?? '') === (b.search_term ?? '') &&
    (a.browse_filter?.value ?? '') === (b.browse_filter?.value ?? '')
  );
}

/** Streams one refinement turn. */
export function streamQueryRefinement(
  request: AgentInsightsRequest,
  signal?: AbortSignal,
  onActivity?: () => void
): AsyncGenerator<AgentInsightsEvent> {
  return streamAgentInsights(request, { signal, onActivity });
}
