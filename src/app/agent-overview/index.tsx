import type {
  AgentOverviewStatus,
  IAgentOverviewProps,
  IAgentOverviewSection,
  IProduct,
  Translations,
} from '../../types';
import buildThemeStyles from '../../utils/theme';
import translate, { translateLabel } from '../../utils/translate';
import ProductCarousel from '../shared/components/ProductCarousel/ProductCarousel';
import Skeleton from '../shared/components/Skeleton/Skeleton';

import useAgentOverview from './useAgentOverview';

import '../../styles.css';
import './index.css';

/**
 * What the status message announces. It sits outside the busy card, since aria-busy silences
 * announcements from its own region.
 */
function describeStatus(
  status: AgentOverviewStatus,
  translations?: Translations
): string {
  if (status === 'loading' || status === 'streaming') {
    return translateLabel('CioAgentOverview.status.loading', translations);
  }
  if (status === 'done') {
    return translateLabel('CioAgentOverview.status.done', translations);
  }
  return '';
}

/**
 * Pre-built AI Overview: streams a short AI-written summary and the products picked for a
 * shopper's search, for the top of a search results page. Pass your Constructor client and the
 * search on screen as `pageContext`, or the `agentic_promises` from your search response. A search
 * the agent declines and a failed request render nothing.
 *
 * @example
 * ```tsx
 * <CioAgentOverview
 *   cioJsClient={cioJsClient}
 *   pageContext={{ page_type: 'plp', search_term: query, filters }}
 * />
 * ```
 */
export default function CioAgentOverview(props: IAgentOverviewProps) {
  const { status, message, sections, displayName } = useAgentOverview(props);
  const { callbacks, translations } = props;

  const paragraphs = message.split('\n\n').filter((text) => text.trim());
  const products = sections.flatMap((section) => section.products);
  const sectionOf = new Map<IProduct, IAgentOverviewSection>(
    sections.flatMap((section) =>
      section.products.map((product) => [product, section] as const)
    )
  );
  const hasContent = paragraphs.length > 0 || products.length > 0;
  const isOpen =
    status === 'loading' || status === 'streaming' || status === 'done';
  // Search's label for the overview, unless the site translates it. Blanking it hides the pill.
  const badge =
    translations?.['CioAgentOverview.badge'] ??
    displayName ??
    translate('CioAgentOverview.badge');
  // Sets the API sent as one product are categories of a multi-category overview, each labelled
  // on its card. A first set sent with several products is a single-category overview, headed by
  // its title.
  const heading =
    sections[0] && !sections[0].products.some((product) => product.label)
      ? sections[0].title
      : '';
  const statusMessage = describeStatus(status, translations);

  return (
    <div
      className="cio-agent-overview-root"
      style={buildThemeStyles(props.theme)}
    >
      <div role="status" className="cio-agent-overview-visually-hidden">
        {statusMessage}
      </div>
      {isOpen && (
        <div
          className="cio-agent-overview-section cio-agent-overview-card"
          aria-busy={status !== 'done'}
        >
          {badge && <span className="cio-agent-overview-badge">{badge}</span>}
          {!hasContent && (
            <Skeleton
              rows={1}
              showTitle={false}
              cards={4}
              translations={translations}
            />
          )}
          {paragraphs.map((text, index) => (
            // Paragraphs only ever append, so the index is a stable key.
            <p key={index} className="cio-agent-overview-message">
              {text}
            </p>
          ))}
          {heading && (
            <h2 className="cio-agent-overview-section-title cio-agent-overview-title">
              {heading}
            </h2>
          )}
          {products.length > 0 && (
            <ProductCarousel
              products={products}
              label={translateLabel(
                'CioAgentOverview.carousel.label',
                translations
              )}
              translations={translations}
              getProductUrl={callbacks?.getProductUrl}
              onProductClick={
                callbacks?.onProductClick
                  ? (event, product) => {
                      const section = sectionOf.get(product);
                      if (section) {
                        callbacks.onProductClick!(event, product, section);
                      }
                    }
                  : undefined
              }
            />
          )}
          {hasContent && products.length === 0 && (
            <div
              className="cio-agent-overview-skeleton-products"
              aria-hidden="true"
            >
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="cio-agent-overview-skeleton-product">
                  <div className="cio-agent-overview-skeleton-bone cio-agent-overview-skeleton-product-image" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
