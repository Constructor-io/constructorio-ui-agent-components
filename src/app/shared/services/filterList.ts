import type { IFilterExpression, IListingPageContext } from '@src/types';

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
