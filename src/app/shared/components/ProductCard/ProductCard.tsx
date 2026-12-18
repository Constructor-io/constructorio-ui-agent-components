import type { Product } from '@constructor-io/constructorio-ui-components';
import { ProductCard as CioProductCard } from '@constructor-io/constructorio-ui-components';

import type { IProduct } from '@src/types';
import { priceOf } from '@src/utils/formatPrice';

import SparkleSVG from '../icons/SparkleSVG';

import './ProductCard.css';

interface IProductCardProps {
  /** Product data to render. */
  product: IProduct;
  /** Custom link URL. Falls back to the product's default URL if not provided. */
  href?: string;
  /** Click handler for the product link. */
  onClick?: (event: React.MouseEvent) => void;
  /** A component's own classes for the link and the price, which its Customization guide lists. */
  linkClassName?: string;
  priceClassName?: string;
  /** Formats the price. Defaults to US dollars. */
  formatPrice?: (product: IProduct) => string;
  /** A short note on the product, under its price, and the component's own class for it. */
  note?: string;
  noteClassName?: string;
  /** An add-to-cart button under the link, when the site handles it. */
  addToCart?: {
    text: string;
    onClick: (event: React.MouseEvent) => void;
  };
}

/** Converts an IProduct to the format expected by the shared UI components library. */
export function toLibraryProduct(product: IProduct): Product {
  return {
    id: product.url,
    name: product.itemName,
    imageUrl: product.imageUrl,
    price: product.price.toFixed(2),
  };
}

/**
 * Agent Recommendations' image-on-top product card: the product's link (image, name, price, and a
 * note when there is one) and,
 * when the site handles it, an add-to-cart button under the link rather than inside it.
 */
export default function ProductCard({
  product,
  href,
  onClick,
  linkClassName,
  priceClassName,
  formatPrice,
  note,
  noteClassName,
  addToCart,
}: IProductCardProps) {
  const resolvedHref = href ?? product.url;
  const price = priceOf(product, formatPrice);

  return (
    <div className="cio-agent-product">
      <a
        className={['cio-agent-product-card', linkClassName]
          .filter(Boolean)
          .join(' ')}
        href={resolvedHref || undefined}
        onClick={onClick}
      >
        <CioProductCard product={toLibraryProduct(product)}>
          <CioProductCard.ImageSection />
          <CioProductCard.Content>
            {product.label?.trim() && (
              <span className="cio-agent-product-label" title={product.label}>
                {product.label}
              </span>
            )}
            <CioProductCard.TitleSection />
            <p
              className={['cio-agent-product-price', priceClassName]
                .filter(Boolean)
                .join(' ')}
            >
              {price}
            </p>
            {note && (
              <p
                className={['cio-agent-product-note', noteClassName]
                  .filter(Boolean)
                  .join(' ')}
              >
                <SparkleSVG />
                <span>{note}</span>
              </p>
            )}
          </CioProductCard.Content>
        </CioProductCard>
      </a>
      {addToCart && (
        <button
          type="button"
          className="cio-agent-add-to-cart"
          onClick={addToCart.onClick}
        >
          {addToCart.text}
        </button>
      )}
    </div>
  );
}
