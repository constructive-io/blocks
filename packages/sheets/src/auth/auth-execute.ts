import type { SheetsConfig } from '../context/sheets-context';
import type { SheetsAuthClient } from './auth-types';

export async function getSheetsAuthClient(config: SheetsConfig): Promise<SheetsAuthClient> {
	if (!config.authClient) throw new Error('Standalone Sheets auth requires an explicit SheetsConfig.authClient.');
	return config.authClient;
}
