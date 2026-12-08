import { useState } from 'react';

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
  SkeletonChips,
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
 * The categories the overview offers as chips: every product set, when there are several and each
 * has a title to put on its chip. One category offers no choice, and a set without a title has
 * nothing to name it by: then there are no chips and the row shows every product.
 */
function chipsOf(sections: IAgentOverviewSection[]): IAgentOverviewSection[] {
  return sections.length > 1 && sections.every((section) => section.title)
    ? sections
    : [];
}

/** The "All" chip's place in `selected`: the categories' chips count from 0. */
const ALL = -1;

/**
 * The category on screen: every product until the shopper picks a category, and every product
 * again for a new search. Gives the chips, the selected category (none for all), and the products
 * to show.
 */
function useCategory(sections: IAgentOverviewSection[]) {
  const [selected, setSelected] = useState(ALL);
  if (sections.length === 0 && selected !== ALL) setSelected(ALL);
  const chips = chipsOf(sections);
  const current: IAgentOverviewSection | undefined = chips[selected];
  const shown = current
    ? current.products
    : sections.flatMap((section) => section.products);
  return { chips, current, shown, select: setSelected };
}

/** "All", then one chip per category; the selected one is pressed. */
function OverviewCategories({
  chips,
  current,
  label,
  allLabel,
  onSelect,
}: {
  chips: IAgentOverviewSection[];
  current: IAgentOverviewSection | undefined;
  /** Accessible name of the row of chips. */
  label: string;
  /** The text of the chip that shows every product. */
  allLabel: string;
  onSelect: (index: number) => void;
}) {
  return (
    <div
      className="cio-agent-overview-categories"
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className="cio-agent-chip cio-agent-overview-category"
        aria-pressed={!current}
        onClick={() => onSelect(ALL)}
      >
        {allLabel}
      </button>
      {chips.map((section, index) => (
        <button
          // Two categories can share a title, so the position keeps keys unique.
          key={`${index}-${section.title}`}
          type="button"
          className="cio-agent-chip cio-agent-overview-category"
          aria-pressed={section === current}
          onClick={() => onSelect(index)}
        >
          {section.title}
        </button>
      ))}
    </div>
  );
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
  const { chips, current, shown, select } = useCategory(sections);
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
          {/* "All", selected, then one chip per category to narrow the row to it. */}
          {chips.length > 0 && (
            <OverviewCategories
              chips={chips}
              current={current}
              label={translateLabel(
                'CioAgentOverview.categories.label',
                translations
              )}
              allLabel={translateLabel(
                'CioAgentOverview.categories.all',
                translations
              )}
              onSelect={select}
            />
          )}
          {shown.length > 0 && (
            <OverviewProducts
              // A new category starts its row at its first product.
              key={current ? chips.indexOf(current) : 'all'}
              products={shown}
              // Every category's products in one row: each card says which category it's from.
              categoryOf={
                chips.length > 0 && !current
                  ? (product) => sectionOf.get(product)?.title
                  : undefined
              }
              label={translateLabel('CioAgent.carousel.label', translations)}
              getProductUrl={callbacks?.getProductUrl}
              formatPrice={callbacks?.formatPrice}
              onProductClick={withSection(sectionOf, callbacks?.onProductClick)}
              addToCart={addToCart}
            />
          )}
          {hasContent && products.length === 0 && !textOnly && (
            <>
              <SkeletonChips />
              <SkeletonOverviewProducts
                cards={4}
                addToCart={Boolean(addToCart)}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
