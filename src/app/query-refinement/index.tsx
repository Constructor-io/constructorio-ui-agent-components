import {
  type FormEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
  useState,
} from 'react';

import type {
  IFilterExpression,
  IListingChange,
  IQueryRefinementProps,
  IRefinementChoice,
  QueryRefinementStatus,
  Translations,
} from '@src/types';
import buildThemeStyles from '@src/utils/theme';
import toParagraphs from '@src/utils/toParagraphs';
import translate, { translateLabel } from '@src/utils/translate';

import AgentLabel from '../shared/components/AgentLabel/AgentLabel';
import { SkeletonLine } from '../shared/components/Skeleton/Skeleton';
import StatusMessage from '../shared/components/StatusMessage/StatusMessage';
import { toFilterList } from '../shared/services/filterList';

import defaultFilterLabel from './filterLabel';
import { filterKey, isEditable, listingKey } from './queryRefinementClient';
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
  if (status !== 'done' && status !== 'error') {
    return shopperAsked
      ? 'CioQueryRefinement.badge.loading'
      : 'CioQueryRefinement.badge.summary';
  }
  return listing && listing.added.length + listing.removed.length > 0
    ? 'CioQueryRefinement.badge'
    : 'CioQueryRefinement.badge.summary';
}

const ICON_PATHS = {
  send: 'M5 12h14M13 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
};

