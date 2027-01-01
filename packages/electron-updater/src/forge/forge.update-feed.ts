import fs from 'node:fs';
import path from 'node:path';

// The update feed a release build ships. No domain is in source, so the release
// supplies the address of the feed file in this variable. The build packs it
// into the app's resources, where the updater reads it at startup.
export const UPDATE_FEED_ENV_VAR = 'CONSTRUCTIVE_RELEASE_UPDATE_FEED_URL';

export type ShippedUpdateFeed = {
  /** The file to pack, as packagerConfig.extraResource takes it. */
  path: string;
  /** Writes the file before packaging (synchronous, no network). */
  write(): void;
};

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function shippedUpdateFeed(
  rootDir: string,
  env: NodeJS.ProcessEnv,
): ShippedUpdateFeed | null {
  const url = env[UPDATE_FEED_ENV_VAR]?.trim();
  if (!url) return null;
  if (!isHttpsUrl(url)) {
    throw new Error(
      `The build could not pack the update feed because ${UPDATE_FEED_ENV_VAR} is not an https URL. ` +
        'Set it to the https address of the RELEASES.json file.',
    );
  }

  const filePath = path.join(rootDir, 'out', 'release-config', 'update-feed.json');
  return {
    path: filePath,
    write: () => {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, `${JSON.stringify({ url }, null, 2)}\n`);
    },
  };
}
