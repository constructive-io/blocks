import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { resolveUpdateFeed, UPDATE_FEED_FILE } from '../main/feed';

const FILE_FEED = 'https://file.example/desktop/latest/RELEASES.json';

function resourcesWith(contents: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'update-feed-'));
  fs.writeFileSync(path.join(dir, UPDATE_FEED_FILE), contents);
  return dir;
}

describe('resolveUpdateFeed', () => {
  it('reads the https url from update-feed.json', () => {
    const resourcesDir = resourcesWith(JSON.stringify({ url: FILE_FEED }));
    try {
      expect(resolveUpdateFeed({ resourcesDir })).toBe(FILE_FEED);
    } finally {
      fs.rmSync(resourcesDir, { recursive: true, force: true });
    }
  });

  it('resolves to null when update-feed.json does not exist', () => {
    const resourcesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'update-feed-empty-'));
    try {
      expect(resolveUpdateFeed({ resourcesDir })).toBeNull();
    } finally {
      fs.rmSync(resourcesDir, { recursive: true, force: true });
    }
  });

  it('ignores non-https feed addresses', () => {
    const resourcesDir = resourcesWith(
      JSON.stringify({ url: 'http://file.example/desktop/latest/RELEASES.json' }),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      expect(resolveUpdateFeed({ resourcesDir })).toBeNull();
    } finally {
      warn.mockRestore();
      fs.rmSync(resourcesDir, { recursive: true, force: true });
    }
  });

  it('ignores invalid JSON', () => {
    const resourcesDir = resourcesWith('not json');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      expect(resolveUpdateFeed({ resourcesDir })).toBeNull();
    } finally {
      warn.mockRestore();
      fs.rmSync(resourcesDir, { recursive: true, force: true });
    }
  });
});
