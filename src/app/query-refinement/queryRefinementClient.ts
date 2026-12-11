import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type {
  IFilterExpression,
  IListingChange,
  IListingPageContext,
  IRefinementChoice,
} from '@src/types';

import { streamInsights } from '../shared/services/agentInsightsClient';
import type { AgentInsightsEvent } from '../shared/services/agentInsightsTypes';
import { toFilterList } from '../shared/services/filterList';

export { toFilterList };

/** Whether the shopper may change a filter: a fixed one (`match_type` `all` or `none`) is the site's. */
export function isEditable(filter: IFilterExpression): boolean {
  return !filter.match_type || filter.match_type === 'any';
}

/**
 * The listing after a chip tap: the chip's filter replaces the editable filter with the same name,
 * or is added. A fixed filter is never changed.
 */
export function applyChoice(
  pageContext: IListingPageContext,
  choice: IRefinementChoice
): IListingPageContext {
  const { filters, filter_match_types: matchTypes, ...rest } = pageContext;
  const list = toFilterList(filters, matchTypes);
  const index = list.findIndex(
    (filter) => filter.name === choice.filter.name && isEditable(filter)
  );
  const next =
    index === -1
      ? [...list, choice.filter]
      : list.map((filter, i) => (i === index ? choice.filter : filter));
  return { ...rest, filters: next };
}

/** The listing without one of its editable filters, matched by value. A fixed filter stays. */
export function removeFilter(
  pageContext: IListingPageContext,
  filter: IFilterExpression
): IListingPageContext {
  const { filters, filter_match_types: matchTypes, ...rest } = pageContext;
  const key = filterKey(filter);
  const list = toFilterList(filters, matchTypes).filter(
    (each) => !isEditable(each) || filterKey(each) !== key
  );
  return { ...rest, filters: list };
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

/** Streams one refinement turn: the listing on screen, and the shopper's words when they typed some. */
export function streamQueryRefinement(
  client: ConstructorIOClient,
  turn: {
    pageContext: IListingPageContext;
    shopperInput?: string;
    threadId?: string | null;
  },
  signal?: AbortSignal,
  onActivity?: () => void
): AsyncGenerator<AgentInsightsEvent> {
  return streamInsights(
    client,
    'query-refinement',
    { mode: 'query_refinement', ...turn },
    { signal, onActivity }
  );
}
