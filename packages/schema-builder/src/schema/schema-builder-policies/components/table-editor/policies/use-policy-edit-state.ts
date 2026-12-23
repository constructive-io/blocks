'use client';

import { useCallback, useMemo, useState } from 'react';

import type { DatabasePolicy } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/policies/use-database-policies';

export interface PolicyEditState {
	roleName: string;
	isPermissive: boolean;
	isEnabled: boolean;
	policyData: Record<string, unknown>;
}

interface UsePolicyEditStateReturn {
	state: PolicyEditState;
	updateState: (updates: Partial<PolicyEditState>) => void;
	updatePolicyData: (updates: Record<string, unknown>) => void;
	hasChanges: boolean;
	reset: () => void;
}

type PolicyDataReader = (data: Record<string, unknown>) => Record<string, unknown>;

function getInitialState(policy: DatabasePolicy, readData?: PolicyDataReader): PolicyEditState {
	const data = (policy.data as Record<string, unknown>) ?? {};
	return {
		roleName: policy.granteeName ?? 'authenticated',
		isPermissive: policy.permissive ?? true,
		isEnabled: !(policy.disabled ?? false),
		policyData: readData ? readData(data) : data,
	};
}

/**
 * Hook for managing policy edit form state and change detection
 */
export function usePolicyEditState(policy: DatabasePolicy, readData?: PolicyDataReader): UsePolicyEditStateReturn {
	const [state, setState] = useState<PolicyEditState>(() => getInitialState(policy, readData));

	const updateState = useCallback((updates: Partial<PolicyEditState>) => {
		setState((prev) => ({ ...prev, ...updates }));
	}, []);

	const updatePolicyData = useCallback((updates: Record<string, unknown>) => {
		setState((prev) => ({
			...prev,
			policyData: { ...prev.policyData, ...updates },
		}));
	}, []);

	const reset = useCallback(() => {
		setState(getInitialState(policy, readData));
	}, [policy, readData]);

	const hasChanges = useMemo(() => {
		const original = getInitialState(policy, readData);
		return (
			state.roleName !== original.roleName ||
			state.isPermissive !== original.isPermissive ||
			state.isEnabled !== original.isEnabled ||
			JSON.stringify(state.policyData) !== JSON.stringify(original.policyData)
		);
	}, [policy, readData, state]);

	return {
		state,
		updateState,
		updatePolicyData,
		hasChanges,
		reset,
	};
}
