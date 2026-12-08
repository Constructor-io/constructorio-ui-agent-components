import { useState } from 'react';

import type { IProduct } from '@src/types';
import { priceOf } from '@src/utils/formatPrice';
import uniqueId from '@src/utils/uniqueId';

import PlusSVG from '../shared/components/icons/PlusSVG';

interface IOverviewProductsProps {
  products: IProduct[];
  /** Accessible name of the list. */
  label: string;
  /** The category a card names above the product's name, when the row mixes categories. */
  categoryOf?: (product: IProduct) => string | undefined;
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
 * name and price. The cards share the row's width, and the row scrolls sideways when they
 * don't fit, so the overview stays one short row above the site's results.
 */
export default function OverviewProducts({
  products,
  label,
  categoryOf,
  getProductUrl,
  formatPrice,
  onProductClick,
  addToCart,
}: IOverviewProductsProps) {
  // Each round button reads its product's name as its description, since every button's name is the
  // same "Add to cart".
  const [nameIdPrefix] = useState(() =>
    uniqueId('cio-agent-overview-product-name')
  );
  return (
    <ul className="cio-agent-overview-products" aria-label={label}>
      {products.map((product, index) => {
        const href = getProductUrl?.(product) ?? product.url;
        const price = priceOf(product, formatPrice);
        const nameId = `${nameIdPrefix}-${index}`;
        const category = categoryOf?.(product);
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
                {category && (
                  <span className="cio-agent-product-label" title={category}>
                    {category}
                  </span>
                )}
                <span id={nameId} className="cio-agent-overview-product-name">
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
                aria-describedby={nameId}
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
