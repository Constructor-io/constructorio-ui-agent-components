import type { IFilterExpression } from '@src/types';
import formatPrice from '@src/utils/formatPrice';

/** A price range's bound in dollars, like the cards' prices; any other bound as it came. */
function rangeBound(filter: IFilterExpression, bound: number | string): string {
  const value = Number(bound);
  return /price/i.test(filter.name) && Number.isFinite(value)
    ? formatPrice(value).replace(/\.00$/, '')
    : String(bound);
}

/** An active filter's default label: its values joined with commas, or `min–max` for a range. */
export default function defaultFilterLabel(filter: IFilterExpression): string {
  if (filter.range) {
    return `${rangeBound(filter, filter.range[0])}–${rangeBound(filter, filter.range[1])}`;
  }
  return (filter.value ?? []).join(', ');
}
