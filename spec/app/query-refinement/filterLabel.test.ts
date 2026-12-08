import defaultFilterLabel from '@src/app/query-refinement/filterLabel';

describe('defaultFilterLabel', () => {
  it("should join a filter's values with commas", () => {
    expect(
      defaultFilterLabel({ name: 'color', value: ['white', 'black'] })
    ).toBe('white, black');
  });

  it('should show a price range in dollars', () => {
    expect(defaultFilterLabel({ name: 'price', range: [25, 1000] })).toBe(
      '$25–$1,000'
    );
    expect(defaultFilterLabel({ name: 'Price', range: ['9.5', '20'] })).toBe(
      '$9.50–$20'
    );
  });

  it('should show a price range sent as one value in dollars', () => {
    expect(defaultFilterLabel({ name: 'price', value: ['0-1000'] })).toBe(
      '$0–$1,000'
    );
    expect(defaultFilterLabel({ name: 'size', value: ['40-44'] })).toBe(
      '40-44'
    );
  });

  it('should show any other range as it came', () => {
    expect(defaultFilterLabel({ name: 'size', range: [40, 44] })).toBe('40–44');
    expect(defaultFilterLabel({ name: 'price', range: ['low', 'high'] })).toBe(
      'low–high'
    );
  });
});
