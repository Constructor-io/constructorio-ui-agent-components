import type { IProduct } from '@src/types';
import defaultFormatPrice from '@src/utils/formatPrice';

import PlusSVG from '../shared/components/icons/PlusSVG';

interface IOverviewProductsProps {
  products: IProduct[];
  /** Accessible name of the list. */
  label: string;
  getProductUrl?: (product: IProduct) => string;
  formatPrice?: (product: IProduct) => string;
  onProductClick?: (event: React.MouseEvent, product: IProduct) => void;
  /** A round add-to-cart button beside each card's price, when the site handles it. */
  addToCart?: {
    text: string;
    onClick: (event: React.MouseEvent, product: IProduct) => void;
  };
}

/**
 * The overview's products as compact cards: the photo fills the card's left side, beside the
 * label, name and price. The cards share the row's width, and the row scrolls sideways when they
 * don't fit, so the overview stays one short row above the site's results.
 */
export default function OverviewProducts({
  products,
  label,
  getProductUrl,
  formatPrice,
  onProductClick,
  addToCart,
}: IOverviewProductsProps) {
  return (
    <ul className="cio-agent-overview-products" aria-label={label}>
      {products.map((product, index) => {
        const href = getProductUrl?.(product) ?? product.url;
        const price = formatPrice
          ? formatPrice(product)
          : defaultFormatPrice(product.price);
        return (
          // Two products can share a URL, so the position keeps keys unique.
          <li
            key={`${index}-${product.url}`}
            className="cio-agent-overview-product"
          >
            <a
              className="cio-agent-overview-product-link"
              href={href || undefined}
              onClick={
                onProductClick ? (e) => onProductClick(e, product) : undefined
              }
            >
              <span className="cio-agent-overview-product-image">
                {/* The name beside it names the link, so the image is decorative. */}
                <img src={product.imageUrl} alt="" loading="lazy" />
              </span>
              <span className="cio-agent-overview-product-text">
                {product.label?.trim() && (
                  <span
                    className="cio-agent-product-label"
                    title={product.label}
                  >
                    {product.label}
                  </span>
                )}
                <span className="cio-agent-overview-product-name">
                  {product.itemName}
                </span>
                <span className="cio-agent-product-price">{price}</span>
              </span>
            </a>
            {addToCart && (
              <button
                type="button"
                className="cio-agent-add-to-cart"
                aria-label={addToCart.text}
                title={addToCart.text}
                onClick={(e) => addToCart.onClick(e, product)}
              >
                <PlusSVG />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
