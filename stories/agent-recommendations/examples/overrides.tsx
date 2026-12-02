import type { IAgentRecommendationsComponentOverrides } from '@src/types';

/** Shared by the ComponentOverrides stories and the guide's snippets. */
export const partOverrides: IAgentRecommendationsComponentOverrides = {
  title: {
    reactNode: ({ title }) => (
      <h2 style={{ margin: 0, fontFamily: 'Georgia, serif', fontWeight: 400 }}>
        {title}
      </h2>
    ),
  },
  productCard: {
    reactNode: ({ product, trackClick }) => (
      <a
        href={product.url}
        onClick={trackClick}
        style={{ display: 'block', padding: 8, color: '#1c1917' }}
      >
        {product.itemName} — ${product.price.toFixed(2)}
      </a>
    ),
  },
};

export const rootOverride: IAgentRecommendationsComponentOverrides = {
  reactNode: ({ title, products, trackProductClick, isLoading }) => {
    if (isLoading && products.length === 0) return <p>Loading…</p>;
    return (
      <section>
        <h2>{title}</h2>
        <ul>
          {products.map((product, index) => (
            <li key={product.url}>
              <a
                href={product.url}
                onClick={() => trackProductClick(product, index)}
              >
                {product.itemName}
              </a>{' '}
              — ${product.price.toFixed(2)}
            </li>
          ))}
        </ul>
      </section>
    );
  },
};
