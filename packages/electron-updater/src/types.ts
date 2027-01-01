export type UpdateState =
  | { status: 'idle' }
  | { status: 'up-to-date' }
  | { status: 'checking' }
  | { status: 'downloading'; quiet?: true }
  | { status: 'ready'; version?: string; quiet?: true }
  | { status: 'error'; message: string }
  | { status: 'unsupported'; reason: string };

export type UpdateCheckResult =
  | { status: 'up-to-date' }
  | { status: 'downloading'; quiet?: true }
  | { status: 'ready'; version?: string }
  | { status: 'error'; message: string }
  | { status: 'unsupported'; reason: string };

export type UpdatesBridge = {
  getState: () => Promise<UpdateState>;
  check: () => Promise<UpdateCheckResult>;
  getVersion: () => Promise<string>;
  install: () => Promise<void>;
  onState: (handler: (state: UpdateState) => void) => () => void;
};

export const UPDATES_IPC_CHANNELS = {
  getState: 'updates:getState',
  install: 'updates:install',
  check: 'updates:check',
  getVersion: 'updates:getVersion',
  state: 'updates:state',
} as const;
