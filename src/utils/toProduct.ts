import type { AgentStreamResultItem } from '../app/services/agentStreamTypes';
import type { IProduct } from '../types';

/** The item's color, from a facet named "color" in any case. */
function colorOf(item: AgentStreamResultItem): string | undefined {
  const facet = item.data?.facets?.find(
    (candidate) => candidate.name?.toLowerCase() === 'color'
  );
  const value = facet?.values?.[0];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/** Maps one agent result to a product card, or `null` when it has no name or image to show. */
export default function toProduct(
  item: AgentStreamResultItem
): IProduct | null {
  const itemName = typeof item.value === 'string' ? item.value.trim() : '';
  const imageUrl = item.data?.image_url ?? '';
  if (!itemName || !imageUrl) return null;
  const price = item.data?.price ?? 0;
  const fullPrice = item.data?.full_price;
  const color = colorOf(item);
  return {
    itemName,
    imageUrl,
    price,
    url: item.data?.url ?? '',
    ...(item.data?.id && { itemId: item.data.id }),
    ...(item.data?.variation_id && { variationId: item.data.variation_id }),
    ...(item.strategy?.id && { strategyId: item.strategy.id }),
    ...(typeof fullPrice === 'number' && fullPrice > price && { fullPrice }),
    ...(color && { color }),
  };
}
