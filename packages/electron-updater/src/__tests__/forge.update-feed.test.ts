import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { shippedUpdateFeed, UPDATE_FEED_ENV_VAR } from '../forge/forge.update-feed';

const FEED_URL = 'https://updates.example/desktop/latest/RELEASES.json';

describe('shippedUpdateFeed', () => {
  it('ships none when CONSTRUCTIVE_RELEASE_UPDATE_FEED_URL is missing or blank', () => {
    expect(shippedUpdateFeed('/build', {})).toBeNull();
    expect(shippedUpdateFeed('/build', { [UPDATE_FEED_ENV_VAR]: '  ' })).toBeNull();
  });

  it('packs update-feed.json when given an https URL', () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-update-feed-'));
    try {
      const shipped = shippedUpdateFeed(rootDir, { [UPDATE_FEED_ENV_VAR]: FEED_URL });
      expect(shipped).not.toBeNull();
      shipped!.write();
      expect(JSON.parse(fs.readFileSync(shipped!.path, 'utf8'))).toEqual({ url: FEED_URL });
    } finally {
      fs.rmSync(rootDir, { recursive: true, force: true });
    }
  });

  it('throws when the feed URL is not https', () => {
    expect(() =>
      shippedUpdateFeed('/build', { [UPDATE_FEED_ENV_VAR]: 'http://updates.example/RELEASES.json' }),
    ).toThrow(/not an https URL/);
    expect(() =>
      shippedUpdateFeed('/build', { [UPDATE_FEED_ENV_VAR]: 'not a url' }),
    ).toThrow(/not an https URL/);
  });
});
