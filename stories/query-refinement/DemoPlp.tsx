import { type CSSProperties, useState } from 'react';

import { CioQueryRefinement } from '@src/index';
import type { IListingPageContext } from '@src/types';

import { type DemoArgs, demoIdentity, demoPageContext } from './fixtures';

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
};

/**
 * The demo's product listing page. It owns the listing, as your page does: it passes it to the
 * component and takes back the one `onListingChange` reports. A real page would run its search here.
 */
export default function DemoPlp(props: DemoArgs) {
  const [pageContext, setPageContext] =
    useState<IListingPageContext>(demoPageContext);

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
      <div style={styles.grid} aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} style={styles.card} />
        ))}
      </div>
    </div>
  );
}
