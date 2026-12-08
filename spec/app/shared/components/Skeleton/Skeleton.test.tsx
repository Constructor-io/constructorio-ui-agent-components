import { render, screen } from '@testing-library/react';

import Skeleton, {
  SkeletonAnswer,
  SkeletonOverviewProducts,
} from '@src/app/shared/components/Skeleton/Skeleton';

describe('Skeleton', () => {
  it('renders default 3 rows with 5 cards each', () => {
    const { container } = render(
      <div>
        <Skeleton />
      </div>
    );
    expect(screen.getAllByText('Finding products for you').length).toBe(3);
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const products = container.querySelectorAll('.cio-agent-skeleton-product');
    expect(products.length).toBe(15);
  });

  it('renders custom number of rows', () => {
    render(<Skeleton rows={1} />);
    expect(screen.getAllByText('Finding products for you').length).toBe(1);
  });

  it('renders custom number of cards per row', () => {
    const { container } = render(
      <div>
        <Skeleton rows={1} cards={4} />
      </div>
    );
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const products = container.querySelectorAll('.cio-agent-skeleton-product');
    expect(products.length).toBe(4);
  });

  it('hides title skeleton when showTitle is false', () => {
    const { container } = render(
      <div>
        <Skeleton rows={1} showTitle={false} />
      </div>
    );
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const title = container.querySelector('.cio-agent-skeleton-title');
    expect(title).toBeNull();
  });

  it("lays AI Overview's answer out as two lines, Show more's place and compact cards, with no label of its own", () => {
    const { container } = render(
      <div>
        <SkeletonAnswer cards={4} addToCart />
      </div>
    );
    expect(screen.queryByText('Finding products for you')).toBeNull();
    /* eslint-disable testing-library/no-container, testing-library/no-node-access */
    expect(
      container.querySelectorAll('.cio-agent-skeleton-answer-line').length
    ).toBe(2);
    expect(
      container.querySelector('.cio-agent-skeleton-answer-more')
    ).toBeTruthy();
    const tiles = container.querySelectorAll('.cio-agent-skeleton-tile');
    expect(tiles.length).toBe(4);
    expect(
      tiles[0].querySelectorAll('.cio-agent-skeleton-tile-name').length
    ).toBe(2);
    expect(
      tiles[0].querySelector('.cio-agent-skeleton-tile-button')
    ).toBeTruthy();
    expect(
      container.querySelector('.cio-agent-skeleton-section')
    ).toHaveAttribute('aria-hidden', 'true');
    /* eslint-enable testing-library/no-container, testing-library/no-node-access */
  });

  it('leaves the button out of compact card placeholders when the cards have none', () => {
    const { container } = render(
      <div>
        <SkeletonOverviewProducts cards={1} />
      </div>
    );
    /* eslint-disable testing-library/no-container, testing-library/no-node-access */
    expect(container.querySelector('.cio-agent-skeleton-tile')).toBeTruthy();
    expect(
      container.querySelector('.cio-agent-skeleton-tile-button')
    ).toBeNull();
    /* eslint-enable testing-library/no-container, testing-library/no-node-access */
  });

  it('shows title skeleton by default', () => {
    const { container } = render(
      <div>
        <Skeleton rows={1} />
      </div>
    );
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const title = container.querySelector('.cio-agent-skeleton-title');
    expect(title).toBeTruthy();
  });
});
