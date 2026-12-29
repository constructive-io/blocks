import type { SheetsBackendAdapter } from './sheets-adapter';
import { useSheetsContext } from '../context/sheets-context';

export function useSheetsAdapter(): SheetsBackendAdapter {
	const { config } = useSheetsContext();
	if (!config.adapter) throw new Error('Sheets requires an explicit SheetsConfig.adapter.');
	return config.adapter;
}
