import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { categories, getIcon, icons, listIcons, readIconSvg } from './index.js';
import {
  getCachedIconDataUri,
  getCachedIconSvg,
  loadIconDataUri,
  loadIconSvg,
} from './browser.js';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsRoot = path.join(packageRoot, 'icons');
const manifestPath = path.join(iconsRoot, 'manifest.json');

type ManifestEntry = {
  slug: string;
  displayName: string;
  category: string;
  color: string;
  mono: string;
  envVar?: string;
};

function listSvgNames(variant: 'color' | 'mono'): string[] {
  return readdirSync(path.join(iconsRoot, variant))
    .filter((name) => name.endsWith('.svg'))
    .map((name) => name.replace(/\.svg$/, ''))
    .sort();
}

describe('integration icon catalog', () => {
  it('keeps the generated module in sync with every color and mono SVG on disk', () => {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestEntry[];
    const manifestSlugs = new Set(manifest.map((entry) => entry.slug));
    const moduleSlugs = new Set(icons.map((icon) => icon.slug));
    const colorSlugs = new Set(listSvgNames('color'));
    const monoSlugs = new Set(listSvgNames('mono'));

    expect(moduleSlugs.size).toBe(manifestSlugs.size);
    expect(colorSlugs).toEqual(manifestSlugs);
    expect(monoSlugs).toEqual(manifestSlugs);
    expect(moduleSlugs).toEqual(manifestSlugs);

    for (const entry of manifest) {
      const icon = getIcon(entry.slug);
      expect(icon, `missing generated entry for ${entry.slug}`).toBeTruthy();
      expect(existsSync(path.join(iconsRoot, entry.color))).toBe(true);
      expect(existsSync(path.join(iconsRoot, entry.mono))).toBe(true);
      expect(icon?.name).toBe(entry.displayName);
      expect(icon?.category).toBe(entry.category);
      expect(icon?.envVar).toBe(entry.envVar);
    }
  });

  it('rejects orphan SVG files that are not listed in the manifest', () => {
    const manifestSlugs = new Set(
      (JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestEntry[]).map((entry) => entry.slug),
    );

    for (const variant of ['color', 'mono'] as const) {
      for (const slug of listSvgNames(variant)) {
        expect(manifestSlugs.has(slug), `orphan ${variant}/${slug}.svg`).toBe(true);
      }
    }
  });

  it('requires every packaged SVG to declare a viewBox', () => {
    for (const icon of icons) {
      for (const variant of ['color', 'mono'] as const) {
        const svg = readIconSvg(icon.slug, variant);
        expect(svg, `${icon.slug} ${variant}`).toMatch(/viewBox\s*=\s*["'][^"']+["']/i);
      }
    }
  });

  it('exposes category and slug filters through the public helpers', () => {
    const allCategories = categories();
    expect(allCategories.length).toBeGreaterThan(10);
    expect(new Set(allCategories).size).toBe(allCategories.length);

    const sampleCategory = allCategories[0]!;
    const filtered = listIcons({ category: sampleCategory });
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((icon) => icon.category === sampleCategory)).toBe(true);

    const first = filtered[0]!;
    expect(listIcons({ slug: first.slug })).toEqual([getIcon(first.slug)]);
  });

  it('lazily loads color and mono SVGs and data URIs through the browser entry point', async () => {
    const github = getIcon('github');
    const stripe = getIcon('stripe');
    expect(github?.darkMono).toBe(true);
    expect(stripe?.darkMono).toBeUndefined();

    const colorSvg = await loadIconSvg('github', 'color');
    expect(colorSvg).toContain('<svg');
    expect(getCachedIconSvg('github', 'color')).toBe(colorSvg);

    const darkMonoUri = await loadIconDataUri('github', { variant: 'mono', monoColor: '#ffffff' });
    expect(darkMonoUri?.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(darkMonoUri!)).toContain('#ffffff');
    expect(getCachedIconDataUri('github', { variant: 'mono', monoColor: '#ffffff' })).toBe(darkMonoUri);

    expect(await loadIconSvg('does-not-exist', 'color')).toBeUndefined();
  });
});
