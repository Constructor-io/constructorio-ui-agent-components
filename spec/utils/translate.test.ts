import translate, { translateLabel } from '@src/utils/translate';

describe('translateLabel', () => {
  it('returns the override when it is set', () => {
    expect(
      translateLabel('CioAgent.carousel.next', {
        'CioAgent.carousel.next': 'Forward',
      })
    ).toBe('Forward');
  });

  it('falls back to the default when the override is blank', () => {
    expect(
      translateLabel('CioAgent.carousel.next', {
        'CioAgent.carousel.next': '',
      })
    ).toBe('Next products');
  });

  it('falls back to the default when the override is whitespace', () => {
    expect(
      translateLabel('CioAgent.carousel.next', {
        'CioAgent.carousel.next': '   ',
      })
    ).toBe('Next products');
  });
});

describe('translate', () => {
  it('returns default translation for known keys', () => {
    expect(translate('CioAgent.skeleton.thinking')).toBe(
      'Finding products for you'
    );
    expect(translate('CioAgent.carousel.label')).toBe('Products');
  });

  it('names the overview badge AI Overview', () => {
    expect(translate('CioAgentOverview.badge')).toBe('AI Overview');
  });

  it('has no defaults for the removed category, error and section keys', () => {
    [
      'CioAgentOverview.categories.viewSuggestions',
      'CioAgentOverview.categories.carouselLabel',
      'CioAgentOverview.error.message',
      'CioAgentOverview.section.aiBadge',
      'CioAgentOverview.section.viewMore',
    ].forEach((key) => expect(translate(key)).toBe(key));
  });

  it('returns custom translation when override is provided', () => {
    const translations = {
      'CioAgent.skeleton.thinking': 'Working on it',
    } as const;

    expect(translate('CioAgent.skeleton.thinking', translations)).toBe(
      'Working on it'
    );
  });

  it('falls back to default when override does not include the key', () => {
    const translations = {
      'CioAgent.skeleton.thinking': 'Working on it',
    } as const;

    expect(translate('CioAgent.carousel.label', translations)).toBe('Products');
  });

  it('returns the key itself for unknown keys not in defaults', () => {
    expect(translate('some.unknown.key')).toBe('some.unknown.key');
  });

  it('returns default when translations argument is undefined', () => {
    expect(translate('CioAgent.skeleton.thinking', undefined)).toBe(
      'Finding products for you'
    );
  });

  it('prefers custom translation over default', () => {
    const translations = {
      'CioAgent.skeleton.thinking': 'Loading',
    } as const;

    expect(translate('CioAgent.skeleton.thinking', translations)).toBe(
      'Loading'
    );
  });
});
