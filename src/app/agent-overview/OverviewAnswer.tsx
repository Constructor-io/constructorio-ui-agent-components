import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Translations } from '@src/types';
import { translateLabel } from '@src/utils/translate';

/** useLayoutEffect in the browser; on the server, where it warns, useEffect (which doesn't run). */
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

let lastAnswerId = 0;

/** A page-unique id; React 16 has no useId. */
function nextAnswerId(): string {
  lastAnswerId += 1;
  return `cio-agent-overview-answer-${lastAnswerId}`;
}

/** Whether an element's content is taller than its box. */
function overflows(element: HTMLElement): boolean {
  return element.scrollHeight > element.clientHeight + 1;
}

/**
 * Whether the collapsed answer has more than it shows, checked after every render and whenever its
 * width changes, so "Show more" appears only when there is more.
 */
function useOverflow(ref: React.RefObject<HTMLDivElement | null>): boolean {
  const [overflowing, setOverflowing] = useState(false);
  useIsomorphicLayoutEffect(() => {
    if (ref.current) setOverflowing(overflows(ref.current));
  });
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() =>
      setOverflowing(overflows(element))
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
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
  const [answerId] = useState(nextAnswerId);
  const answerRef = useRef<HTMLDivElement>(null);
  const overflowing = useOverflow(answerRef);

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
