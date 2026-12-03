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
 * The pod's product card: image, name, price, and an add-to-cart button when the host handles it.
 */
export default function RecommendationCard({
  product,
  href,
  translations,
  onClick,
  onAddToCart,
}: IRecommendationCardProps) {
  const resolvedHref = href ?? product.url;

  return (
    <a
      className="cio-agent-recommendations-card"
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
          <p className="cio-agent-recommendations-card-price">
            <span>${product.price.toFixed(2)}</span>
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
