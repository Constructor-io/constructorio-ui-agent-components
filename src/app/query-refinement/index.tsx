import { type FormEvent, useRef, useState } from 'react';

import type {
  IListingChange,
  IQueryRefinementProps,
  QueryRefinementStatus,
  Translations,
} from '@src/types';
import buildThemeStyles from '@src/utils/theme';
import toParagraphs from '@src/utils/toParagraphs';
import translate, { translateLabel } from '@src/utils/translate';

import AgentLabel from '../shared/components/AgentLabel/AgentLabel';
import { SkeletonLine } from '../shared/components/Skeleton/Skeleton';
import StatusMessage from '../shared/components/StatusMessage/StatusMessage';

import defaultFilterLabel from './filterLabel';
import { filterKey, listingKey, toFilterList } from './queryRefinementClient';
import useQueryRefinement from './useQueryRefinement';

import '../../styles.css';
import '../shared/agent.css';
import './index.css';

/**
 * The label for the turn: "Refining with AI" while the shopper's refinement runs, "Refined by AI"
 * once a refinement changed the listing, otherwise "AI summary" (the page's opening turn).
 */
function badgeKeyFor(
  status: QueryRefinementStatus,
  shopperAsked: boolean,
  listing: IListingChange | null
): keyof Translations {
  if (status !== 'done') {
    return shopperAsked
      ? 'CioQueryRefinement.badge.loading'
      : 'CioQueryRefinement.badge.summary';
  }
  return listing && listing.added.length + listing.removed.length > 0
    ? 'CioQueryRefinement.badge'
    : 'CioQueryRefinement.badge.summary';
}

/**
 * Pre-built Query Refinement for a product listing page: a refine box, the agent's summary, the
 * listing's active filters with the ones a refinement added marked, and chips for the next
 * refinement. Your page keeps rendering the products: run your search or browse call with the
 * `pageContext` that `callbacks.onListingChange` reports, and pass it back as `pageContext`.
 *
 * @example
 * ```tsx
 * <CioQueryRefinement
 *   apiKey="YOUR_API_KEY"
 *   pageContext={pageContext}
 *   callbacks={{ onListingChange: (next) => setPageContext(next) }}
 * />
 * ```
 */
export default function CioQueryRefinement(props: IQueryRefinementProps) {
  const { status, message, listing, chips, refine, selectChip } =
    useQueryRefinement(props);
  const { callbacks, translations } = props;
  const [text, setText] = useState('');
  // Whether the turn in flight is the shopper's: a typed refinement or a chip. A new listing from the
  // site starts a turn of its own, so it clears this.
  const [shopperAsked, setShopperAsked] = useState(false);
  // Compared by content, as the data hook does: a site that re-renders with an equal listing written
  // inline starts no turn.
  const pageKey = listingKey(props.pageContext);
  const [seenPageKey, setSeenPageKey] = useState(pageKey);
  if (pageKey !== seenPageKey) {
    setSeenPageKey(pageKey);
    setShopperAsked(false);
  }
  // A chip tap removes the chips, the focused one included: focus goes to the refine box instead.
  const inputRef = useRef<HTMLInputElement>(null);

  const formatFilter = callbacks?.formatFilter ?? defaultFilterLabel;
  const addedIds = new Set(listing?.added.map(filterKey));
  const filters = listing
    ? toFilterList(
        listing.pageContext.filters,
        listing.pageContext.filter_match_types
      )
    : [];
  const paragraphs = toParagraphs(message);
  const isOpen =
    status === 'loading' || status === 'streaming' || status === 'done';
  const badge = translate(
    badgeKeyFor(status, shopperAsked, listing),
    translations
  );
  const newLabel = translateLabel(
    'CioQueryRefinement.filters.added',
    translations
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    // An empty box sends nothing, so it starts no turn of the shopper's.
    if (text.trim()) setShopperAsked(true);
    refine(text);
  };

  // The control arm of an A/B test sees the page without Query Refinement.
  if (props.abTest?.isControl) return null;

  return (
    <div
      className="cio-query-refinement-root"
      style={buildThemeStyles(props.theme)}
    >
      <StatusMessage
        component="CioQueryRefinement"
        status={status}
        className="cio-query-refinement-visually-hidden"
        translations={translations}
      />
      <form
        role="search"
        className="cio-query-refinement-form"
        onSubmit={onSubmit}
      >
        <input
          ref={inputRef}
          className="cio-query-refinement-input"
          type="text"
          aria-label={translateLabel(
            'CioQueryRefinement.input.label',
            translations
          )}
          value={text}
          placeholder={translate(
            'CioQueryRefinement.input.placeholder',
            translations
          )}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="cio-query-refinement-submit">
          {translateLabel('CioQueryRefinement.submit', translations)}
        </button>
      </form>
      {isOpen && (
        <div
          className="cio-agent-surface cio-query-refinement-answer"
          aria-busy={status !== 'done'}
        >
          <AgentLabel text={badge} className="cio-query-refinement-badge" />
          {paragraphs.length === 0 && status !== 'done' && (
            <SkeletonLine className="cio-query-refinement-skeleton" />
          )}
          {paragraphs.map((part, index) => (
            // Paragraphs only ever append, so the index is a stable key.
            <p key={index} className="cio-query-refinement-summary">
              {part}
            </p>
          ))}
          {filters.length > 0 && (
            <ul
              className="cio-query-refinement-filters"
              aria-label={translateLabel(
                'CioQueryRefinement.filters.label',
                translations
              )}
            >
              {filters.map((filter) => {
                const added = addedIds.has(filterKey(filter));
                return (
                  <li
                    key={filterKey(filter)}
                    className={`cio-query-refinement-filter${added ? ' cio-query-refinement-filter-added' : ''}`}
                  >
                    {formatFilter(filter)}
                    {added && (
                      <>
                        {' '}
                        <span className="cio-query-refinement-filter-new">
                          {newLabel}
                        </span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {chips && (
            <div
              role="group"
              className="cio-query-refinement-chips"
              aria-label={
                chips.question.trim() ||
                translateLabel('CioQueryRefinement.chips.label', translations)
              }
            >
              {chips.question.trim() && (
                <p className="cio-query-refinement-question">
                  {chips.question}
                </p>
              )}
              {chips.choices.map((choice) => (
                <button
                  key={choice.label}
                  type="button"
                  className="cio-agent-chip cio-query-refinement-chip"
                  onClick={() => {
                    setShopperAsked(true);
                    selectChip(choice);
                    inputRef.current?.focus();
                  }}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Only the shopper's own refinement reports a failure: one the page started fails silently. */}
      {status === 'error' && shopperAsked && (
        <p role="alert" className="cio-query-refinement-error">
          {translateLabel('CioQueryRefinement.error', translations)}
        </p>
      )}
    </div>
  );
}