/** A stroke icon beside, or inside, a button that names it. */
function Icon({ name, size }: { name: keyof typeof ICON_PATHS; size: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/**
 * The box's words. Once sent, they go when the turn succeeds and stay when it fails, so the shopper
 * can try again.
 */
function useEntryText(status: QueryRefinementStatus) {
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  if (sent && (status === 'done' || status === 'error')) {
    setSent(false);
    if (status === 'done') setText('');
  }
  return {
    text,
    setText,
    sendText: () => setSent(true),
    clearText: () => {
      setSent(false);
      setText('');
    },
  };
}

/** The box for the shopper's own words, with its send button inside and, when given, a close button. */
function Entry({
  inputRef,
  text,
  onText,
  onSubmit,
  onClose,
  translations,
}: {
  inputRef: Ref<HTMLInputElement>;
  text: string;
  onText: (text: string) => void;
  onSubmit: (event: FormEvent) => void;
  onClose?: () => void;
  translations?: Translations;
}) {
  return (
    // Esc closes the box, as Close does.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="cio-query-refinement-entry"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && onClose) onClose();
      }}
    >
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
          onChange={(event) => onText(event.target.value)}
        />
        <button
          type="submit"
          className="cio-query-refinement-submit"
          aria-label={translateLabel('CioQueryRefinement.submit', translations)}
        >
          <Icon name="send" size={16} />
        </button>
      </form>
      {onClose && (
        <button
          type="button"
          className="cio-query-refinement-close"
          aria-label={translateLabel('CioQueryRefinement.close', translations)}
          onClick={onClose}
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

/** The listing's filters as the chips the shopper has chosen, the ones they may change removable. */
function Filters({
  filters,
  addedIds,
  formatFilter,
  onRemove,
  translations,
}: {
  filters: IFilterExpression[];
  addedIds: Set<string>;
  /** The site's display names; the built-in labels otherwise. */
  formatFilter?: (filter: IFilterExpression) => string;
  /** Unset while a turn runs: there's no listing to take a filter off until it's done. */
  onRemove?: (filter: IFilterExpression) => void;
  translations?: Translations;
}) {
  const removeLabel = translateLabel(
    'CioQueryRefinement.filters.remove',
    translations
  );
  return (
    <ul
      className="cio-query-refinement-filters"
      aria-label={translateLabel(
        'CioQueryRefinement.filters.label',
        translations
      )}
    >
      {filters.map((filter) => {
        const added = addedIds.has(filterKey(filter));
        const label = (formatFilter ?? defaultFilterLabel)(filter);
        return (
          <li
            key={filterKey(filter)}
            className={`cio-query-refinement-filter${added ? ' cio-query-refinement-filter-added' : ''}`}
          >
            {label}
            {/* A fixed filter is the site's: the shopper can't take it off. */}
            {onRemove && isEditable(filter) && (
              <button
                type="button"
                className="cio-query-refinement-filter-remove"
                aria-label={`${removeLabel} ${label}`}
                onClick={() => onRemove(filter)}
              >
                <Icon name="close" size={12} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The agent's next question and its chips, then "Something else" unless its box is open. */
function NextChips({
  chips,
  otherRef,
  showOther,
  onChoose,
  onOther,
  translations,
}: {
  chips: { question: string; choices: IRefinementChoice[] };
  otherRef: Ref<HTMLButtonElement>;
  showOther: boolean;
  onChoose: (choice: IRefinementChoice) => void;
  onOther: () => void;
  translations?: Translations;
}) {
  const question = chips.question.trim();
  return (
    <div
      role="group"
      className="cio-query-refinement-chips"
      aria-label={
        question ||
        translateLabel('CioQueryRefinement.chips.label', translations)
      }
    >
      {question && (
        <p className="cio-query-refinement-question">{chips.question}</p>
      )}
      {chips.choices.map((choice) => (
        <button
          key={choice.label}
          type="button"
          className="cio-agent-chip cio-query-refinement-chip"
          onClick={() => onChoose(choice)}
        >
          {choice.label}
        </button>
      ))}
      {showOther && (
        <button
          ref={otherRef}
          type="button"
          className="cio-agent-chip cio-query-refinement-other"
          onClick={onOther}
        >
          {translateLabel('CioQueryRefinement.other', translations)}
        </button>
      )}
    </div>
  );
}

/**
 * After a failure the box stays, so the shopper can try again. Only the shopper's own refinement
 * reports the failure: one the page started fails silently.
 */
function Failure({
  shopperAsked,
  translations,
  children,
}: {
  shopperAsked: boolean;
  translations?: Translations;
  children: ReactNode;
}) {
  return (
    <>
      {shopperAsked && (
        <p role="alert" className="cio-query-refinement-error">
          {translateLabel('CioQueryRefinement.error', translations)}
        </p>
      )}
      {children}
    </>
  );
}

type FocusTarget = 'input' | 'other' | 'answer';

/**
 * Moves focus after the next render, once the element is there: into the box "Something else"
 * opened, back to "Something else" when the box closes, or to the answer when the control the
 * shopper used goes away with the turn it started. When the shopper's turn fails the answer goes
 * too, so focus that fell to the page moves into the box, where they can try again.
 */
function useFocusAfterRender(shopperFailed: boolean) {
  const next = useRef<FocusTarget | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const otherRef = useRef<HTMLButtonElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = next.current;
    next.current = null;
    if (target === 'input') inputRef.current?.focus();
    if (target === 'other') otherRef.current?.focus();
    if (target === 'answer') answerRef.current?.focus();
    if (shopperFailed && document.activeElement === document.body) {
      inputRef.current?.focus();
    }
  });
  const focusNext = (target: FocusTarget) => {
    next.current = target;
  };
  return { inputRef, otherRef, answerRef, focusNext };
}

/** The statuses the answer shows in: from the moment a turn starts until it's done. */
const ANSWER_SHOWN: QueryRefinementStatus[] = ['loading', 'streaming', 'done'];

/**
 * Whether the answer shows: from the moment a turn starts until it's done, and after a turn that
 * failed once its summary or chips had arrived, above the failure.
 */
function isAnswerShown(
  status: QueryRefinementStatus,
  hasSummary: boolean,
  hasChips: boolean
): boolean {
  return (
    ANSWER_SHOWN.includes(status) ||
    (status === 'error' && (hasSummary || hasChips))
  );
}

/** The filters of the listing the last refinement produced, in list form. */
function activeFilters(
  listing: ReturnType<typeof useQueryRefinement>['listing']
): IFilterExpression[] {
  if (!listing) return [];
  return toFilterList(
    listing.pageContext.filters,
    listing.pageContext.filter_match_types
  );
}

/**
 * Pre-built Query Refinement for a product listing page: the agent's summary, the listing's active
 * filters as chips the shopper can remove, and chips for the next refinement, with "Something else"
 * opening a box for the shopper's own words. Your page keeps rendering the products: run your search
 * or browse call with the `pageContext` that `callbacks.onListingChange` reports, and pass it back as
 * `pageContext`.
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
  const { status, message, listing, chips, refine, selectChip, removeFilter } =
    useQueryRefinement(props);
  const { callbacks, translations } = props;
  const { text, setText, sendText, clearText } = useEntryText(status);
  // Whether the shopper opened "Something else" to type their own words.
  const [typing, setTyping] = useState(false);
  // Whether the turn in flight is the shopper's: typed words, a chip or a removed filter. A new
  // listing from the site starts a turn of its own, so it clears this.
  const [shopperAsked, setShopperAsked] = useState(false);
  // Compared by content, as the data hook does: a site that re-renders with an equal listing written
  // inline starts no turn.
  const pageKey = listingKey(props.pageContext);
  const [seenPageKey, setSeenPageKey] = useState(pageKey);
  if (pageKey !== seenPageKey) {
    setSeenPageKey(pageKey);
    setShopperAsked(false);
    setTyping(false);
    clearText();
  }

  const { inputRef, otherRef, answerRef, focusNext } = useFocusAfterRender(
    status === 'error' && shopperAsked
  );

  const done = status === 'done';
  const filters = activeFilters(listing);
  const paragraphs = toParagraphs(message);
  const isOpen = isAnswerShown(status, paragraphs.length > 0, !!chips);
  // Nothing more is coming: the turn is done, or failed after its summary or chips arrived.
  const settled = done || status === 'error';

  const startShopperTurn = () => {
    setShopperAsked(true);
    setTyping(false);
    focusNext('answer');
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    // An empty box sends nothing, so it starts no turn of the shopper's.
    if (!text.trim()) return;
    startShopperTurn();
    sendText();
    refine(text);
  };

  // Close returns to the chips, so it's offered only when there are chips to return to.
  const entry = (
    <Entry
      inputRef={inputRef}
      text={text}
      onText={setText}
      onSubmit={onSubmit}
      onClose={
        done && chips
          ? () => {
              setTyping(false);
              focusNext('other');
            }
          : undefined
      }
      translations={translations}
    />
  );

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
      {isOpen && (
        <div
          ref={answerRef}
          tabIndex={-1}
          className="cio-agent-surface cio-query-refinement-answer"
          aria-busy={!settled}
        >
          <AgentLabel
            text={translate(
              badgeKeyFor(status, shopperAsked, listing),
              translations
            )}
            className="cio-query-refinement-badge"
          />
          {paragraphs.length === 0 && !settled && (
            <SkeletonLine className="cio-query-refinement-skeleton" />
          )}
          {paragraphs.map((part, index) => (
            // Paragraphs only ever append, so the index is a stable key.
            <p key={index} className="cio-query-refinement-summary">
              {part}
            </p>
          ))}
          {filters.length > 0 && (
            <Filters
              filters={filters}
              addedIds={new Set(listing?.added.map(filterKey))}
              formatFilter={callbacks?.formatFilter}
              onRemove={
                done
                  ? (filter) => {
                      startShopperTurn();
                      clearText();
                      removeFilter(filter);
                    }
                  : undefined
              }
              translations={translations}
            />
          )}
          {chips && (
            <NextChips
              chips={chips}
              otherRef={otherRef}
              showOther={!typing}
              onChoose={(choice) => {
                startShopperTurn();
                clearText();
                selectChip(choice);
              }}
              onOther={() => {
                setTyping(true);
                focusNext('input');
              }}
              translations={translations}
            />
          )}
          {/* The box shows once the answer is in: when the shopper opened it, or when there are no
              chips to lead with. */}
          {done && (typing || !chips) && entry}
        </div>
      )}
      {status === 'error' && (
        <Failure shopperAsked={shopperAsked} translations={translations}>
          {entry}
        </Failure>
      )}
    </div>
  );
}
