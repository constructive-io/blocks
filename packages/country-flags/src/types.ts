export interface CountryDefinition {
  /** ISO 3166-1 alpha-2 uppercase country code (e.g. `US`, `GB`, `JP`). */
  code: string;
  /** English display name (e.g. `United States`). */
  name: string;
  /** E.164 international dialing code (e.g. `+1`, `+44`, `+81`), when assigned. */
  dialCode?: string;
  /** Relative path to the 3:2 SVG file inside `flags/`. */
  svg: string;
}

export interface ListCountriesOptions {
  /** Filter to one or more ISO alpha-2 codes (case-insensitive). */
  code?: string | readonly string[];
  /** When true, only return countries with an E.164 dial code. */
  withDialCode?: boolean;
  /** Free-text search across country name, ISO code, and dial code. */
  query?: string;
}
