import type { IProduct } from '@src/types';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

/**
 * A price as the cards show it by default: US dollars, such as `$79.00`. A site in another currency
 * or locale passes `callbacks.formatPrice`.
 */
export default function formatPrice(price: number): string {
  return usd.format(price);
}

/** A product's price on its card: the site's `formatPrice` when it passes one, else the default. */
export function priceOf(
  product: IProduct,
  siteFormatPrice?: (product: IProduct) => string
): string {
  return siteFormatPrice
    ? siteFormatPrice(product)
    : formatPrice(product.price);
}
