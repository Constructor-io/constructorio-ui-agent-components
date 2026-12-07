import type { RenderPropsChildren } from '@constructor-io/constructorio-ui-components';
import {
  Carousel,
  RenderPropsWrapper,
} from '@constructor-io/constructorio-ui-components';

import type { IProduct, Translations } from '@src/types';
import { translateLabel } from '@src/utils/translate';

import ProductCard, { toLibraryProduct } from '../ProductCard/ProductCard';

import './ProductCarousel.css';

interface IProductCarouselProps {
  /** Array of products to display in the carousel. */
  products: IProduct[];
  /** Accessible name of the carousel region. Defaults to a translated generic label. */
  label?: string;
  /** Translation overrides for UI strings. */
  translations?: Translations;
  /** Builds a custom URL for each product card link. */
  getProductUrl?: (product: IProduct) => string;
  /** Formats each card's price. Defaults to US dollars. */
  formatPrice?: (product: IProduct) => string;
  /** Called when a product card is clicked, with the card's position in the carousel. */
  onProductClick?: (
    event: React.MouseEvent,
    product: IProduct,
    index: number
  ) => void;
  /** An add-to-cart button on each card, when the site handles it. */
  addToCart?: {
    text: string;
    onClick: (event: React.MouseEvent, product: IProduct) => void;
  };
  /** Renders each card in place of the default ProductCard. */
  productCardOverride?: RenderPropsChildren<{
    product: IProduct;
    index: number;
  }>;
}

/** Horizontal carousel of product cards with navigation arrows. */
export default function ProductCarousel({
  products,
  label,
  translations,
  getProductUrl,
  formatPrice,
  onProductClick,
  addToCart,
  productCardOverride,
}: IProductCarouselProps) {
  const libraryProducts = products.map(toLibraryProduct);

  return (
    <div className="cio-agent-carousel">
      <Carousel
        items={libraryProducts}
        loop={false}
        className="cio-agent-carousel-inner"
        aria-label={
          label?.trim() ||
          translateLabel('CioAgent.carousel.label', translations)
        }
      >
        {({ items }) => (
          <>
            <Carousel.Previous
              aria-label={translateLabel(
                'CioAgent.carousel.previous',
                translations
              )}
            />
            <Carousel.Content className="cio-agent-carousel-content">
              {items?.map((item, index) => {
                const product = products[index];
                return (
                  // Two products can share a URL (the id), so the position keeps keys unique.
                  <Carousel.Item
                    key={`${index}-${item.id}`}
                    item={item}
                    index={index}
                  >
                    <RenderPropsWrapper
                      props={{ product, index }}
                      override={productCardOverride}
                    >
                      <ProductCard
                        product={product}
                        href={getProductUrl?.(product)}
                        formatPrice={formatPrice}
                        onClick={
                          onProductClick
                            ? (e: React.MouseEvent) =>
                                onProductClick(e, product, index)
                            : undefined
                        }
                        addToCart={
                          addToCart
                            ? {
                                text: addToCart.text,
                                onClick: (e: React.MouseEvent) =>
                                  addToCart.onClick(e, product),
                              }
                            : undefined
                        }
                      />
                    </RenderPropsWrapper>
                  </Carousel.Item>
                );
              })}
            </Carousel.Content>
            <Carousel.Next
              aria-label={translateLabel(
                'CioAgent.carousel.next',
                translations
              )}
            />
          </>
        )}
      </Carousel>
    </div>
  );
}
