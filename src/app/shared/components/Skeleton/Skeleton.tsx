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

/** One line of placeholder text, as tall as a line of the text it stands for. */
function SkeletonLine({ className }: { className: string }) {
  return (
    <div className={`cio-agent-skeleton-line ${className}`}>
      <div className="cio-agent-skeleton-bone" />
    </div>
  );
}

/**
 * A product card's placeholder in the card's own frame: the 3:4 image, then the label, a
 * two-line name and the price, each line as tall as the text it stands for.
 */
function SkeletonCard() {
  return (
    <div className="cio-agent-skeleton-card">
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-card-image" />
      <div className="cio-agent-skeleton-card-content">
        <SkeletonLine className="cio-agent-skeleton-card-label" />
        <div>
          <SkeletonLine className="cio-agent-skeleton-card-name" />
          <SkeletonLine className="cio-agent-skeleton-card-name" />
        </div>
        <SkeletonLine className="cio-agent-skeleton-card-price" />
      </div>
    </div>
  );
}

/**
 * A row of product card placeholders, for products still on their way. Decorative. `framed`
 * cards take the carousel's card size and frame, so the row is as tall as the products it
 * stands for.
 */
export function SkeletonProducts({
  cards = DEFAULT_CARDS,
  framed = false,
}: {
  cards?: number;
  framed?: boolean;
}) {
  return (
    <div
      className={`cio-agent-skeleton-products${framed ? ' cio-agent-skeleton-products-framed' : ''}`}
      aria-hidden="true"
    >
      {Array.from({ length: cards }, (_, i) =>
        framed ? <SkeletonCard key={i} /> : <SkeletonProduct key={i} />
      )}
    </div>
  );
}

/**
 * An answer's placeholder, laid out like the answer: lines of text, then a row of product cards.
 * The component's own label stays above it, so it has none of its own. Decorative.
 */
export function SkeletonAnswer({
  lines = 2,
  cards = DEFAULT_CARDS,
}: {
  lines?: number;
  cards?: number;
}) {
  return (
    <div
      className="cio-agent-skeleton-section cio-agent-skeleton-answer"
      aria-hidden="true"
    >
      <div className="cio-agent-skeleton-answer-text">
        {Array.from({ length: lines }, (_, i) => (
          <SkeletonLine key={i} className="cio-agent-skeleton-answer-line" />
        ))}
      </div>
      <SkeletonProducts cards={cards} framed />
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
