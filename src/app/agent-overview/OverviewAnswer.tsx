import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Translations } from '@src/types';
import { translateLabel } from '@src/utils/translate';
import uniqueId from '@src/utils/uniqueId';

/** useLayoutEffect in the browser; on the server, where it warns, useEffect (which doesn't run). */
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Whether an element's content is taller than its box. */
function overflows(element: HTMLElement): boolean {
  return element.scrollHeight > element.clientHeight + 1;
}

/**
 * Whether the collapsed answer has more than it shows, checked after every render and whenever it or
 * a paragraph changes size (a new width, a web font arriving), so "Show more" appears only when there
 * is more. Expanded, the answer shows everything, so the last collapsed reading stands: the button
 * then stays in place for the shopper to collapse it again.
 */
function useOverflow(
  ref: React.RefObject<HTMLDivElement | null>,
  expanded: boolean,
  paragraphCount: number
): boolean {
  const [overflowing, setOverflowing] = useState(false);
  useIsomorphicLayoutEffect(() => {
    if (ref.current && !expanded) setOverflowing(overflows(ref.current));
  });
  useEffect(() => {
    const element = ref.current;
    if (!element || expanded || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(() =>
      setOverflowing(overflows(element))
    );
    observer.observe(element);
    Array.from(element.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [ref, expanded, paragraphCount]);
  return overflowing;
}

/**
 * The overview's answer: two lines until the shopper asks for more, so the results stay in view, or
 * four when the answer is text alone, since the text is then the whole overview.
 * When the two lines cut it off, "Show more" sits over the end of the second line, so it takes no
 * row of its own.
 */
export default function OverviewAnswer({
  paragraphs,
  translations,
  textOnly = false,
}: {
  paragraphs: string[];
  translations?: Translations;
  /** The agent answered with text and no products. */
  textOnly?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [answerId] = useState(() => uniqueId('cio-agent-overview-answer'));
  const answerRef = useRef<HTMLDivElement>(null);
  const overflowing = useOverflow(answerRef, expanded, paragraphs.length);

  return (
    <div className="cio-agent-overview-answer-wrap">
      <div
        ref={answerRef}
        id={answerId}
        className="cio-agent-overview-answer"
        data-expanded={expanded || undefined}
        data-text-only={textOnly || undefined}
      >
        {paragraphs.map((text, index) => (
          // Paragraphs only ever append, so the index is a stable key.
          <p key={index} className="cio-agent-overview-message">
            {text}
          </p>
        ))}
      </div>
      {(overflowing || expanded) && (
        <button
          type="button"
          className="cio-agent-overview-more"
          aria-expanded={expanded}
          aria-controls={answerId}
          onClick={() => setExpanded((open) => !open)}
        >
          {translateLabel(
            expanded
              ? 'CioAgentOverview.showLess'
              : 'CioAgentOverview.showMore',
            translations
          )}
        </button>
      )}
    </div>
  );
}
