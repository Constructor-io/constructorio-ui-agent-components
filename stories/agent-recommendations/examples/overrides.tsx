import type { IAgentRecommendationsComponentOverrides } from '@src/types';

/** Shared by the ComponentOverrides stories and the guide's snippets. */
export const partOverrides: IAgentRecommendationsComponentOverrides = {
  title: {
    reactNode: ({ title }) => (
      <div>
        <p
          style={{
            margin: 0,
            fontSize: 12,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#78716c',
          }}
        >
          Picked for this item
        </p>
        <h2
          style={{
            margin: '4px 0 0',
            fontFamily: 'Georgia, serif',
            fontSize: 28,
            fontWeight: 400,
          }}
        >
          {title}
        </h2>
      </div>
    ),
  },
  productCard: {
    reactNode: ({ product, index, trackClick }) => (
      <a
        href={product.url}
        onClick={trackClick}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          width: '100%',
          color: '#1c1917',
          textDecoration: 'none',
        }}
      >
        <span
          style={{
            position: 'relative',
            display: 'block',
            aspectRatio: '3 / 4',
            borderRadius: 16,
            overflow: 'hidden',
            background: '#f5f5f4',
          }}
        >
          {/* The name below already names the link. */}
          <img
            src={product.imageUrl}
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              padding: '2px 10px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.9)',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            No. {index + 1}
          </span>
        </span>
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 16 }}>
          {product.itemName}
        </span>
        <span style={{ fontSize: 14, fontWeight: 600 }}>
          ${product.price.toFixed(2)}
        </span>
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
