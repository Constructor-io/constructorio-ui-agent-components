import './Skeleton.css';

const DEFAULT_CARDS = 5;

function SkeletonProduct() {
  return (
    <div className="cio-agent-skeleton-product">
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-image" />
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-name" />
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-price" />
    </div>
  );
}

/** A row of product card placeholders, for products still on their way. Decorative. */
export function SkeletonProducts({
  cards = DEFAULT_CARDS,
}: {
  cards?: number;
}) {
  return (
    <div className="cio-agent-skeleton-products" aria-hidden="true">
      {Array.from({ length: cards }, (_, i) => (
        <SkeletonProduct key={i} />
      ))}
    </div>
  );
}

/** One line of placeholder text, as tall as a line of the text it stands for. Decorative. */
export function SkeletonLine({ className }: { className: string }) {
  return (
    <div className={`cio-agent-skeleton-line ${className}`} aria-hidden="true">
      <div className="cio-agent-skeleton-bone" />
    </div>
  );
}

/**
 * A compact product card's placeholder, in the card's own box: the photo down its left side, its
 * lines, and the add-to-cart button's circle.
 */
function SkeletonTile({ addToCart }: { addToCart: boolean }) {
  return (
    <div className="cio-agent-skeleton-tile">
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-tile-image" />
      <div className="cio-agent-skeleton-tile-text">
        <div>
          <SkeletonLine className="cio-agent-skeleton-tile-name" />
          <SkeletonLine className="cio-agent-skeleton-tile-name" />
        </div>
        <SkeletonLine className="cio-agent-skeleton-tile-price" />
      </div>
      {addToCart && <div className="cio-agent-skeleton-tile-button" />}
    </div>
  );
}

/**
 * A row of AI Overview's compact cards, for products still on their way. Each placeholder is the
 * card's size, so the row is as tall as the products it stands for. Decorative.
 */
export function SkeletonOverviewProducts({
  cards = DEFAULT_CARDS,
  addToCart = false,
}: {
  cards?: number;
  /** Whether the cards will have an add-to-cart button. */
  addToCart?: boolean;
}) {
  return (
    <div
      className="cio-agent-skeleton-products cio-agent-skeleton-tiles"
      aria-hidden="true"
    >
      {Array.from({ length: cards }, (_, i) => (
        <SkeletonTile key={i} addToCart={addToCart} />
      ))}
    </div>
  );
}

/** AI Overview's row of category chips, for categories still on their way. Decorative. */
export function SkeletonChips({ chips = 3 }: { chips?: number }) {
  return (
    <div className="cio-agent-skeleton-chips" aria-hidden="true">
      {Array.from({ length: chips }, (_, i) => (
        <div
          key={i}
          className="cio-agent-skeleton-bone cio-agent-skeleton-chip"
        />
      ))}
    </div>
  );
}

/**
 * AI Overview's placeholder, laid out like its answer: two lines of text, the category chips, then
 * the row of compact cards. The overview's own label stays above it. Decorative.
 */
export function SkeletonAnswer({
  cards = DEFAULT_CARDS,
  addToCart = false,
}: {
  cards?: number;
  addToCart?: boolean;
}) {
  return (
    <div className="cio-agent-skeleton-answer" aria-hidden="true">
      <div className="cio-agent-skeleton-answer-text">
        <SkeletonLine className="cio-agent-skeleton-answer-line" />
        <SkeletonLine className="cio-agent-skeleton-answer-line" />
      </div>
      <SkeletonChips />
      <SkeletonOverviewProducts cards={cards} addToCart={addToCart} />
    </div>
  );
}

/**
 * Agent Recommendations' placeholder, laid out like its pod under the label: the title's line, then
 * the row of cards. Decorative; the pod's status message announces loading.
 */
export function SkeletonRecommendations({
  cards = DEFAULT_CARDS,
}: {
  cards?: number;
}) {
  return (
    <div className="cio-agent-skeleton-recommendations" aria-hidden="true">
      <SkeletonLine className="cio-agent-skeleton-recommendations-title" />
      <SkeletonProducts cards={cards} />
    </div>
  );
}
