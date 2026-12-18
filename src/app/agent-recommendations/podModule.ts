import type { IProduct } from '@src/types';
import isRecord from '@src/utils/isRecord';
import toProduct from '@src/utils/toProduct';

/** The module type this library renders. Any other type renders as a classic pod. */
export const MODULE_TYPE = 'item_sets';

/** How the shopper picks item sets: `single` can be cleared, `single_required` cannot. */
export type ItemSetSelection = 'single' | 'single_required' | 'multiple';

const SELECTIONS: readonly string[] = ['single', 'single_required', 'multiple'];

/** A labelled group of the pod's tiles that the shopper switches to without a request. */
export interface ItemSet {
  id: string;
  label: string;
  /** Shown in place of the heading's description while the set is selected. */
  description?: string;
  /** The set's tiles, in its `items` order. Never empty. */
  products: IProduct[];
}

/** One pod as it renders: its results, and its module when it has one this library renders. */
export interface Pod {
  /** The pod's own `result_id` (`response.result_id`), which its tracking events carry. */
  resultId: string | null;
  /** The heading's title, else the pod's display name; empty when neither is sent. */
  title: string;
  /** The heading's description; empty when none is sent. */
  description: string;
  /** The pod's classic results, shown while no item set is selected. */
  products: IProduct[];
  /** `response.module_type` when the module is rendered, else `null` (a classic pod). */
  moduleType: string | null;
  itemSets: ItemSet[];
  selection: ItemSetSelection;
  /** The item set to start with, when one is sent and it survived resolution. */
  defaultItemSetId: string | null;
  /** Each tile's note, by `tileKey`. */
  notes: Map<string, string>;
}

type Raw = Record<string, unknown>;

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : '';

/** Identifies a tile: an item, or one of its variations. Absent and null variations match. */
export function tileKey(itemId: unknown, variationId?: unknown): string {
  return JSON.stringify([
    String(itemId),
    typeof variationId === 'string' && variationId ? variationId : null,
  ]);
}

function asTile(raw: unknown): [string, IProduct] | null {
  if (!isRecord(raw) || !isRecord(raw.data)) return null;
  const { id, variation_id: variationId } = raw.data;
  if (typeof id !== 'string' || id === '') return null;
  const product = toProduct(raw);
  return product ? [tileKey(id, variationId), product] : null;
}

function tilesOf(results: unknown): Array<[string, IProduct]> {
  return Array.isArray(results)
    ? results.map(asTile).filter((tile) => tile !== null)
    : [];
}

/** The module events that point to the pod, in their arrays' order. */
function eventsFor(body: Raw, field: string, target: string): Raw[] {
  const list = body[field];
  return Array.isArray(list)
    ? list.filter(
        (event): event is Raw =>
          isRecord(event) && event.target_result_id === target
      )
    : [];
}

/** Each heading field keeps its first value; a heading with a mistyped field is dropped. */
function readHeading(events: Raw[]) {
  const heading = { title: '', description: '' };
  events.forEach((event) => {
    const { title, description } = event;
    const valid =
      (title === undefined || typeof title === 'string') &&
      (description === undefined || typeof description === 'string') &&
      (title !== undefined || description !== undefined);
    if (!valid) return;
    if (!heading.title) heading.title = text(title);
    if (!heading.description) heading.description = text(description);
  });
  return heading;
}

function readItemSet(
  raw: unknown,
  tiles: Map<string, IProduct>
): ItemSet | null {
  if (!isRecord(raw) || !Array.isArray(raw.items)) return null;
  const id = text(raw.id);
  const label = text(raw.label);
  if (!id || !label) return null;
  const seen = new Set<string>();
  const products = raw.items.flatMap((item) => {
    if (!isRecord(item) || typeof item.item_id !== 'string') return [];
    const key = tileKey(item.item_id, item.variation_id);
    const product = tiles.get(key);
    if (!product || seen.has(key)) return [];
    seen.add(key);
    return [product];
  });
  if (products.length === 0) return null;
  const description = text(raw.description);
  return { id, label, ...(description && { description }), products };
}

/**
 * The item sets of every `item_sets` event, the first event's `selection` and default. A later
 * event only adds sets with new ids. Its own `results` tiles resolve its sets, with the pod's.
 */
