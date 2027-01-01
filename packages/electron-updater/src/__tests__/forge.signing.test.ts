import { describe, expect, it } from 'vitest';

import { macReleaseSigning } from '../forge/forge.signing';

const tag = { GITHUB_ACTIONS: 'true', GITHUB_REF_TYPE: 'tag' };
const credentials = {
  MACOS_SIGNING_IDENTITY: 'developer-id',
  MACOS_SIGNING_KEYCHAIN: '/runner/signing.keychain-db',
  APPLE_API_KEY_PATH: '/runner/AuthKey_Test.p8',
  APPLE_API_KEY_ID: 'key-id',
  APPLE_API_ISSUER_ID: 'issuer-id',
};

describe('macReleaseSigning', () => {
  it('only tagged GitHub Actions runs switch away from ad-hoc signing', () => {
    expect(macReleaseSigning({ ...credentials })).toBeNull();
    expect(macReleaseSigning({ ...tag, ...credentials, GITHUB_REF_TYPE: 'branch' })).toBeNull();
  });

  it('tagged releases fail closed if any signing or notarization input is absent', () => {
    for (const name of Object.keys(credentials)) {
      expect(() => macReleaseSigning({ ...tag, ...credentials, [name]: '' })).toThrow(
        `Missing ${name} for tagged macOS release signing`,
      );
    }
  });

  it('tagged releases use the selected keychain, hardened runtime, optional entitlements, and notarization', () => {
    const entitlementsPath = '/app/build/entitlements.mac.plist';
    const signing = macReleaseSigning({ ...tag, ...credentials }, { entitlementsPath });
    expect(signing).not.toBeNull();
    expect(signing?.osxSign.identity).toBe(credentials.MACOS_SIGNING_IDENTITY);
    expect(signing?.osxSign.keychain).toBe(credentials.MACOS_SIGNING_KEYCHAIN);
    expect(signing?.osxSign.continueOnError).toBe(false);
    expect(signing?.osxSign.optionsForFile('Example.app', { platform: 'darwin' })).toEqual({
      hardenedRuntime: true,
      entitlements: entitlementsPath,
      entitlementsInherit: entitlementsPath,
    });
    expect(signing?.osxNotarize).toEqual({
      appleApiKey: credentials.APPLE_API_KEY_PATH,
      appleApiKeyId: credentials.APPLE_API_KEY_ID,
      appleApiIssuer: credentials.APPLE_API_ISSUER_ID,
    });
  });

  it('omits entitlements when entitlementsPath is not supplied', () => {
    const signing = macReleaseSigning({ ...tag, ...credentials });
    expect(signing?.osxSign.optionsForFile('Example.app')).toEqual({
      hardenedRuntime: true,
    });
  });
});
