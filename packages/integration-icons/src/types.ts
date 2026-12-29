export type IconVariant = 'color' | 'mono';

export type IconDefinition = {
  slug: string;
  name: string;
  category: string;
  group: string;
  /** Path relative to the package `icons/` directory, e.g. `color/mailgun.svg`. */
  color: string;
  /** Path relative to the package `icons/` directory, e.g. `mono/mailgun.svg`. */
  mono: string;
  /** Suggested credential or product environment variable, when known. */
  envVar?: string;
  /** True when the color SVG is dark monochrome/B&W and should switch to mono in dark mode. */
  darkMono?: boolean;
};

export type ListIconsOptions = {
  category?: string;
  /** When set, only icons that have that variant path are returned (all icons have both). */
  variant?: IconVariant | 'both';
  slug?: string | readonly string[];
};
