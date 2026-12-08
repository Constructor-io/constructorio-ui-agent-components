import type { Translations } from '@src/types';
import translate from '@src/utils/translate';

import SparkleSVG from '../icons/SparkleSVG';

import './Skeleton.css';

const DEFAULT_ROWS = 3;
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

/** One line of placeholder text, as tall as a line of the text it stands for. */
function SkeletonLine({ className }: { className: string }) {
  return (
    <div className={`cio-agent-skeleton-line ${className}`}>
      <div className="cio-agent-skeleton-bone" />
    </div>
  );
}

/** A compact product card's placeholder, in the card's own box: the image, then its lines. */
function SkeletonTile({ addToCart }: { addToCart: boolean }) {
  return (
    <div className="cio-agent-skeleton-tile">
      <div className="cio-agent-skeleton-tile-row">
        <div className="cio-agent-skeleton-bone cio-agent-skeleton-tile-image" />
        <div className="cio-agent-skeleton-tile-text">
          <SkeletonLine className="cio-agent-skeleton-tile-label" />
          <div>
            <SkeletonLine className="cio-agent-skeleton-tile-name" />
            <SkeletonLine className="cio-agent-skeleton-tile-name" />
          </div>
          <SkeletonLine className="cio-agent-skeleton-tile-price" />
        </div>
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

/**
 * AI Overview's placeholder, laid out like its answer: two lines of text, the place of "Show
 * more", then the row of compact cards. The overview's own label stays above it. Decorative.
 */
export function SkeletonAnswer({
  cards = DEFAULT_CARDS,
  addToCart = false,
}: {
  cards?: number;
  addToCart?: boolean;
}) {
  return (
    <div
      className="cio-agent-skeleton-section cio-agent-skeleton-answer"
      aria-hidden="true"
    >
      <div className="cio-agent-skeleton-answer-text">
        <SkeletonLine className="cio-agent-skeleton-answer-line" />
        <SkeletonLine className="cio-agent-skeleton-answer-line" />
      </div>
      <div className="cio-agent-skeleton-answer-more" />
      <SkeletonOverviewProducts cards={cards} addToCart={addToCart} />
    </div>
  );
}

function SkeletonSection({
  showTitle = true,
  cards = DEFAULT_CARDS,
  translations,
}: {
  showTitle?: boolean;
  cards?: number;
  translations?: Translations;
}) {
  return (
    // Placeholders are decorative; the component's status message announces loading.
    <div className="cio-agent-skeleton-section" aria-hidden="true">
      <div className="cio-agent-skeleton-badge">
        <SparkleSVG />
        <span>
          {translate('CioAgent.skeleton.thinking', translations)}
          <span className="cio-agent-skeleton-thinking-dots" />
        </span>
      </div>
      {showTitle && (
        <div className="cio-agent-skeleton-bone cio-agent-skeleton-title" />
      )}
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-description" />
      <SkeletonProducts cards={cards} />
    </div>
  );
}

interface SkeletonProps {
  /** Number of skeleton section rows to render. @default 3 */
  rows?: number;
  /** Whether to show a title placeholder in each section. @default true */
  showTitle?: boolean;
  /** Number of product card placeholders per row. @default 5 */
  cards?: number;
  /** Translation overrides for UI strings. */
  translations?: Translations;
}

export default function Skeleton({
  rows = DEFAULT_ROWS,
  showTitle = true,
  cards = DEFAULT_CARDS,
  translations,
}: SkeletonProps) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonSection
          key={i}
          showTitle={showTitle}
          cards={cards}
          translations={translations}
        />
      ))}
    </>
  );
}
