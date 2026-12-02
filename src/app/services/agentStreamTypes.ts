/** One product in an agent response's `results`. */
export interface AgentStreamResultItem {
  value?: string;
  data?: {
    id?: string;
    variation_id?: string;
    image_url?: string;
    url?: string;
    price?: number;
    /** The price before any discount. Above `price` when the item is on sale. */
    full_price?: number;
    facets?: Array<{ name?: string; values?: unknown[] }>;
  };
  /** The strategy that picked the item, on recommendations results. */
  strategy?: { id?: string };
}
