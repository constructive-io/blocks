'use client';

import { usage as usageSdk } from '@constructive-io/react';
import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { BillingConsole } from '../components/billing-console/billing-console';
import type {
	BillingConsoleAction,
	BillingConsoleData,
	BillingConsoleSettings,
	BillingConsoleTheme,
	BillingConsoleView,
	EntitlementChange,
} from '../components/billing-console/types';
import type { EntitlementGroup } from '../components/billing-kit/catalog';
import type { GrantCreditsRequest } from '../components/billing-kit/customers';
import type { BillingProviderDescriptor } from '../components/billing-kit/providers';
import type {
	Balance,
	BillingHealth,
	BillingInterval,
	BillingLifecycle,
	BillingScope,
	CreditCode,
	CreditCodeDraft,
	CreditGrant,
	CreditGrantSource,
	CreditPack,
	CreditType,
	CustomerDetail,
	CustomerSummary,
	DatabaseStanding,
	Invoice,
	InvoiceStatus,
	Meter,
	MeterType,
	Plan,
	PlanPrice,
	ProviderConnection,
	ReadinessCheck,
	UsageSyncStatus,
	UsageType,
} from '../components/billing-kit/types';

export interface ConstructiveBillingConsoleProps {
	/** Billing plane: `'platform'` or `'tenant'`. Default: `'tenant'`. */
	scope?: BillingScope;
	/** Workspace header identity. */
	workspace: BillingConsoleData['workspace'];
	/** Optional database ID used to filter `billingHealths`. */
	databaseId?: string;
	/** Provider catalog supported by the host. Default: `[]`. */
	providers?: BillingProviderDescriptor[];
	/** Active provider connection summary. */
	connection?: ProviderConnection;
	/** Billing settings (currency, credit rate, enabled flag). */
	settings?: Partial<BillingConsoleSettings>;
	/** Optional usage sync summary. */
	usageSync?: UsageSyncStatus;
	/** Optional platform database standing rows. */
	standing?: DatabaseStanding[];
	/** Optional typed usage ORM client; overrides `<usage.ConstructiveClientProvider>`. */
	client?: usageSdk.OrmClientInstance;
	/** Optional ORM client config; creates a scoped `<usage.ConstructiveClientProvider>`. */
	config?: usageSdk.OrmClientConfig;
	/** Optional initial view. */
	defaultView?: BillingConsoleView;
	view?: BillingConsoleView;
	onViewChange?: (view: BillingConsoleView) => void;
	theme?: BillingConsoleTheme;
	onThemeChange?: (theme: BillingConsoleTheme) => void;
	/** Host-owned callbacks that fall outside the usage SDK (provider connect, readiness check, settings, holds). */
	onConnectProvider?: (providerId: string, values: Record<string, string>) => Promise<void> | void;
	onRunReadinessCheck?: () => Promise<BillingHealth | void>;
	onToggleBilling?: (enabled: boolean) => Promise<void> | void;
	onCreditRateChange?: (creditsPerCent: number) => Promise<void> | void;
	onHoldDatabase?: (database: DatabaseStanding, note: string) => Promise<void> | void;
	onReleaseDatabase?: (database: DatabaseStanding) => Promise<void> | void;
	onAction?: (action: BillingConsoleAction) => void;
	onNotice?: (message: string) => void;
	onError?: (error: Error) => void;
	className?: string;
}

const DEFAULT_SETTINGS: BillingConsoleSettings = {
	enableBilling: false,
	creditsPerCent: 100,
	currency: 'usd',
};

const DEFAULT_USAGE_SYNC: UsageSyncStatus = {
	lastRunAt: null,
	reported: 0,
	pending: 0,
	failed: 0,
};

function toError(err: unknown): Error {
	return err instanceof Error ? err : new Error(String(err));
}

function toFiniteNumber(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) return parsed;
	}
	return undefined;
}

function toBillingInterval(value?: string | null): BillingInterval {
	if (value === 'year' || value === 'one_time' || value === 'month') return value;
	return 'month';
}

function toUsageType(value?: string | null): UsageType {
	return value === 'metered' ? 'metered' : 'licensed';
}

function toMeterType(value?: string | null): MeterType {
	if (value === 'boolean' || value === 'usage_pool' || value === 'quota') return value;
	return 'quota';
}

