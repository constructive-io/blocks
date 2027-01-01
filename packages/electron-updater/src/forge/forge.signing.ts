export type MacSigningFileOptions = {
  hardenedRuntime: boolean;
  entitlements?: string;
  entitlementsInherit?: string;
};

export type MacReleaseSigningConfig = {
  osxSign: {
    identity: string;
    keychain: string;
    continueOnError: false;
    optionsForFile: (filePath?: string, ...args: unknown[]) => MacSigningFileOptions;
  };
  osxNotarize: {
    appleApiKey: string;
    appleApiKeyId: string;
    appleApiIssuer: string;
  };
};

export type MacReleaseSigningOptions = {
  /** Absolute path to the macOS entitlements plist file. */
  entitlementsPath?: string;
  /** Optional override for `@electron/osx-sign`'s `optionsForFile` callback. */
  optionsForFile?: (filePath?: string, ...args: unknown[]) => MacSigningFileOptions;
};

export function macReleaseSigning(
  env: NodeJS.ProcessEnv,
  options?: MacReleaseSigningOptions,
): MacReleaseSigningConfig | null {
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_REF_TYPE !== 'tag') return null;

  const required = (name: string) => {
    const value = env[name];
    if (!value) throw new Error(`Missing ${name} for tagged macOS release signing`);
    return value;
  };

  const entitlementsPath = options?.entitlementsPath;
  const defaultOptionsForFile = (): MacSigningFileOptions => ({
    hardenedRuntime: true,
    ...(entitlementsPath
      ? {
          entitlements: entitlementsPath,
          entitlementsInherit: entitlementsPath,
        }
      : {}),
  });

  return {
    osxSign: {
      identity: required('MACOS_SIGNING_IDENTITY'),
      keychain: required('MACOS_SIGNING_KEYCHAIN'),
      continueOnError: false,
      optionsForFile: options?.optionsForFile ?? defaultOptionsForFile,
    },
    osxNotarize: {
      appleApiKey: required('APPLE_API_KEY_PATH'),
      appleApiKeyId: required('APPLE_API_KEY_ID'),
      appleApiIssuer: required('APPLE_API_ISSUER_ID'),
    },
  };
}
