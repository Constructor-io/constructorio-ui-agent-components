import formatPrice from '@src/utils/formatPrice';

describe('formatPrice', () => {
  it('should format US dollars with no space after the symbol', () => {
    expect(formatPrice(79)).toBe('$79.00');
    expect(formatPrice(1234.5)).toBe('$1,234.50');
  });
});
