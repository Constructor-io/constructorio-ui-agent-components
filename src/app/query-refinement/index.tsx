import { type CSSProperties, type FormEvent, useRef, useState } from 'react';

import type {
  IFilterExpression,
  IQueryRefinementProps,
  QueryRefinementStatus,
  Translations,
} from '../../types';
import buildThemeStyles from '../../utils/theme';
import translate, { translateLabel } from '../../utils/translate';

import { filterKey, toFilterList } from './queryRefinementClient';
import useQueryRefinement from './useQueryRefinement';

import '../../styles.css';
import './index.css';

/** Inline, so text for assistive technology stays hidden without the optional stylesheet. */
const visuallyHidden: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

function describeStatus(
  status: QueryRefinementStatus,
  translations?: Translations
): string {
  if (status === 'loading' || status === 'streaming') {
    return translateLabel('CioQueryRefinement.status.loading', translations);
  }
  if (status === 'done') {
    return translateLabel('CioQueryRefinement.status.done', translations);
  }
  return '';
}

function defaultFilterLabel(filter: IFilterExpression): string {
  if (filter.range) return `${filter.range[0]}–${filter.range[1]}`;
  return (filter.value ?? []).join(', ');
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
 *   cioJsClient={cioJsClient}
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
  const paragraphs = message.split('\n\n').filter((part) => part.trim());
  const isOpen =
    status === 'loading' || status === 'streaming' || status === 'done';
  const badge = translate('CioQueryRefinement.badge', translations);
  const newLabel = translateLabel(
    'CioQueryRefinement.filters.added',
    translations
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    refine(text);
  };

  // The control arm of an A/B test sees the page without Query Refinement.
  if (props.abTest?.isControl) return null;

  return (
    <div
      className="cio-query-refinement-root"
      style={buildThemeStyles(props.theme)}
    >
      <div
        role="status"
        className="cio-query-refinement-visually-hidden"
        style={visuallyHidden}
      >
        {describeStatus(status, translations)}
      </div>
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
          className="cio-query-refinement-answer"
          aria-busy={status !== 'done'}
        >
          {badge && <p className="cio-query-refinement-badge">{badge}</p>}
          {paragraphs.length === 0 && status !== 'done' && (
            <div className="cio-query-refinement-skeleton" aria-hidden="true" />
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
                      <span
                        className="cio-query-refinement-visually-hidden"
                        style={visuallyHidden}
                      >
                        {`, ${newLabel}`}
                      </span>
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
                  className="cio-query-refinement-chip"
                  onClick={() => {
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
    </div>
  );
}
