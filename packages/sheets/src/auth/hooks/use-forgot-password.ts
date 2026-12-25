import { useMutation } from '@tanstack/react-query';

import { useSheetsContext } from '../../context/sheets-context';
import { getSheetsAuthClient } from '../auth-execute';

export function useSheetsForgotPassword() {
	const { config } = useSheetsContext();

	return useMutation({
		mutationKey: ['sheets', 'auth', 'forgotPassword'],
		mutationFn: async ({ email }: { email: string }) => {
			const client = await getSheetsAuthClient(config);
			await client.forgotPassword({ email });
			return { email };
		},
	});
}
