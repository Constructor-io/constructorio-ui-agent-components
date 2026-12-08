import type { RenderPropsChildren } from '@constructor-io/constructorio-ui-components';

import type { IAgentRecommendationsProps, IProduct } from '@src/types';
import buildThemeStyles from '@src/utils/theme';
import translate, { translateLabel } from '@src/utils/translate';

import AgentLabel from '../shared/components/AgentLabel/AgentLabel';
import ProductCard from '../shared/components/ProductCard/ProductCard';
import ProductCarousel from '../shared/components/ProductCarousel/ProductCarousel';
import { SkeletonRecommendations } from '../shared/components/Skeleton/Skeleton';
import StatusMessage from '../shared/components/StatusMessage/StatusMessage';

import useAgentRecommendations from './useAgentRecommendations';

import '../../styles.css';
import '../shared/agent.css';
import './index.css';

/** Renders each product as the pod's card, with its click tracking and callbacks. */
function cardRenderer(
  { callbacks, translations }: IAgentRecommendationsProps,
  trackClick: (product: IProduct, index: number) => void
): RenderPropsChildren<{ product: IProduct; index: number }> {
  const onAddToCart = callbacks?.onAddToCart;
  return ({ product, index }) => (
    <ProductCard
      product={product}
      href={callbacks?.getProductUrl?.(product)}
      linkClassName="cio-agent-recommendations-card"
      priceClassName="cio-agent-recommendations-card-price"
      formatPrice={callbacks?.formatPrice}
      onClick={(event) => {
        trackClick(product, index);
        callbacks?.onProductClick?.(event, product);
      }}
      addToCart={
        onAddToCart
          ? {
              text: translateLabel(
                'CioAgentRecommendations.addToCart',
                translations
              ),
              onClick: (event) => onAddToCart(event, product),
            }
          : undefined
      }
    />
  );
}

/** The chip behind the products on screen stays in the row, selected, though the new options rarely repeat it. */
function chipsOnScreen(options: string[], active: string | null): string[] {
  return active && !options.includes(active) ? [active, ...options] : options;
}

/**
 * Pre-built recommendations pod for a product page: an AI-written title, options that narrow the
 * pod to one interest, and a carousel of products picked for the product being viewed.
 *
 * Renders nothing once a request settles without products, so whatever the page already had in
 * that slot shows through instead of an empty shell.
 *
 * @example
 * ```tsx
 * <CioAgentRecommendations
 *   apiKey="YOUR_API_KEY"
 *   podId="complementary_items"
 *   itemId="119801"
 * />
 * ```
 */
export default function CioAgentRecommendations(
  props: IAgentRecommendationsProps
) {
  const { title, products, isLoading, refinement, containerRef, trackClick } =
    useAgentRecommendations(props);
  const { translations } = props;

  // A control-group shopper gets no pod, only a node the view event can be tied to, so both arms of
  // an A/B test are measured the same way. Kept out of the layout, and out of assistive technology.
  if (props.abTest?.isControl) {
    return (
      <div
        ref={containerRef}
        className="cio-agent-recommendations-control-placeholder"
        data-testid="cio-agent-recommendations-control-placeholder"
        style={{
          width: 1,
          height: 1,
          padding: 0,
          border: 0,
          margin: 0,
          overflow: 'hidden',
        }}
        aria-hidden="true"
      />
    );
  }

  const chips = chipsOnScreen(refinement.options, refinement.active);

  const isFirstLoad = isLoading && products.length === 0;
  if (!isFirstLoad && products.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className="cio-agent-recommendations-root"
      style={buildThemeStyles(props.theme)}
    >
      <StatusMessage
        component="CioAgentRecommendations"
        status={isLoading ? 'loading' : 'done'}
        className="cio-agent-recommendations-status"
        translations={translations}
      />
      <section
        className="cio-agent-recommendations"
        aria-busy={isLoading}
        data-first-load={isFirstLoad || undefined}
      >
        <AgentLabel
          text={translate('CioAgentRecommendations.badge', translations)}
          className="cio-agent-recommendations-badge"
        />
        {/* Laid out like the pod under its label, so the page moves as little as possible when the
            products arrive. */}
        {isFirstLoad ? (
          <SkeletonRecommendations cards={4} />
        ) : (
          <>
            <h2 className="cio-agent-recommendations-title">{title}</h2>
            {chips.length > 0 && (
              <div
                className="cio-agent-recommendations-refinement"
                role="group"
                aria-label={translateLabel(
                  'CioAgentRecommendations.refinement.label',
                  translations
                )}
              >
                {chips.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="cio-agent-chip cio-agent-recommendations-option"
                    aria-pressed={option === refinement.active}
                    // Not `disabled`: that would drop keyboard focus from the chip just pressed.
                    aria-disabled={isLoading || undefined}
                    onClick={() => {
                      if (!isLoading && option !== refinement.active) {
                        refinement.refine(option);
                      }
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
            <ProductCarousel
              products={products}
              label={title}
              translations={translations}
              productCardOverride={cardRenderer(props, trackClick)}
            />
          </>
        )}
      </section>
    </div>
  );
}
