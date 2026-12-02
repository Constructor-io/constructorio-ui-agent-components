import { useCallback, useEffect, useRef } from 'react';

/**
 * The shared carousel's tiles, in the order of `products`. Overriding a card keeps its tile, so the
 * pod finds its tiles without markup of its own.
 */
const TILE_SELECTOR = '[data-slot="carousel-item"]';

/**
 * Marks a tile in markup of the customer's own, with its position in `products`: `getProductProps`
 * sets it, for a root override or the hook.
 */
export const OWN_TILE_ATTRIBUTE = 'data-cio-agent-recommendations-tile';

/** The pod's tiles and their positions in `products`: the carousel's, or those marked in custom markup. */
function findTiles(root: Element): Map<Element, number> {
  const tiles = new Map<Element, number>();
  root.querySelectorAll(TILE_SELECTOR).forEach((tile, index) => {
    tiles.set(tile, index);
  });
  root.querySelectorAll(`[${OWN_TILE_ATTRIBUTE}]`).forEach((tile) => {
    const index = Number(tile.getAttribute(OWN_TILE_ATTRIBUTE));
    if (Number.isInteger(index) && index >= 0) tiles.set(tile, index);
  });
  return tiles;
}

// Fine steps, so the observer reports each element close to where it meets the rule.
const THRESHOLDS = Array.from({ length: 101 }, (_, step) => step / 100);

/**
 * The beacon's `inView` rule: the visible width and height are each at least half of the element's,
 * or half of the viewport's where the viewport is smaller.
 */
function meetsViewRule(entry: IntersectionObserverEntry): boolean {
  const { boundingClientRect: element, intersectionRect: visible } = entry;
  if (!entry.isIntersecting || !element.width || !element.height) return false;
  const viewport = entry.rootBounds ?? {
    width: window.innerWidth,
    height: window.innerHeight,
  };
  return (
    visible.width >= Math.min(element.width, viewport.width) / 2 &&
    visible.height >= Math.min(element.height, viewport.height) / 2
  );
}

interface UseViewportTrackingProps {
  /**
   * Sends the pod view, with the positions of the tiles in view, or `null` when the pod's markup
   * has no tiles (custom markup without getProductProps, or the control arm's placeholder).
   */
  onView: (viewed: number[] | null) => void;
  /** Identifies the response on screen, or `null` while the pod has nothing to show. */
  contentKey: string | null;
}

/**
 * Sends one pod view per response, by the recommendation events' view rule: once the pod is in view
 * and at least one of its tiles is too. Tiles are the carousel's items, or the elements marked by getProductProps;
 * where there are none, the pod being in view is enough. Scrolling away and back sends nothing more.
 */
export default function useViewportTracking({
  onView,
  contentKey,
}: UseViewportTrackingProps): (node: HTMLElement | null) => void {
  const onViewRef = useRef(onView);
  const contentKeyRef = useRef(contentKey);
  const sentKeyRef = useRef<string | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const isPodInViewRef = useRef(false);
  const tilesRef = useRef(new Map<Element, number>());
  const tilesInViewRef = useRef(new Set<Element>());

  useEffect(() => {
    onViewRef.current = onView;
  }, [onView]);

  // Stable: only reads refs.
  const evaluate = useCallback(() => {
    const key = contentKeyRef.current;
    if (key === null || key === sentKeyRef.current || !isPodInViewRef.current)
      return;
    if (tilesRef.current.size === 0) {
      sentKeyRef.current = key;
      onViewRef.current(null);
      return;
    }
    const viewed = [
      ...new Set(
        [...tilesRef.current]
          .filter(([tile]) => tilesInViewRef.current.has(tile))
          .map(([, index]) => index)
      ),
    ].sort((a, b) => a - b);
    if (viewed.length === 0) return;
    sentKeyRef.current = key;
    onViewRef.current(viewed);
  }, []);

  // The tiles change with the response, so they are found again for each one.
  const observeTiles = useCallback(() => {
    const root = rootRef.current;
    const observer = observerRef.current;
    if (!root || !observer) return;
    tilesRef.current.forEach((_, tile) => observer.unobserve(tile));
    tilesRef.current = findTiles(root);
    tilesInViewRef.current = new Set();
    tilesRef.current.forEach((_, tile) => observer.observe(tile));
  }, []);

  useEffect(() => {
    contentKeyRef.current = contentKey;
    observeTiles();
    evaluate();
  }, [contentKey, observeTiles, evaluate]);

  const containerRef = useCallback(
    (node: HTMLElement | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      rootRef.current = node;
      isPodInViewRef.current = false;
      if (!node) return;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const inView = meetsViewRule(entry);
            if (entry.target === rootRef.current) {
              isPodInViewRef.current = inView;
            } else if (inView) {
              tilesInViewRef.current.add(entry.target);
            } else {
              tilesInViewRef.current.delete(entry.target);
            }
          });
          evaluate();
        },
        { threshold: THRESHOLDS }
      );
      observerRef.current = observer;
      observer.observe(node);
      observeTiles();
    },
    [evaluate, observeTiles]
  );

  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    },
    []
  );

  return containerRef;
}
