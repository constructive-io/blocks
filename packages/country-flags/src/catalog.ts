import { countries as generatedCountries } from './countries.generated.js';
import type { CountryDefinition, ListCountriesOptions } from './types.js';

export type { CountryDefinition, ListCountriesOptions } from './types.js';
export type { GeneratedCountryCode as CountryCode } from './countries.generated.js';

export const countries: readonly CountryDefinition[] = generatedCountries;

const allCountries: readonly CountryDefinition[] = countries;

const byCode = new Map<string, CountryDefinition>(
  allCountries.map((country) => [country.code, country]),
);

/** Normalize an ISO 3166-1 alpha-2 country code to uppercase. */
export function normalizeCountryCode(code: string): string {
  return code.trim().toUpperCase();
}

/** Look up country metadata by ISO 3166-1 alpha-2 code (case-insensitive). */
export function getCountry(code: string): CountryDefinition | undefined {
  return byCode.get(normalizeCountryCode(code));
}

/** Return countries sharing an E.164 dial code (e.g. `+1` or `1` -> US, CA, ...). */
export function getCountriesByDialCode(dialCode: string): CountryDefinition[] {
  const normalized = dialCode.trim().startsWith('+') ? dialCode.trim() : `+${dialCode.trim()}`;
  return allCountries.filter((country) => country.dialCode === normalized);
}

/** Filter and search countries by code, dial code presence, or free-text query. */
export function listCountries(options: ListCountriesOptions = {}): CountryDefinition[] {
  const codeFilter = options.code
    ? new Set(
        (typeof options.code === 'string' ? [options.code] : options.code).map(normalizeCountryCode),
      )
    : null;
  const query = options.query?.trim().toLowerCase() ?? '';
  const queryDigits = query.replace(/^\+/, '');

  return allCountries.filter((country) => {
    if (codeFilter && !codeFilter.has(country.code)) return false;
    if (options.withDialCode && !country.dialCode) return false;
    if (query) {
      const nameMatch = country.name.toLowerCase().includes(query);
      const codeMatch = country.code.toLowerCase().includes(query);
      const dialMatch = country.dialCode
        ? country.dialCode.toLowerCase().includes(query) ||
          (queryDigits.length > 0 && country.dialCode.slice(1).startsWith(queryDigits))
        : false;
      if (!nameMatch && !codeMatch && !dialMatch) return false;
    }
    return true;
  });
}

/** Search countries by name, ISO alpha-2 code, or E.164 dial code. */
export function searchCountries(query: string, options: Omit<ListCountriesOptions, 'query'> = {}): CountryDefinition[] {
  return listCountries({ ...options, query });
}