function toCreditType(value?: string | null): CreditType {
	if (value === 'period' || value === 'rollover' || value === 'permanent') return value;
	return 'permanent';
}

function toLifecycle(value?: string | null): BillingLifecycle {
	if (
		value === 'unsubscribed' ||
		value === 'checkout_pending' ||
		value === 'active' ||
		value === 'grace' ||
		value === 'suspended' ||
		value === 'ended' ||
		value === 'review_required'
	) {
		return value;
	}
	return 'active';
}

function toInvoiceStatus(value?: string | null): InvoiceStatus {
	if (
		value === 'draft' ||
		value === 'open' ||
		value === 'paid' ||
		value === 'void' ||
		value === 'uncollectible'
	) {
		return value;
	}
	return 'open';
}

function toInvoiceReason(value?: string | null): Invoice['billingReason'] {
	if (
		value === 'subscription_cycle' ||
		value === 'subscription_create' ||
		value === 'subscription_update' ||
		value === 'credit_pack' ||
		value === 'manual'
	) {
		return value;
	}
	return 'manual';
}

function toGrantSource(value?: string | null): CreditGrantSource {
	if (
		value === 'plan' ||
		value === 'purchase' ||
		value === 'code' ||
		value === 'admin' ||
		value === 'rollover' ||
		value === 'refund'
	) {
		return value;
	}
	return 'admin';
}

function parseReadinessChecks(raw: unknown): ReadinessCheck[] {
	if (!Array.isArray(raw)) return [];
	const checks: ReadinessCheck[] = [];
	for (const item of raw) {
		if (!item || typeof item !== 'object') continue;
		const rec = item as Record<string, unknown>;
		const id = typeof rec.id === 'string' ? rec.id : typeof rec.name === 'string' ? rec.name : null;
		if (!id) continue;
		const status =
			rec.status === 'pass' ||
			rec.status === 'fail' ||
			rec.status === 'pending' ||
			rec.status === 'skipped'
				? rec.status
				: rec.ok === true
					? 'pass'
					: 'fail';
		checks.push({
			id,
			status,
			detail: typeof rec.detail === 'string' ? rec.detail : undefined,
		});
	}
	return checks;
}

