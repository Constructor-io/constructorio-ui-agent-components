import type { Translations } from '@src/types';
import translate from '@src/utils/translate';

import SparkleSVG from '../icons/SparkleSVG';

import './Skeleton.css';

const DEFAULT_ROWS = 3;
const DEFAULT_CARDS = 5;

function SkeletonProduct({ imageOnly }: { imageOnly: boolean }) {
  return (
    <div className="cio-agent-skeleton-product">
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-image" />
      {!imageOnly && (
        <>
          <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-name" />
          <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-price" />
        </>
      )}
    </div>
  );
}

/** A row of product card placeholders, for products still on their way. Decorative. */
export function SkeletonProducts({
  cards = DEFAULT_CARDS,
  imageOnly = false,
}: {
  cards?: number;
  /** Show only each card's image placeholder. */
  imageOnly?: boolean;
}) {
  return (
    <div className="cio-agent-skeleton-products" aria-hidden="true">
      {Array.from({ length: cards }, (_, i) => (
        <SkeletonProduct key={i} imageOnly={imageOnly} />
      ))}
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
