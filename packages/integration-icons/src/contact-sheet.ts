import type { IconDefinition } from './types.js';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export type ContactSheetIcon = IconDefinition & {
  colorHref: string;
  monoHref: string;
};

export function buildContactSheetHtml(icons: readonly ContactSheetIcon[], title = 'Integration icons'): string {
  const byCategory = new Map<string, ContactSheetIcon[]>();
  for (const icon of icons) {
    const list = byCategory.get(icon.category) ?? [];
    list.push(icon);
    byCategory.set(icon.category, list);
  }

  const sections = [...byCategory.entries()]
    .map(([category, items]) => {
      const cards = items
        .map(
          (icon) => `
      <article class="card" id="${escapeHtml(icon.slug)}">
        <header>
          <strong>${escapeHtml(icon.name)}</strong>
          <code>${escapeHtml(icon.slug)}</code>
        </header>
        <div class="pair">
          <figure>
            <img src="${escapeHtml(icon.colorHref)}" alt="${escapeHtml(icon.name)} color" width="56" height="56" loading="lazy" />
            <figcaption>color</figcaption>
          </figure>
          <figure class="mono">
            <img src="${escapeHtml(icon.monoHref)}" alt="${escapeHtml(icon.name)} mono" width="56" height="56" loading="lazy" />
            <figcaption>mono</figcaption>
          </figure>
        </div>
        ${icon.envVar ? `<p class="env"><code>${escapeHtml(icon.envVar)}</code></p>` : ''}
      </article>`,
        )
        .join('\n');

      return `
  <section>
    <h2>${escapeHtml(category)} <span class="count">${items.length}</span></h2>
    <div class="grid">${cards}
    </div>
  </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f6f4ef;
      --ink: #1c1917;
      --muted: #78716c;
      --panel: #fffdf8;
      --line: #e7e0d5;
      --mono-bg: #1c1917;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font: 14px/1.45 "IBM Plex Sans", "Segoe UI", sans-serif;
      color: var(--ink);
      background:
        radial-gradient(circle at 12% -10%, #fff 0%, transparent 42%),
        linear-gradient(180deg, #faf7f1 0%, var(--bg) 40%, #efe8dc 100%);
      min-height: 100vh;
    }
    header.page {
      padding: 2.5rem 1.5rem 1rem;
      max-width: 1200px;
      margin: 0 auto;
    }
    header.page h1 {
      margin: 0 0 0.35rem;
      font-size: clamp(1.75rem, 3vw, 2.4rem);
      letter-spacing: -0.03em;
    }
    header.page p { margin: 0; color: var(--muted); max-width: 52rem; }
    main { max-width: 1200px; margin: 0 auto; padding: 0 1.5rem 3rem; }
    section { margin-top: 2rem; }
    section h2 {
      display: flex;
      align-items: baseline;
      gap: 0.6rem;
      margin: 0 0 0.85rem;
      font-size: 1.05rem;
      letter-spacing: -0.01em;
      border-bottom: 1px solid var(--line);
      padding-bottom: 0.45rem;
    }
    .count {
      color: var(--muted);
      font-weight: 500;
      font-size: 0.85rem;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 0.85rem;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 0.85rem;
    }
    .card header {
      display: grid;
      gap: 0.15rem;
      margin-bottom: 0.7rem;
    }
    .card strong { font-size: 0.92rem; }
    .card code, .env code {
      font: 11px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
      color: var(--muted);
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
    }
    figure {
      margin: 0;
      display: grid;
      justify-items: center;
      gap: 0.35rem;
      padding: 0.65rem 0.4rem;
      border-radius: 8px;
      background: #fff;
      border: 1px solid var(--line);
    }
    figure.mono { background: var(--mono-bg); border-color: #292524; }
    figure.mono figcaption { color: #d6d3d1; }
    figcaption {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--muted);
    }
    img { display: block; object-fit: contain; }
    .env { margin: 0.55rem 0 0; }
  </style>
</head>
<body>
  <header class="page">
    <h1>${escapeHtml(title)}</h1>
    <p>${icons.length} icons across ${byCategory.size} categories. Color and mono variants are shown side by side for visual review.</p>
  </header>
  <main>
${sections}
  </main>
</body>
</html>
`;
}
