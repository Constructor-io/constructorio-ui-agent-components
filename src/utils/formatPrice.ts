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
