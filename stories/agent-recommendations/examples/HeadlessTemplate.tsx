import { useAgentRecommendations } from '@src/index';
import type { IAgentRecommendationsProps } from '@src/types';

/** A pod rendered from useAgentRecommendations, with its view and click tracking attached. */
export default function HeadlessTemplate(args: IAgentRecommendationsProps) {
  const { title, products, isLoading, containerRef, trackProductClick } =
    useAgentRecommendations(args);

  if (isLoading && products.length === 0) return <p>Loading…</p>;
  if (products.length === 0) return null;

  return (
    <section ref={containerRef} aria-busy={isLoading}>
      <h2>{title}</h2>
      <ul>
        {products.map((product, index) => (
          <li key={product.url}>
            <a
              href={product.url}
              onClick={() => trackProductClick(product, index)}
            >
              {product.itemName}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
