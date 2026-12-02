import type { RenderPropsChildren } from '@constructor-io/constructorio-ui-components';
import { RenderPropsWrapper } from '@constructor-io/constructorio-ui-components';

import type {
  IAgentRecommendationsProductCardRenderProps,
  IAgentRecommendationsProps,
  IProduct,
} from '@src/types';
import buildThemeStyles from '@src/utils/theme';
import { translateLabel } from '@src/utils/translate';

import SparkleSVG from '../components/icons/SparkleSVG';
import ProductCarousel from '../components/ProductCarousel/ProductCarousel';
import Skeleton from '../components/Skeleton/Skeleton';
import { useRecommendationsPod } from '../hooks/useAgentRecommendations';

import RecommendationCard from './RecommendationCard';

import '../../styles.css';
import './index.css';

/** Gives a `productCard` override function the card's click tracking. A node override has no click to track. */
function withTrackClick(
  override:
    | RenderPropsChildren<IAgentRecommendationsProductCardRenderProps>
    | undefined,
  trackProductClick: (product: IProduct, index: number) => void
): RenderPropsChildren<{ product: IProduct; index: number }> | undefined {
  if (typeof override !== 'function') return override;
  return ({ product, index }) =>
    override({
      product,
      index,
      trackClick: () => trackProductClick(product, index),
    });
}

/** The card each product renders as: the `productCard` override with click tracking, or the pod's own card. */
function cardRenderer(
  { componentOverrides, callbacks, translations }: IAgentRecommendationsProps,
  trackProductClick: (product: IProduct, index: number) => void
): RenderPropsChildren<{ product: IProduct; index: number }> {
  return (
    withTrackClick(
      componentOverrides?.productCard?.reactNode,
      trackProductClick
    ) ??
    (({ product, index }) => (
      <RecommendationCard
        product={product}
        href={callbacks?.getProductUrl?.(product)}
        translations={translations}
        onClick={(event) => {
          trackProductClick(product, index);
          callbacks?.onProductClick?.(event, product);
        }}
        onAddToCart={callbacks?.onAddToCart}
      />
    ))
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
 * that slot shows through instead of an empty shell. A root override (`children` or
 * `componentOverrides.reactNode`) is still rendered then, with `error` in its props.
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
  const {
    pod: { containerRef, ...pod },
    refinement,
  } = useRecommendationsPod(props);
  const { title, products, isLoading, trackProductClick } = pod;
  const { translations, componentOverrides, children } = props;
  const rootOverride = children ?? componentOverrides?.reactNode;

  const productCardOverride = cardRenderer(props, trackProductClick);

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
  if (!isFirstLoad && products.length === 0 && !rootOverride) return null;

  return (
    <div
      ref={containerRef}
      className="cio-agent-recommendations-root"
      style={buildThemeStyles(props.theme)}
    >
      <RenderPropsWrapper props={pod} override={rootOverride}>
        {isFirstLoad ? (
          <RenderPropsWrapper
            props={{}}
            override={componentOverrides?.loading?.reactNode}
          >
            <Skeleton rows={1} cards={4} translations={translations} />
          </RenderPropsWrapper>
        ) : (
          <section className="cio-agent-recommendations" aria-busy={isLoading}>
            <RenderPropsWrapper
              props={{ title, isLoading }}
              override={componentOverrides?.title?.reactNode}
            >
              <h2 className="cio-agent-recommendations-title">{title}</h2>
            </RenderPropsWrapper>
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
                    className="cio-agent-recommendations-option"
                    aria-pressed={option === refinement.active}
                    disabled={isLoading}
                    onClick={() => {
                      if (option !== refinement.active)
                        refinement.refine(option);
                    }}
                  >
                    <SparkleSVG />
                    {option}
                  </button>
                ))}
              </div>
            )}
            <ProductCarousel
              products={products}
              label={title}
              translations={translations}
              productCardOverride={productCardOverride}
            />
          </section>
        )}
      </RenderPropsWrapper>
    </div>
  );
}
