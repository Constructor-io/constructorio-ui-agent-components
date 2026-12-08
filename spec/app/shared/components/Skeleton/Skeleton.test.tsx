import { render } from '@testing-library/react';

import {
  SkeletonAnswer,
  SkeletonOverviewProducts,
  SkeletonRecommendations,
} from '@src/app/shared/components/Skeleton/Skeleton';

/* eslint-disable testing-library/no-container, testing-library/no-node-access */
describe('Skeleton', () => {
  it("lays Agent Recommendations' pod out as the title's line and a row of cards, with no label of its own", () => {
    const { container } = render(
      <div>
        <SkeletonRecommendations cards={4} />
      </div>
    );
    const placeholder = container.querySelector(
      '.cio-agent-skeleton-recommendations'
    );
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(
      container.querySelectorAll('.cio-agent-skeleton-recommendations-title')
        .length
    ).toBe(1);
    expect(
      container.querySelectorAll('.cio-agent-skeleton-product').length
    ).toBe(4);
    expect(container.querySelector('.cio-agent-label')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
  });

  it("lays AI Overview's answer out as two lines, a row of chips and compact cards, with no label of its own", () => {
    const { container } = render(
      <div>
        <SkeletonAnswer cards={4} addToCart />
      </div>
    );
    expect(
      container.querySelectorAll('.cio-agent-skeleton-answer-line').length
    ).toBe(2);
    expect(
      container.querySelectorAll(
        '.cio-agent-skeleton-chips .cio-agent-skeleton-chip'
      ).length
    ).toBe(3);
    const tiles = container.querySelectorAll('.cio-agent-skeleton-tile');
    expect(tiles.length).toBe(4);
    expect(
      tiles[0].querySelectorAll('.cio-agent-skeleton-tile-name').length
    ).toBe(2);
    expect(
      tiles[0].querySelector('.cio-agent-skeleton-tile-button')
    ).toBeTruthy();
    expect(
      container.querySelector('.cio-agent-skeleton-answer')
    ).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.cio-agent-label')).toBeNull();
  });

  it('leaves the button out of compact card placeholders when the cards have none', () => {
    const { container } = render(
      <div>
        <SkeletonOverviewProducts cards={1} />
      </div>
    );
    expect(container.querySelector('.cio-agent-skeleton-tile')).toBeTruthy();
    expect(
      container.querySelector('.cio-agent-skeleton-tile-button')
    ).toBeNull();
  });
});
/* eslint-enable testing-library/no-container, testing-library/no-node-access */
