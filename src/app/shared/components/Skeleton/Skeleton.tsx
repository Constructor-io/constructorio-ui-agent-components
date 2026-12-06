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
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-price" />
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-product-name" />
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
    // Placeholders are decorative; the overview's status message announces loading.
    <div className="cio-agent-skeleton-section" aria-hidden="true">
      <div className="cio-agent-skeleton-badge">
        <SparkleSVG />
        <span>
          {translate('CioAgentOverview.skeleton.thinking', translations)}
          <span className="cio-agent-skeleton-thinking-dots" />
        </span>
      </div>
      {showTitle && (
        <div className="cio-agent-skeleton-bone cio-agent-skeleton-title" />
      )}
      <div className="cio-agent-skeleton-bone cio-agent-skeleton-description" />
      <div className="cio-agent-skeleton-products">
        {Array.from({ length: cards }, (_, i) => (
          <SkeletonProduct key={i} />
        ))}
      </div>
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
