import { type CSSProperties, useEffect, useState } from 'react';

import { CioQueryRefinement } from '@src/index';
import type { IListingPageContext } from '@src/types';

import {
  type DemoArgs,
  demoIdentity,
  demoPageContext,
  type DemoProduct,
  searchListing,
} from './fixtures';

function activeFilters(pageContext: IListingPageContext): string {
  const { filters } = pageContext;
  const list = Array.isArray(filters)
    ? filters.map((f) => (f.value ?? []).join(', '))
    : Object.values(filters ?? {}).map((v) =>
        Array.isArray(v) ? v.join(', ') : v
      );
  return list.join(' · ');
}

const styles: Record<string, CSSProperties> = {
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    width: '100%',
    fontFamily: 'Inter, sans-serif',
  },
  title: { margin: 0, fontSize: 20 },
  filters: { margin: 0, fontSize: 13, color: '#4b5563' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
    gap: 16,
  },
  card: {
    height: 180,
    border: '1px solid #e5e7eb',
    borderRadius: 12,
    background: '#f5f5f5',
  },
  product: { display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 },
  image: {
    width: '100%',
    aspectRatio: '3 / 4',
    objectFit: 'cover',
    borderRadius: 12,
    background: '#f5f5f5',
  },
};

/**
 * The demo's product listing page. It owns the listing, as your page does: it passes it to the
 * component, takes back the one `onListingChange` reports, and runs its search on the demo index.
 */
export default function DemoPlp(props: DemoArgs) {
  const [pageContext, setPageContext] =
    useState<IListingPageContext>(demoPageContext);
  const [found, setFound] = useState<{
    listing: IListingPageContext;
    products: DemoProduct[];
  } | null>(null);
  const products = found?.listing === pageContext ? found.products : null;

  useEffect(() => {
    const controller = new AbortController();
    void searchListing(pageContext, controller.signal)
      .catch(() => [])
      .then((list) => {
        if (!controller.signal.aborted) {
          setFound({ listing: pageContext, products: list });
        }
      });
    return () => controller.abort();
  }, [pageContext]);

  return (
    <div style={styles.page}>
      <h2 style={styles.title}>Results for “{pageContext.search_term}”</h2>
      <CioQueryRefinement
        {...demoIdentity}
        {...props}
        pageContext={pageContext}
        callbacks={{
          ...props.callbacks,
          onListingChange: (next, change) => {
            setPageContext(next);
            props.callbacks?.onListingChange?.(next, change);
          },
        }}
      />
      <p className="demo-plp-filters" style={styles.filters}>
        Your search runs with: {activeFilters(pageContext)}
      </p>
      {products ? (
        <ul
          style={{ ...styles.grid, listStyle: 'none', margin: 0, padding: 0 }}
        >
          {products.map((p) => (
            <li key={p.id} style={styles.product}>
              <img src={p.imageUrl} alt="" style={styles.image} />
              {p.name}
            </li>
          ))}
        </ul>
      ) : (
        <div style={styles.grid} aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} style={styles.card} />
          ))}
        </div>
      )}
    </div>
  );
}
