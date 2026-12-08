import type {
  AgentOverviewStatus,
  IAgentOverviewProps,
  IAgentOverviewSection,
  IProduct,
} from '@src/types';
import buildThemeStyles from '@src/utils/theme';
import toParagraphs from '@src/utils/toParagraphs';
import translate, { translateLabel } from '@src/utils/translate';

import AgentLabel from '../shared/components/AgentLabel/AgentLabel';
import {
  SkeletonAnswer,
  SkeletonOverviewProducts,
} from '../shared/components/Skeleton/Skeleton';
import StatusMessage from '../shared/components/StatusMessage/StatusMessage';

import OverviewAnswer from './OverviewAnswer';
import OverviewProducts from './OverviewProducts';
import useAgentOverview from './useAgentOverview';

import '../../styles.css';
import '../shared/agent.css';
import './index.css';

/**
 * The row heading of a single-category overview: one set, sent with several products, headed by its
 * title. Otherwise the cards carry their sets' titles as labels, and the row has no heading.
 */
function headingOf(sections: IAgentOverviewSection[]): string {
  const [first] = sections;
  return sections.length === 1 &&
    !first.products.some((product) => product.label)
    ? first.title
    : '';
}

type SectionCallback = (
  event: React.MouseEvent,
  product: IProduct,
  section: IAgentOverviewSection
) => void;

/** Adapts a callback that takes the product's set to the cards' (event, product) handler. */
function withSection(
  sectionOf: Map<IProduct, IAgentOverviewSection>,
  callback: SectionCallback | undefined
) {
  if (!callback) return undefined;
  return (event: React.MouseEvent, product: IProduct) => {
    const section = sectionOf.get(product);
    if (section) callback(event, product, section);
  };
}

/** The cards' add-to-cart button, shown only when the site handles it. */
function addToCartOf(
  sectionOf: Map<IProduct, IAgentOverviewSection>,
  { callbacks, translations }: IAgentOverviewProps
) {
  const onClick = withSection(sectionOf, callbacks?.onAddToCart);
  if (!onClick) return undefined;
  return {
    text: translateLabel('CioAgentOverview.addToCart', translations),
    onClick,
  };
}

/**
 * What the overview shows for where its request is: whether the card is open, whether the answer
 * has arrived, and whether it is text alone (done with no products: no product row, and the text
 * gets more room).
 */
function viewOf(
  status: AgentOverviewStatus,
  paragraphs: string[],
  products: IProduct[]
) {
  return {
    isOpen: status === 'loading' || status === 'streaming' || status === 'done',
    hasContent: paragraphs.length > 0 || products.length > 0,
    textOnly: status === 'done' && products.length === 0,
  };
}

/**
 * Pre-built AI Overview: streams a short AI-written summary and the products picked for a
 * shopper's search, for the top of a search results page. The agent may answer with text alone,
 * and the overview then shows just the text. Pass your Constructor client (or `apiKey`) and the
 * search on screen as `pageContext`. A search with neither text nor products, and a failed request,
 * render nothing.
 *
 * @example
 * ```tsx
 * <CioAgentOverview
 *   apiKey="YOUR_API_KEY"
 *   pageContext={{ page_type: 'plp', search_term: query, filters }}
 * />
 * ```
 */
export default function CioAgentOverview(props: IAgentOverviewProps) {
  const { status, message, sections, displayName } = useAgentOverview(props);
  const { callbacks, translations } = props;

  const paragraphs = toParagraphs(message);
  const products = sections.flatMap((section) => section.products);
  const sectionOf = new Map<IProduct, IAgentOverviewSection>(
    sections.flatMap((section) =>
      section.products.map((product) => [product, section] as const)
    )
  );
  const { isOpen, hasContent, textOnly } = viewOf(status, paragraphs, products);
  // Search's label for the overview, unless the site translates it. Blanking it hides the label.
  const badge =
    translations?.['CioAgentOverview.badge'] ??
    displayName ??
    translate('CioAgentOverview.badge');
  // Until the answer ends, a lone set may be the first of several, which share a row of labelled
  // cards: a heading shown now could be wrong when the next set arrives.
  const heading = status === 'done' ? headingOf(sections) : '';
  const addToCart = addToCartOf(sectionOf, props);
  // The control arm of an A/B test sees the page without Agent Overview.
  if (props.abTest?.isControl) return null;

  return (
    <div
      className="cio-agent-overview-root"
      style={buildThemeStyles(props.theme)}
    >
      <StatusMessage
        component="CioAgentOverview"
        status={status}
        className="cio-agent-overview-visually-hidden"
        translations={translations}
      />
      {isOpen && (
        <div
          className="cio-agent-surface cio-agent-overview-section cio-agent-overview-card"
          aria-busy={status !== 'done'}
        >
          <AgentLabel text={badge} className="cio-agent-overview-badge" />
          {/* Laid out like the answer, so the page below moves as little as possible when it
              arrives. */}
          {!hasContent && (
            <SkeletonAnswer cards={4} addToCart={Boolean(addToCart)} />
          )}
          {hasContent && (
            <OverviewAnswer
              paragraphs={paragraphs}
              translations={translations}
              textOnly={textOnly}
            />
          )}
          {/* Under the answer, over the row it heads, so text already on screen doesn't move when
              it arrives. */}
          {heading && (
            <h2 className="cio-agent-overview-section-title cio-agent-overview-title">
              {heading}
            </h2>
          )}
          {products.length > 0 && (
            <OverviewProducts
              products={products}
              label={translateLabel('CioAgent.carousel.label', translations)}
              getProductUrl={callbacks?.getProductUrl}
              formatPrice={callbacks?.formatPrice}
              onProductClick={withSection(sectionOf, callbacks?.onProductClick)}
              addToCart={addToCart}
            />
          )}
          {hasContent && products.length === 0 && !textOnly && (
            <SkeletonOverviewProducts
              cards={4}
              addToCart={Boolean(addToCart)}
            />
          )}
        </div>
      )}
    </div>
  );
}
