import type { IFilterExpression } from '@src/types';
import formatPrice from '@src/utils/formatPrice';

/** A price range's bound in dollars, like the cards' prices; any other bound as it came. */
function rangeBound(filter: IFilterExpression, bound: number | string): string {
  const value = Number(bound);
  return /price/i.test(filter.name) && Number.isFinite(value)
    ? formatPrice(value).replace(/\.00$/, '')
    : String(bound);
}

/** A range sent as one value, such as a price facet's `0-1000`. */
const RANGE_VALUE = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/;

function rangeLabel(
  filter: IFilterExpression,
  min: number | string,
  max: number | string
): string {
  return `${rangeBound(filter, min)}–${rangeBound(filter, max)}`;
}

/**
 * An active filter's default label: its values joined with commas, or `min–max` for a range, given
 * as a range or as a price facet's single `min-max` value.
 */
export default function defaultFilterLabel(filter: IFilterExpression): string {
  if (filter.range) return rangeLabel(filter, filter.range[0], filter.range[1]);
  const values = filter.value ?? [];
  const range = values.length === 1 ? RANGE_VALUE.exec(values[0]) : null;
  if (range && /price/i.test(filter.name)) {
    return rangeLabel(filter, range[1], range[2]);
  }
  return values.join(', ');
}
