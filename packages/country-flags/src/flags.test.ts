import { describe, expect, it } from 'vitest';

import {
  getCachedFlagDataUri,
  getCachedFlagSvg,
  loadFlagDataUri,
  loadFlagSvg,
  preloadFlags,
  svgToDataUri,
} from './browser.js';
import { countries, getCountriesByDialCode, getCountry, listCountries, searchCountries } from './catalog.js';
import { readFlagSvg, resolveFlagPath } from './index.js';

describe('@constructive-forms/country-flags', () => {
  it('provides complete ISO 3166-1 alpha-2 catalog with E.164 dial codes', () => {
    expect(countries.length).toBeGreaterThanOrEqual(245);

    expect(getCountry('US')).toMatchObject({ code: 'US', name: 'United States', dialCode: '+1' });
    expect(getCountry('gb')).toMatchObject({ code: 'GB', name: 'United Kingdom', dialCode: '+44' });
    expect(getCountry('JP')).toMatchObject({ code: 'JP', name: 'Japan', dialCode: '+81' });
    expect(getCountry('DE')).toMatchObject({ code: 'DE', name: 'Germany', dialCode: '+49' });
    expect(getCountry('ZZ')).toBeUndefined();
  });

  it('filters and searches countries by name, ISO code, and dial code', () => {
    const plusOne = getCountriesByDialCode('+1');
    expect(plusOne.some((c) => c.code === 'US')).toBe(true);
    expect(plusOne.some((c) => c.code === 'CA')).toBe(true);

    const byDial = searchCountries('+44', { withDialCode: true });
    expect(byDial.some((c) => c.code === 'GB')).toBe(true);

    const byName = searchCountries('japan');
    expect(byName.map((c) => c.code)).toContain('JP');

    const subset = listCountries({ code: ['us', 'fr'] });
    expect(subset.map((c) => c.code).sort()).toEqual(['FR', 'US']);
  });

  it('reads packaged 3:2 SVG flags on disk', () => {
    const usPath = resolveFlagPath('US');
    expect(usPath.endsWith('/3x2/US.svg')).toBe(true);

    const svg = readFlagSvg('US');
    expect(svg.trimStart().startsWith('<svg')).toBe(true);
    expect(() => resolveFlagPath('INVALID')).toThrow(/Unknown ISO 3166-1 alpha-2/);
  });

  it('lazily loads flag SVGs and caches data URIs in the browser entrypoint', async () => {
    const svg = await loadFlagSvg('us');
    expect(svg).toBeDefined();
    expect(svg?.startsWith('<svg')).toBe(true);
    expect(getCachedFlagSvg('US')).toBe(svg);

    const uri = await loadFlagDataUri('US');
    expect(uri).toBe(svgToDataUri(svg!));
    expect(getCachedFlagDataUri('us')).toBe(uri);

    await preloadFlags(['GB', 'JP']);
    expect(getCachedFlagSvg('GB')).toBeDefined();
    expect(getCachedFlagSvg('JP')).toBeDefined();

    expect(await loadFlagSvg('ZZ')).toBeUndefined();
    expect(await loadFlagDataUri('ZZ')).toBeUndefined();
  });
});