function readItemSets(events: Raw[], podTiles: Map<string, IProduct>) {
  const itemSets: ItemSet[] = [];
  let selection: ItemSetSelection = 'single';
  let defaultItemSetId: string | null = null;
  let first = true;
  events.forEach((event) => {
    if (typeof event.selection !== 'string' || !Array.isArray(event.item_sets))
      return;
    if (first) {
      first = false;
      selection = SELECTIONS.includes(event.selection)
        ? (event.selection as ItemSetSelection)
        : 'single';
      defaultItemSetId = text(event.default_item_set_id) || null;
    }
    const tiles = new Map([...podTiles, ...tilesOf(event.results)]);
    event.item_sets.forEach((raw) => {
      const itemSet = readItemSet(raw, tiles);
      if (itemSet && !itemSets.some((each) => each.id === itemSet.id)) {
        itemSets.push(itemSet);
      }
    });
  });
  if (!itemSets.some((each) => each.id === defaultItemSetId)) {
    defaultItemSetId = null;
  }
  return { itemSets, selection, defaultItemSetId };
}

/** A tile keeps its first note. */
function readNotes(events: Raw[]): Map<string, string> {
  const notes = new Map<string, string>();
  events.forEach((event) => {
    if (!Array.isArray(event.item_notes)) return;
    event.item_notes.forEach((note) => {
      if (!isRecord(note) || typeof note.item_id !== 'string') return;
      const noteText = text(note.text);
      const key = tileKey(note.item_id, note.variation_id);
      if (noteText && !notes.has(key)) notes.set(key, noteText);
    });
  });
  return notes;
}

/**
 * Reads one pod from a `/recommendations/zero_state` JSON body, by the RFC's rules for rendering a
 * pod's module: the first `item_results` element of type `recommendations` is the pod, and the
 * `headings`, `item_set_lists` and `item_note_lists` elements that point to its `result_id` are its
 * module. A module type other than `item_sets`, or none, is a classic pod. Malformed parts are
 * dropped one at a time, and the first of a repeated part wins. `null` when the body has no pod.
 */
export function readPod(body: unknown): Pod | null {
  if (!isRecord(body) || !Array.isArray(body.item_results)) return null;
  const element = body.item_results.find(
    (each): each is Raw =>
      isRecord(each) &&
      isRecord(each.request) &&
      each.request.type === 'recommendations' &&
      isRecord(each.response)
  );
  if (!element) return null;
  const response = element.response as Raw;
  const podTiles = tilesOf(response.results);
  const resultId = text(response.result_id) || null;

  const pod: Pod = {
    resultId,
    title: text(element.title),
    description: '',
    products: podTiles.map(([, product]) => product),
    moduleType: null,
    itemSets: [],
    selection: 'single',
    defaultItemSetId: null,
    notes: new Map(),
  };
  if (response.module_type !== MODULE_TYPE || !resultId) return pod;

  const heading = readHeading(eventsFor(body, 'headings', resultId));
  return {
    ...pod,
    title: heading.title || pod.title,
    description: heading.description,
    moduleType: MODULE_TYPE,
    ...readItemSets(
      eventsFor(body, 'item_set_lists', resultId),
      new Map(podTiles)
    ),
    notes: readNotes(eventsFor(body, 'item_note_lists', resultId)),
  };
}

/** The item sets to show as chips. Under `single_required`, one set left is always selected. */
export function chipsFor(pod: Pod): ItemSet[] {
  if (pod.selection === 'single_required' && pod.itemSets.length < 2) return [];
  return pod.itemSets;
}

/** The item sets selected when the pod first renders. */
export function initialSelection(pod: Pod): string[] {
  if (pod.defaultItemSetId) return [pod.defaultItemSetId];
  if (pod.selection === 'single_required' && pod.itemSets.length > 0) {
    return [pod.itemSets[0].id];
  }
  return [];
}

/** The selection after the shopper taps the item set `id`. */
export function toggleSelection(
  pod: Pod,
  selected: string[],
  id: string
): string[] {
  const isSelected = selected.includes(id);
  switch (pod.selection) {
    case 'single_required':
      return [id];
    case 'multiple':
      return isSelected
        ? selected.filter((each) => each !== id)
        : [...selected, id];
    default:
      return isSelected ? [] : [id];
  }
}

/** What the pod shows for a selection: its heading copy and its tiles. */
export function shownFor(pod: Pod, selected: string[]) {
  const sets = pod.itemSets.filter((each) => selected.includes(each.id));
  if (sets.length === 0) {
    return { description: pod.description, products: pod.products };
  }
  const seen = new Set<string>();
  const products = sets
    .flatMap((each) => each.products)
    .filter((product) => {
      const key = tileKey(product.itemId, product.variationId);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const description =
    (sets.length === 1 && sets[0].description) || pod.description;
  return { description, products };
}
