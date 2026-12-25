import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useSheetsContext } from '../../context/sheets-context';
import { getSheetsAuthClient } from '../auth-execute';
import type { ResetPasswordInput } from '../auth-types';

export function useSheetsResetPassword() {
	const queryClient = useQueryClient();
	const { config } = useSheetsContext();

	return useMutation({
		mutationKey: ['sheets', 'auth', 'resetPassword'],
		mutationFn: async (input: ResetPasswordInput) => {
			const client = await getSheetsAuthClient(config);
			const result = await client.resetPassword({
				newPassword: input.newPassword,
				resetToken: input.resetToken,
				roleId: input.roleId,
			});

			if (!result) {
				throw new Error('Failed to reset password. The link may have expired.');
			}

			return { success: true };
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['sheets'] });
		},
	});
}
