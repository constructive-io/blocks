import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { RegisterFormData } from '../utils/schemas';
import { useSheetsContext } from '../../context/sheets-context';
import { useSheetsStoreApi } from '../../store/sheets-store';
import { getSheetsAuthClient } from '../auth-execute';

export function useSheetsRegister() {
	const queryClient = useQueryClient();
	const { config } = useSheetsContext();
	const storeApi = useSheetsStoreApi();

	return useMutation({
		mutationKey: ['sheets', 'auth', 'signUp'],
		mutationFn: async (formData: RegisterFormData) => {
			// sign_up never signs anyone in: the address is mailed a link that does
			const client = await getSheetsAuthClient(config);
			await client.signUp({ email: formData.email, password: formData.password });

			return { email: formData.email };
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['sheets'] });
		},
		onError: () => {
			storeApi.getState().setUnauthenticated();
		},
	});
}
