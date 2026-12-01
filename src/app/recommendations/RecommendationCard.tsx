import { ProductCard as CioProductCard } from '@constructor-io/constructorio-ui-components';

import type { IProduct, Translations } from '@src/types';
import translate from '@src/utils/translate';

interface IRecommendationCardProps {
  product: IProduct;
  href?: string;
  translations?: Translations;
  onClick: (event: React.MouseEvent) => void;
  onAddToCart?: (event: React.MouseEvent, product: IProduct) => void;
}

/**
 * The pod's product card: image, name, color, the price (struck through beside the sale price when
 * discounted), and an add-to-cart button when the host handles it.
 */
export default function RecommendationCard({
  product,
  href,
  translations,
  onClick,
  onAddToCart,
}: IRecommendationCardProps) {
  const { fullPrice } = product;
  const onSale = fullPrice !== undefined;
  const resolvedHref = href ?? product.url;

  return (
    <a
      className="cio-agent-recommendations-card"
      data-on-sale={onSale || undefined}
      href={resolvedHref || undefined}
      onClick={onClick}
    >
      <CioProductCard
        product={{
          id: product.url,
          name: product.itemName,
          imageUrl: product.imageUrl,
          price: product.price.toFixed(2),
        }}
      >
        <CioProductCard.ImageSection />
        <CioProductCard.Content>
          <CioProductCard.TitleSection />
          {product.color && (
            <p className="cio-agent-recommendations-card-color">
              {product.color}
            </p>
          )}
          <p className="cio-agent-recommendations-card-price">
            <span>${product.price.toFixed(2)}</span>
            {onSale && <s>${fullPrice.toFixed(2)}</s>}
          </p>
        </CioProductCard.Content>
        {onAddToCart && (
          <CioProductCard.AddToCartButton
            addToCartText={translate(
              'CioAgentRecommendations.addToCart',
              translations
            )}
            onAddToCart={(event) => {
              // The button sits inside the card's link: adding to cart neither navigates nor counts as a product click.
              event.preventDefault();
              event.stopPropagation();
              onAddToCart(event, product);
            }}
          />
        )}
      </CioProductCard>
    </a>
  );
}