function ConstructiveBillingConsoleInner({
	scope = 'tenant',
	workspace,
	databaseId,
	providers = [],
	connection,
	settings: settingsOverride,
	usageSync = DEFAULT_USAGE_SYNC,
	standing,
	defaultView,
	view,
	onViewChange,
	theme,
	onThemeChange,
	onConnectProvider,
	onRunReadinessCheck,
	onToggleBilling,
	onCreditRateChange,
	onHoldDatabase,
	onReleaseDatabase,
	onAction,
	onNotice,
	onError,
	className,
}: Omit<ConstructiveBillingConsoleProps, 'client' | 'config'>) {
	const queryClient = useQueryClient();
	const [selectedCustomerId, setSelectedCustomerId] = React.useState<string | null>(null);

	const mergedSettings: BillingConsoleSettings = React.useMemo(
		() => ({ ...DEFAULT_SETTINGS, ...settingsOverride }),
		[settingsOverride],
	);

	const plansQuery = usageSdk.usePlansQuery({
		selection: {
			fields: {
				id: true,
				name: true,
				description: true,
				isActive: true,
				planPricings: {
					select: {
						id: true,
						billingInterval: true,
						currency: true,
						discountPercent: true,
						isActive: true,
						price: true,
						usageType: true,
					},
					first: 50,
				},
				planLimits: {
					select: {
						id: true,
						limitName: true,
						maxValue: true,
					},
					first: 100,
				},
				planCaps: {
					select: {
						id: true,
						capName: true,
						capValue: true,
					},
					first: 100,
				},
				planMeterLimits: {
					select: {
						id: true,
						meterSlug: true,
						planLimit: true,
					},
					first: 100,
				},
			},
			first: 50,
		},
	});

	const metersQuery = usageSdk.useMetersQuery({
		selection: {
			fields: {
				id: true,
				slug: true,
				displayName: true,
				unit: true,
				meterType: true,
				creditCost: true,
				categoryMeter: true,
				periodInterval: true,
				rolloverCap: true,
				isActive: true,
			},
			first: 100,
		},
	});

	const packsQuery = usageSdk.useCreditPacksQuery({
		selection: {
			fields: {
				id: true,
				slug: true,
				displayName: true,
				description: true,
				amount: true,
				creditType: true,
				currency: true,
				price: true,
				isActive: true,
				meter: {
					select: {
						slug: true,
					},
				},
			},
			first: 100,
		},
	});

	const codesQuery = usageSdk.useAppLimitCreditCodesQuery({
		selection: {
			fields: {
				id: true,
				code: true,
				currentRedemptions: true,
				maxRedemptions: true,
				expiresAt: true,
				appLimitCreditCodeItemsByCreditCodeId: {
					select: {
						id: true,
						amount: true,
						creditType: true,
						defaultLimitId: true,
					},
					first: 50,
				},
			},
			first: 100,
		},
	});

	const appLimitDefaultsQuery = usageSdk.useAppLimitDefaultsQuery({
		selection: {
			fields: {
				id: true,
				name: true,
			},
			first: 100,
		},
	});

	const customersQuery = usageSdk.useBillingCustomerOverviewQuery({
		selection: {
			fields: {
				entityId: true,
				externalCustomerId: true,
				planId: true,
				lifecycle: true,
				usagePeak: true,
				customerSince: true,
			},
		},
	});

	const healthsQuery = usageSdk.useBillingHealthsQuery({
		selection: {
			fields: {
				id: true,
				checkedAt: true,
				ready: true,
				checks: true,
				nextStep: true,
			},
			...(databaseId ? { where: { databaseId: { equalTo: databaseId } } } : {}),
			first: 1,
		},
	});

	const customerBalancesQuery = usageSdk.useBillingBalancesQuery({
		selection: {
			fields: {
				id: true,
				meterSlug: true,
				currentUsage: true,
				planLimit: true,
				purchasedCredits: true,
				effectiveLimit: true,
				periodCredits: true,
				rolloverCredits: true,
				nextExpiresAt: true,
			},
			where: selectedCustomerId ? { entityId: { equalTo: selectedCustomerId } } : undefined,
			first: 100,
		},
		enabled: Boolean(selectedCustomerId),
	});

	const customerCreditsQuery = usageSdk.useMeterCreditsQuery({
		selection: {
			fields: {
				id: true,
				amount: true,
				remaining: true,
				creditType: true,
				ledgerEntryType: true,
				reason: true,
				createdAt: true,
				expiresAt: true,
				meter: { select: { slug: true } },
			},
			where: selectedCustomerId ? { entityId: { equalTo: selectedCustomerId } } : undefined,
			first: 100,
		},
		enabled: Boolean(selectedCustomerId),
	});

	const customerInvoicesQuery = usageSdk.useBillingInvoicesQuery({
		selection: {
			fields: {
				id: true,
				externalInvoiceId: true,
				status: true,
				amountDue: true,
				amountPaid: true,
				currency: true,
				periodStart: true,
				periodEnd: true,
				createdAt: true,
				paidAt: true,
				billingReason: true,
				hostedInvoiceUrl: true,
				invoicePdf: true,
			},
			where: selectedCustomerId ? { entityId: { equalTo: selectedCustomerId } } : undefined,
			first: 50,
		},
		enabled: Boolean(selectedCustomerId),
	});

	const updatePlanMutation = usageSdk.useUpdatePlanMutation({
		selection: { fields: { id: true, isActive: true } },
	});
	const updatePlanPricingMutation = usageSdk.useUpdatePlanPricingMutation({
		selection: { fields: { id: true, isActive: true } },
	});
	const updatePlanLimitMutation = usageSdk.useUpdatePlanLimitMutation({
		selection: { fields: { id: true, maxValue: true } },
	});
	const createPlanLimitMutation = usageSdk.useCreatePlanLimitMutation({
		selection: { fields: { id: true, maxValue: true } },
	});
	const updatePlanCapMutation = usageSdk.useUpdatePlanCapMutation({
		selection: { fields: { id: true, capValue: true } },
	});
	const createPlanCapMutation = usageSdk.useCreatePlanCapMutation({
		selection: { fields: { id: true, capValue: true } },
	});
	const updatePlanMeterLimitMutation = usageSdk.useUpdatePlanMeterLimitMutation({
		selection: { fields: { id: true, planLimit: true } },
	});
	const createPlanMeterLimitMutation = usageSdk.useCreatePlanMeterLimitMutation({
		selection: { fields: { id: true, planLimit: true } },
	});
	const updateMeterMutation = usageSdk.useUpdateMeterMutation({
		selection: { fields: { id: true, isActive: true } },
	});
	const updatePackMutation = usageSdk.useUpdateCreditPackMutation({
		selection: { fields: { id: true, isActive: true } },
	});
	const createCodeMutation = usageSdk.useCreateAppLimitCreditCodeMutation({
		selection: { fields: { id: true, code: true } },
	});
	const createCodeItemMutation = usageSdk.useCreateAppLimitCreditCodeItemMutation({
		selection: { fields: { id: true, creditCodeId: true, defaultLimitId: true, amount: true } },
	});
	const updateCodeMutation = usageSdk.useUpdateAppLimitCreditCodeMutation({
		selection: { fields: { id: true, expiresAt: true } },
	});
	const createMeterCreditMutation = usageSdk.useCreateMeterCreditMutation({
		selection: { fields: { id: true, amount: true } },
	});

	const rawPlans = plansQuery.data?.plans?.nodes ?? [];
	const rawMeters = metersQuery.data?.meters?.nodes ?? [];
	const rawAppLimitDefaults = appLimitDefaultsQuery.data?.appLimitDefaults?.nodes ?? [];

	const plans: Plan[] = React.useMemo(
		() =>
			rawPlans.map((plan) => {
				const prices: PlanPrice[] = (plan.planPricings?.nodes ?? []).map((p) => ({
					id: p.id,
					interval: toBillingInterval(p.billingInterval),
					usageType: toUsageType(p.usageType),
					amount: {
						amountMinor: toFiniteNumber(p.price) ?? 0,
						currency: p.currency || mergedSettings.currency,
					},
					discountPercent: toFiniteNumber(p.discountPercent),
					active: p.isActive !== false,
				}));

				const limits: Record<string, number> = {};
				for (const item of plan.planLimits?.nodes ?? []) {
					if (item.limitName) {
						limits[item.limitName] = item.maxValue != null ? Number(item.maxValue) : 0;
					}
				}

				const caps: Record<string, number> = {};
				for (const item of plan.planCaps?.nodes ?? []) {
					if (item.capName) {
						caps[item.capName] = item.capValue != null ? Number(item.capValue) : 0;
					}
				}

				const meterLimits: Record<string, number> = {};
				for (const item of plan.planMeterLimits?.nodes ?? []) {
					if (item.meterSlug) {
						meterLimits[item.meterSlug] = item.planLimit != null ? Number(item.planLimit) : 0;
					}
				}

				const name = plan.name ?? plan.id;
				return {
					id: plan.id,
					name,
					displayName: name,
					description: plan.description ?? undefined,
					prices,
					limits,
					caps,
					meterLimits,
					active: plan.isActive !== false,
				};
			}),
		[rawPlans, mergedSettings.currency],
	);

	const meters: Meter[] = React.useMemo(
		() =>
			rawMeters.map((m) => {
				const slug = m.slug ?? m.id;
				return {
					slug,
					displayName: m.displayName || slug,
					unit: m.unit || 'units',
					meterType: toMeterType(m.meterType),
					aggregation: 'cumulative',
					creditCost: m.creditCost != null ? Number(m.creditCost) : null,
					categoryMeter: m.categoryMeter ?? null,
					periodInterval:
						m.periodInterval === 'year' ? 'year' : m.periodInterval === 'month' ? 'month' : null,
					rolloverCap: m.rolloverCap != null ? Number(m.rolloverCap) : null,
					active: m.isActive !== false,
				};
			}),
		[rawMeters],
	);

	const packs: CreditPack[] = React.useMemo(
		() =>
			(packsQuery.data?.creditPacks?.nodes ?? []).map((pack) => {
				const slug = pack.slug ?? pack.id;
				return {
					id: pack.id,
					slug,
					displayName: pack.displayName || slug,
					description: pack.description ?? undefined,
					amount: pack.amount != null ? Number(pack.amount) : 0,
					meterSlug: pack.meter?.slug || 'universal',
					creditType: toCreditType(pack.creditType),
					price: {
						amountMinor: toFiniteNumber(pack.price) ?? 0,
						currency: pack.currency || mergedSettings.currency,
					},
					active: pack.isActive !== false,
				};
			}),
		[packsQuery.data, mergedSettings.currency],
	);

	const codes: CreditCode[] = React.useMemo(
		() =>
			(codesQuery.data?.appLimitCreditCodes?.nodes ?? []).map((code) => ({
				id: code.id,
				code: code.code ?? code.id,
				maxRedemptions: toFiniteNumber(code.maxRedemptions) ?? null,
				redemptions: toFiniteNumber(code.currentRedemptions) ?? 0,
				expiresAt: code.expiresAt ?? undefined,
				active: !code.expiresAt || Date.parse(code.expiresAt) > Date.now(),
				items: (code.appLimitCreditCodeItemsByCreditCodeId?.nodes ?? []).map((item) => {
					const matchedDefault = rawAppLimitDefaults.find((d) => d.id === item.defaultLimitId);
					return {
						target: {
							kind: 'limit' as const,
							key: matchedDefault?.name || item.defaultLimitId || item.id,
						},
						amount: toFiniteNumber(item.amount) ?? 0,
						creditType: toCreditType(item.creditType),
					};
				}),
			})),
		[codesQuery.data, rawAppLimitDefaults],
	);

	const selectedCustomerDetail: CustomerDetail | undefined = React.useMemo(() => {
		if (!selectedCustomerId) return undefined;
		if (
			customerBalancesQuery.isLoading ||
			customerCreditsQuery.isLoading ||
			customerInvoicesQuery.isLoading
		) {
			return undefined;
		}
		const balances: Balance[] = (customerBalancesQuery.data?.billingBalances?.nodes ?? []).map(
			(b) => ({
				meterSlug: b.meterSlug || 'universal',
				currentUsage: toFiniteNumber(b.currentUsage) ?? 0,
				planLimit: toFiniteNumber(b.planLimit) ?? 0,
				purchasedCredits: toFiniteNumber(b.purchasedCredits) ?? 0,
				effectiveLimit: toFiniteNumber(b.effectiveLimit) ?? 0,
				periodCredits: toFiniteNumber(b.periodCredits) ?? 0,
				rolloverCredits: toFiniteNumber(b.rolloverCredits) ?? 0,
				nextExpiresAt: b.nextExpiresAt ?? undefined,
			}),
		);
		const grants: CreditGrant[] = (customerCreditsQuery.data?.meterCredits?.nodes ?? []).map(
			(g) => {
				const amount = toFiniteNumber(g.amount) ?? 0;
				return {
					id: g.id,
					meterSlug: g.meter?.slug || 'universal',
					amount,
					remaining: toFiniteNumber(g.remaining) ?? amount,
					creditType: toCreditType(g.creditType),
					source: toGrantSource(g.ledgerEntryType),
					reason: g.reason ?? undefined,
					createdAt: g.createdAt || new Date().toISOString(),
					expiresAt: g.expiresAt ?? undefined,
				};
			},
		);
		const invoices: Invoice[] = (customerInvoicesQuery.data?.billingInvoices?.nodes ?? []).map(
			(inv) => {
				const currency = inv.currency || mergedSettings.currency;
				const fallbackDate = inv.createdAt || new Date().toISOString();
				return {
					id: inv.id,
					number: inv.externalInvoiceId || inv.id,
					status: toInvoiceStatus(inv.status),
					amountDue: { amountMinor: toFiniteNumber(inv.amountDue) ?? 0, currency },
					amountPaid: { amountMinor: toFiniteNumber(inv.amountPaid) ?? 0, currency },
					periodStart: inv.periodStart || fallbackDate,
					periodEnd: inv.periodEnd || fallbackDate,
					createdAt: fallbackDate,
					paidAt: inv.paidAt ?? undefined,
					billingReason: toInvoiceReason(inv.billingReason),
					hostedUrl: inv.hostedInvoiceUrl ?? undefined,
					pdfUrl: inv.invoicePdf ?? undefined,
					externalId: inv.externalInvoiceId ?? undefined,
				};
			},
		);
		return {
			balances,
			grants,
			overrides: [],
			rateWindows: [],
			operations: [],
			invoices,
		};
	}, [
		selectedCustomerId,
		customerBalancesQuery.isLoading,
		customerBalancesQuery.data,
		customerCreditsQuery.isLoading,
		customerCreditsQuery.data,
		customerInvoicesQuery.isLoading,
		customerInvoicesQuery.data,
		mergedSettings.currency,
	]);

	const customers: CustomerSummary[] = React.useMemo(
		() =>
			(customersQuery.data?.billingCustomerOverview?.nodes ?? []).map((row) => {
				const id = row.entityId || row.externalCustomerId || 'unknown';
				return {
					id,
					name: row.entityId || row.externalCustomerId || 'Customer',
					kind: 'organization',
					planId: row.planId || '',
					lifecycle: toLifecycle(row.lifecycle),
					mrr: { amountMinor: 0, currency: mergedSettings.currency },
					usagePeak: toFiniteNumber(row.usagePeak) ?? 0,
					since: row.customerSince || new Date().toISOString(),
					externalId: row.externalCustomerId ?? undefined,
					detail: id === selectedCustomerId ? selectedCustomerDetail : undefined,
				};
			}),
		[customersQuery.data, mergedSettings.currency, selectedCustomerId, selectedCustomerDetail],
	);

	const health: BillingHealth = React.useMemo(() => {
		const row = healthsQuery.data?.billingHealths?.nodes?.[0];
		if (!row) {
			return { checkedAt: null, ready: false, checks: [] };
		}
		return {
			checkedAt: row.checkedAt ?? null,
			ready: Boolean(row.ready),
			checks: parseReadinessChecks(row.checks),
			nextStep: row.nextStep ?? undefined,
		};
	}, [healthsQuery.data]);

	const entitlementGroups: EntitlementGroup[] = React.useMemo(() => {
		const groups: EntitlementGroup[] = [];
		const limitKeys = new Set<string>();
		const capKeys = new Set<string>();
		const meterKeys = new Set<string>();
		for (const plan of plans) {
			for (const k of Object.keys(plan.limits)) limitKeys.add(k);
			for (const k of Object.keys(plan.caps)) capKeys.add(k);
			for (const k of Object.keys(plan.meterLimits)) meterKeys.add(k);
		}
		if (limitKeys.size > 0) {
			groups.push({
				title: 'Limits',
				rows: Array.from(limitKeys).map((key) => ({ kind: 'limit', key, label: key })),
			});
		}
		if (meterKeys.size > 0) {
			groups.push({
				title: 'Meters',
				rows: Array.from(meterKeys).map((key) => ({ kind: 'meter', key, label: key })),
			});
		}
		if (capKeys.size > 0) {
			groups.push({
				title: 'Capabilities',
				rows: Array.from(capKeys).map((key) => ({ kind: 'cap', key, label: key })),
			});
		}
		return groups;
	}, [plans]);

	const data: BillingConsoleData = React.useMemo(
		() => ({
			scope,
			workspace,
			providers,
			connection,
			health,
			settings: mergedSettings,
			usageSync,
			plans,
			entitlementGroups,
			meters,
			packs,
			codes,
			customers,
			standing,
		}),
		[
			scope,
			workspace,
			providers,
			connection,
			health,
			mergedSettings,
			usageSync,
			plans,
			entitlementGroups,
			meters,
			packs,
			codes,
			customers,
			standing,
		],
	);

	const handleSaveEntitlements = React.useCallback(
		async (changes: EntitlementChange[]) => {
			try {
				for (const change of changes) {
					const rawPlan = rawPlans.find((p) => p.id === change.planId);
					if (change.kind === 'limit') {
						const existing = rawPlan?.planLimits?.nodes?.find((l) => l.limitName === change.key);
						if (existing) {
							await updatePlanLimitMutation.mutateAsync({
								id: existing.id,
								planLimitPatch: { maxValue: String(change.value) },
							});
						} else {
							await createPlanLimitMutation.mutateAsync({
								planId: change.planId,
								limitName: change.key,
								maxValue: String(change.value),
							});
						}
					} else if (change.kind === 'cap') {
						const existing = rawPlan?.planCaps?.nodes?.find((c) => c.capName === change.key);
						if (existing) {
							await updatePlanCapMutation.mutateAsync({
								id: existing.id,
								planCapPatch: { capValue: String(change.value) },
							});
						} else {
							await createPlanCapMutation.mutateAsync({
								planId: change.planId,
								capName: change.key,
								capValue: String(change.value),
							});
						}
					} else if (change.kind === 'meter') {
						const existing = rawPlan?.planMeterLimits?.nodes?.find(
							(m) => m.meterSlug === change.key,
						);
						if (existing) {
							await updatePlanMeterLimitMutation.mutateAsync({
								id: existing.id,
								planMeterLimitPatch: { planLimit: String(change.value) },
							});
						} else {
							await createPlanMeterLimitMutation.mutateAsync({
								planId: change.planId,
								meterSlug: change.key,
								planLimit: String(change.value),
							});
						}
					}
				}
				await queryClient.invalidateQueries({ queryKey: usageSdk.planKeys.all });
				onNotice?.('Saved plan entitlements');
			} catch (err) {
				const error = toError(err);
				onError?.(error);
				throw error;
			}
		},
		[
			rawPlans,
			updatePlanLimitMutation,
			createPlanLimitMutation,
			updatePlanCapMutation,
			createPlanCapMutation,
			updatePlanMeterLimitMutation,
			createPlanMeterLimitMutation,
			queryClient,
			onNotice,
			onError,
		],
	);

	const handleCreateCodes = React.useCallback(
		async (drafts: CreditCodeDraft[]) => {
			try {
				const resolvedByDraft = drafts.map((draft) => {
					const items = draft.items.map((item) => {
						const matched = rawAppLimitDefaults.find(
							(d) => d.name === item.target.key || d.id === item.target.key,
						);
						if (!matched) {
							throw new Error(
								`No app limit default found for credit item "${item.target.key}".`,
							);
						}
						return {
							defaultLimitId: matched.id,
							amount: String(item.amount),
							creditType: item.creditType,
						};
					});
					return { draft, items };
				});

				for (const { draft, items } of resolvedByDraft) {
					const created = await createCodeMutation.mutateAsync({
						code: draft.code,
						maxRedemptions: draft.maxRedemptions ?? undefined,
						expiresAt: draft.expiresAt,
					});
					const creditCodeId = created?.createAppLimitCreditCode?.appLimitCreditCode?.id;
					if (items.length > 0) {
						if (!creditCodeId) {
							throw new Error(`Created credit code "${draft.code}" without returning an id.`);
						}
						for (const item of items) {
							await createCodeItemMutation.mutateAsync({
								creditCodeId,
								defaultLimitId: item.defaultLimitId,
								amount: item.amount,
								creditType: item.creditType,
							});
						}
					}
				}
				await queryClient.invalidateQueries({ queryKey: usageSdk.appLimitCreditCodeKeys.all });
				onNotice?.(
					drafts.length === 1
						? `Created credit code ${drafts[0]?.code ?? ''}`
						: `Created ${drafts.length} credit codes`,
				);
			} catch (err) {
				const error = toError(err);
				onError?.(error);
				throw error;
			}
		},
		[rawAppLimitDefaults, createCodeMutation, createCodeItemMutation, queryClient, onNotice, onError],
	);

	const handleGrantCredits = React.useCallback(
		async (request: GrantCreditsRequest) => {
			try {
				const meter = rawMeters.find((m) => m.slug === request.meterSlug);
				if (!meter) {
					throw new Error(`Unknown meter "${request.meterSlug}"`);
				}
				const expiresAt =
					request.expiresInDays != null && request.expiresInDays > 0
						? new Date(Date.now() + request.expiresInDays * 86_400_000).toISOString()
						: undefined;
				const reason = request.reason.trim() || undefined;
				await createMeterCreditMutation.mutateAsync({
					entityId: request.customerId,
					meterId: meter.id,
					amount: String(request.amount),
					creditType: request.creditType,
					...(expiresAt ? { expiresAt } : {}),
					...(reason ? { reason } : {}),
				});
				await queryClient.invalidateQueries({ queryKey: usageSdk.meterCreditKeys.all });
				onNotice?.(`Granted ${request.amount} credits`);
			} catch (err) {
				const error = toError(err);
				onError?.(error);
				throw error;
			}
		},
		[rawMeters, createMeterCreditMutation, queryClient, onNotice, onError],
	);

	const handleAction = React.useCallback(
		(action: BillingConsoleAction) => {
			onAction?.(action);
			if (action.type === 'toggle-plan') {
				void updatePlanMutation
					.mutateAsync({ id: action.planId, planPatch: { isActive: action.active } })
					.then(() => queryClient.invalidateQueries({ queryKey: usageSdk.planKeys.all }))
					.catch((err) => onError?.(toError(err)));
			} else if (action.type === 'toggle-price') {
				void updatePlanPricingMutation
					.mutateAsync({ id: action.priceId, planPricingPatch: { isActive: action.active } })
					.then(() => queryClient.invalidateQueries({ queryKey: usageSdk.planKeys.all }))
					.catch((err) => onError?.(toError(err)));
			} else if (action.type === 'toggle-meter') {
				const meter = rawMeters.find((m) => m.slug === action.meterSlug);
				if (meter) {
					void updateMeterMutation
						.mutateAsync({ id: meter.id, meterPatch: { isActive: action.active } })
						.then(() => queryClient.invalidateQueries({ queryKey: usageSdk.meterKeys.all }))
						.catch((err) => onError?.(toError(err)));
				}
			} else if (action.type === 'toggle-pack') {
				void updatePackMutation
					.mutateAsync({ id: action.packId, creditPackPatch: { isActive: action.active } })
					.then(() => queryClient.invalidateQueries({ queryKey: usageSdk.creditPackKeys.all }))
					.catch((err) => onError?.(toError(err)));
			} else if (action.type === 'toggle-code') {
				void updateCodeMutation
					.mutateAsync({
						id: action.codeId,
						appLimitCreditCodePatch: {
							expiresAt: action.active ? null : new Date(0).toISOString(),
						},
					})
					.then(() => queryClient.invalidateQueries({ queryKey: usageSdk.appLimitCreditCodeKeys.all }))
					.catch((err) => onError?.(toError(err)));
			} else if (action.type === 'open-customer') {
				setSelectedCustomerId(action.customerId);
			}
		},
		[
			onAction,
			updatePlanMutation,
			updatePlanPricingMutation,
			updateMeterMutation,
			updatePackMutation,
			updateCodeMutation,
			rawMeters,
			queryClient,
			onError,
		],
	);

	return (
		<BillingConsole
			data={data}
			defaultView={defaultView}
			view={view}
			onViewChange={onViewChange}
			theme={theme}
			onThemeChange={onThemeChange}
			onSaveEntitlements={handleSaveEntitlements}
			onCreateCodes={handleCreateCodes}
			onGrantCredits={handleGrantCredits}
			onConnectProvider={onConnectProvider}
			onRunReadinessCheck={onRunReadinessCheck}
			onToggleBilling={onToggleBilling}
			onCreditRateChange={onCreditRateChange}
			onHoldDatabase={onHoldDatabase}
			onReleaseDatabase={onReleaseDatabase}
			onAction={handleAction}
			className={className}
		/>
	);
}

/**
 * Plug-and-play Billing Console container wired to `@constructive-io/react`'s `usage` SDK.
 *
 * Uses `<usage.ConstructiveClientProvider>` from context by default, or creates a
 * scoped provider when `client` or `config` is supplied.
 */
export function ConstructiveBillingConsole({
	client,
	config,
	...props
}: ConstructiveBillingConsoleProps) {
	if (client) {
		return (
			<usageSdk.ConstructiveClientProvider client={client}>
				<ConstructiveBillingConsoleInner {...props} />
			</usageSdk.ConstructiveClientProvider>
		);
	}
	if (config) {
		return (
			<usageSdk.ConstructiveClientProvider config={config}>
				<ConstructiveBillingConsoleInner {...props} />
			</usageSdk.ConstructiveClientProvider>
		);
	}
	return <ConstructiveBillingConsoleInner {...props} />;
}
