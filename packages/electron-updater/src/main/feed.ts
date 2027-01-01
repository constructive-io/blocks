import fs from 'node:fs';
import path from 'node:path';

export const UPDATE_FEED_FILE = 'update-feed.json';

function httpsUrl(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).protocol === 'https:' ? trimmed : null;
  } catch {
    return null;
  }
}

function feedFromFile(filePath: string): string | null {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    console.warn(`[updater] could not read ${filePath}:`, err);
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as { url?: unknown };
    const url = httpsUrl(typeof parsed.url === 'string' ? parsed.url : undefined);
    if (!url) console.warn(`[updater] ${filePath} has no https url; ignoring it`);
    return url;
  } catch (err) {
    console.warn(`[updater] ${filePath} is not valid JSON; ignoring it`, err);
    return null;
  }
}

/**
 * Resolves the update feed address from update-feed.json packed into the app's
 * resources by the build (forge.update-feed.ts), else none.
 */
export function resolveUpdateFeed(opts: { resourcesDir: string }): string | null {
  return feedFromFile(path.join(opts.resourcesDir, UPDATE_FEED_FILE));
}
