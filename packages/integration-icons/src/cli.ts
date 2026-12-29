import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { buildContactSheetHtml } from './contact-sheet.js';
import {
  applyMonoColor,
  categories,
  getIcon,
  listIcons,
  readIconSvg,
} from './index.js';
import type { IconVariant } from './types.js';

type VariantChoice = IconVariant | 'both';

type ExportOptions = {
  out: string;
  slugs: string[];
  category?: string;
  variant: VariantChoice;
  monoColor?: string;
  contactSheet: boolean;
  htmlOnly: boolean;
};

function printHelp(): void {
  console.log(`Usage: integration-icons <command> [options]

Commands:
  export     Write SVG icons (and optional HTML contact sheet) to a folder
  list       Print icon slugs (optionally filtered)
  categories Print category names

export options:
  --out <dir>              Target directory (required)
  --slug <slug>            Filter by slug (repeatable or comma-separated)
  --category <name>        Filter by exact category name
  --variant <color|mono|both>  Which variants to write (default: both)
  --mono-color <css>       Replace currentColor in mono SVGs (e.g. #111827)
  --contact-sheet          Also write contact-sheet.html
  --html-only              Only write the contact sheet (implies --contact-sheet)

Examples:
  integration-icons export --out ./icons-dump --contact-sheet
  integration-icons export --out ./mail --slug mailgun,twilio --variant color
  integration-icons export --out ./mono --variant mono --mono-color '#0f172a'
  integration-icons list --category 'Email & communications'
`);
}

function parseArgs(argv: string[]): { command: string; options: ExportOptions } {
  const [command = 'help', ...rest] = argv;
  const options: ExportOptions = {
    out: '',
    slugs: [],
    variant: 'both',
    contactSheet: false,
    htmlOnly: false,
  };

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    const next = rest[i + 1];
    switch (arg) {
      case '--out':
        if (!next) throw new Error('--out requires a directory');
        options.out = next;
        i += 1;
        break;
      case '--slug':
        if (!next) throw new Error('--slug requires a value');
        options.slugs.push(...next.split(',').map((s) => s.trim()).filter(Boolean));
        i += 1;
        break;
      case '--category':
        if (!next) throw new Error('--category requires a value');
        options.category = next;
        i += 1;
        break;
      case '--variant':
        if (!next || !['color', 'mono', 'both'].includes(next)) {
          throw new Error('--variant must be color, mono, or both');
        }
        options.variant = next as VariantChoice;
        i += 1;
        break;
      case '--mono-color':
        if (!next) throw new Error('--mono-color requires a CSS color');
        options.monoColor = next;
        i += 1;
        break;
      case '--contact-sheet':
        options.contactSheet = true;
        break;
      case '--html-only':
        options.htmlOnly = true;
        options.contactSheet = true;
        break;
      case '--help':
      case '-h':
        return { command: 'help', options };
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { command, options };
}

function variantsFor(choice: VariantChoice): IconVariant[] {
  if (choice === 'both') return ['color', 'mono'];
  return [choice];
}

async function runExport(options: ExportOptions): Promise<void> {
  if (!options.out) {
    throw new Error('export requires --out <dir>');
  }

  const selected = listIcons({
    category: options.category,
    slug: options.slugs.length > 0 ? options.slugs : undefined,
    variant: options.variant,
  });

  if (options.slugs.length > 0) {
    const missing = options.slugs.filter((slug) => !getIcon(slug));
    if (missing.length > 0) {
      throw new Error(`Unknown slug(s): ${missing.join(', ')}`);
    }
  }

  const outDir = path.resolve(options.out);
  await mkdir(outDir, { recursive: true });

  const variantsToWrite = new Set<IconVariant>(
    options.htmlOnly ? ['color', 'mono'] : variantsFor(options.variant),
  );
  // The contact sheet always shows color + mono side by side, so ensure both exist.
  if (options.contactSheet) {
    variantsToWrite.add('color');
    variantsToWrite.add('mono');
  }

  // Contact-sheet mono tiles sit on a dark field; default currentColor→black would vanish in <img>.
  const monoColorForWrite =
    options.monoColor ?? (options.contactSheet ? '#f5f5f4' : undefined);

  let written = 0;
  for (const variant of variantsToWrite) {
    const variantDir = path.join(outDir, variant);
    await mkdir(variantDir, { recursive: true });
    for (const icon of selected) {
      let svg = readIconSvg(icon.slug, variant);
      if (variant === 'mono' && monoColorForWrite) {
        svg = applyMonoColor(svg, monoColorForWrite);
      }
      await writeFile(path.join(variantDir, `${icon.slug}.svg`), svg, 'utf8');
      written += 1;
    }
  }

  if (options.contactSheet) {
    const sheetIcons = selected.map((icon) => ({
      ...icon,
      colorHref: `color/${icon.slug}.svg`,
      monoHref: `mono/${icon.slug}.svg`,
    }));

    const htmlPath = path.join(outDir, 'contact-sheet.html');
    await writeFile(htmlPath, buildContactSheetHtml(sheetIcons), 'utf8');
    console.log(`Wrote contact sheet ${htmlPath}`);
  }

  console.log(`Exported ${selected.length} icon(s), ${written} SVG file(s) → ${outDir}`);
}

async function main(): Promise<void> {
  const { command, options } = parseArgs(process.argv.slice(2));

  switch (command) {
    case 'help':
    case '--help':
    case '-h':
      printHelp();
      return;
    case 'categories':
      for (const category of categories()) {
        console.log(category);
      }
      return;
    case 'list': {
      const selected = listIcons({
        category: options.category,
        slug: options.slugs.length > 0 ? options.slugs : undefined,
      });
      for (const icon of selected) {
        console.log(`${icon.slug}\t${icon.name}\t${icon.category}`);
      }
      return;
    }
    case 'export':
    case 'dump':
      await runExport(options);
      return;
    default:
      throw new Error(`Unknown command: ${command}`);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
