import buildThemeStyles from '@src/utils/theme';

describe('buildThemeStyles', () => {
  it('should map theme keys to CSS variables', () => {
    expect(
      buildThemeStyles({ primaryColor: '#111', spacingMd: '12px' })
    ).toEqual({ '--cio-color-primary': '#111', '--cio-spacing-md': '12px' });
  });

  it('should map the radius and accent keys', () => {
    expect(
      buildThemeStyles({
        radiusSm: '0',
        radiusMd: '2px',
        radiusLg: '16px',
        chipRadius: '0',
        accentColor: '#c00',
        imageBackground: '#ecebe8',
      })
    ).toEqual({
      '--cio-radius-sm': '0',
      '--cio-radius-md': '2px',
      '--cio-radius-lg': '16px',
      '--cio-radius-chip': '0',
      '--cio-color-accent': '#c00',
      '--cio-color-image-background': '#ecebe8',
    });
  });

  it('should return no styles without a theme', () => {
    expect(buildThemeStyles(undefined)).toEqual({});
  });

  it('should block script and data URLs and strip angle brackets', () => {
    expect(
      buildThemeStyles({
        background: 'url(javascript:alert(1))',
        fontFamily: '<i> data:x</i>',
      })
    ).toEqual({
      '--cio-color-background': 'url(blocked:alert(1))',
      '--cio-font-family': 'i blocked:x/i',
    });
  });

  it.each(['data:text/html,x', 'vbscript:alert(1)', 'DATA:image/svg+xml,x'])(
    'should block the %s protocol',
    (background) => {
      const styles = buildThemeStyles({ background }) as Record<string, string>;
      expect(styles['--cio-color-background']).toMatch(/^blocked:/);
    }
  );
});
