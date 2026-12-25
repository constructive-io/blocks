'use client';

import { pageContext } from '@constructive-io/data/page-context';
import { ChevronRight, CircleDollarSign, CreditCard, FileText, Landmark, type LucideIcon, Receipt, Scale, Undo2, Wallet } from 'lucide-react';
import * as React from 'react';

import { plural } from '../../lib/intl';
import { cn } from '../../lib/utils';
import { focusRingClass, ToneBadge } from '../workspace-kit/primitives';
import { useBillingFormat } from './context';
import { dayKey, INVOICE_STATUS } from './format';
import { dashedRule, EmptyState, IconTile, StatusBadge, TableSurface, tableHeadClass, tableRowClass } from './surface';
import type { Invoice, PaymentMethodSummary, RefundOrDispute } from './types';

const REASON: Record<Invoice['billingReason'], string> = {
	subscription_cycle: 'Renewal',
	subscription_create: 'New subscription',
	subscription_update: 'Plan change',
	credit_pack: 'Credit pack',
	manual: 'Manual',
};

type InvoiceTableProps = {
	invoices: Invoice[];
	/** Opens an invoice the provider hosts; defaults to its `hostedUrl`. */
	onOpen?: (invoice: Invoice) => void;
	className?: string;
};

/**
 * Invoices newest first. A row expands to its line items; hosted invoice and
 * PDF links open the provider's copy, so nothing here stores payment details.
 */
export function InvoiceTable({ invoices, onOpen, className }: InvoiceTableProps) {
	const f = useBillingFormat();
	const [open, setOpen] = React.useState<string | null>(null);
	if (invoices.length === 0) {
		return <EmptyState icon={Receipt} title="No invoices yet" description="Invoices appear after the first renewal or purchase." className={className} />;
	}
	return (
		<TableSurface {...pageContext.collection({ entity: 'billing-invoice', count: invoices.length })} className={className}>
			<caption className="sr-only">Billing invoices for this account.</caption>
					<thead className={tableHeadClass}>
						<tr>
							<th scope="col">Invoice</th>
							<th scope="col">Period</th>
							<th scope="col">Status</th>
							<th scope="col" className="text-end">
								Amount
							</th>
							<th scope="col">
								<span className="sr-only">Links</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{invoices.map((invoice) => {
							const expanded = open === invoice.id;
							const linesId = `${invoice.id}-lines`;
							return (
								<React.Fragment key={invoice.id}>
									<tr {...pageContext.record({ id: invoice.id, state: expanded ? ['open'] : [] })} className={tableRowClass}>
										<td>
											<button
												type="button"
												aria-expanded={invoice.lines?.length ? expanded : undefined}
												aria-controls={invoice.lines?.length ? linesId : undefined}
												disabled={!invoice.lines?.length}
												onClick={() => setOpen(expanded ? null : invoice.id)}
												className={cn('-mx-1 flex cursor-pointer items-center gap-2 rounded-md px-1 text-start disabled:cursor-default', focusRingClass)}
											>
												<ChevronRight
													aria-hidden="true"
													className={cn(
														'size-3.5 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast) motion-reduce:transition-none',
														expanded ? 'rotate-90' : 'rtl:-scale-x-100',
														!invoice.lines?.length && 'invisible',
													)}
												/>
												<span className="flex flex-col">
													<span className="font-medium whitespace-nowrap text-foreground tabular-nums">{invoice.number}</span>
													<span className="text-xs text-muted-foreground">
														{REASON[invoice.billingReason]} · {f.date(invoice.createdAt)}
													</span>
												</span>
											</button>
										</td>
										<td className="whitespace-nowrap text-muted-foreground tabular-nums">
											{dayKey(invoice.periodStart, f.timeZone) === dayKey(invoice.periodEnd, f.timeZone)
												? f.date(invoice.periodStart, 'short')
												: `${f.date(invoice.periodStart, 'short')} – ${f.date(invoice.periodEnd, 'short')}`}
										</td>
										<td>
											<StatusBadge presentation={INVOICE_STATUS[invoice.status]} />
										</td>
										<td className="text-end font-medium whitespace-nowrap text-foreground tabular-nums">{f.money(invoice.amountDue, { precise: true })}</td>
										<td className="text-end whitespace-nowrap">
											{invoice.hostedUrl ? (
												<a
													href={invoice.hostedUrl}
													target="_blank"
													rel="noreferrer"
													onClick={(event) => {
														if (!onOpen) return;
														event.preventDefault();
														onOpen(invoice);
													}}
													className={cn('rounded-sm text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline', focusRingClass)}
												>
													{invoice.status === 'open' ? 'Pay' : 'View'}
													<span className="sr-only"> invoice {invoice.number}</span>
												</a>
											) : null}
											{invoice.pdfUrl ? (
												<a
													href={invoice.pdfUrl}
													target="_blank"
													rel="noreferrer"
													aria-label={`Download invoice ${invoice.number} as PDF`}
													className={cn('ms-3 inline-flex rounded-sm align-middle text-muted-foreground hover:text-foreground', focusRingClass)}
												>
													<FileText aria-hidden="true" className="size-3.5" />
												</a>
											) : (
												<span aria-hidden="true" className="ms-3 inline-block size-3.5 align-middle" />
											)}
										</td>
									</tr>
									{expanded && invoice.lines?.length ? (
										<tr id={linesId} className="bg-muted/30">
											<td colSpan={5} className="px-4 pt-1 pb-3">
												<ul className="ms-6 flex flex-col text-xs">
													{invoice.lines.map((line, index) => (
														<li key={index} className={cn('flex items-baseline justify-between gap-4 py-1.5', index > 0 && cn('border-t', dashedRule))}>
															<span className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">
																<span className="text-foreground">{line.label}</span>
																{line.detail ? ` · ${line.detail}` : ''}
															</span>
															<span className="shrink-0 text-foreground tabular-nums">{f.money(line.amount, { precise: true })}</span>
														</li>
													))}
												</ul>
											</td>
										</tr>
									) : null}
								</React.Fragment>
							);
						})}
					</tbody>
		</TableSurface>
	);
}

/** Refunds and disputes, with any credits reversed alongside the money. */
export function AdjustmentList({ items, className }: { items: RefundOrDispute[]; className?: string }) {
	const f = useBillingFormat();
	if (items.length === 0) return null;
	return (
		<ul className={cn('flex flex-col', className)}>
			{items.map((item, index) => (
				<li key={item.id} className={cn('flex flex-wrap items-center gap-3 py-2.5', index > 0 && cn('border-t', dashedRule))}>
					<IconTile icon={item.kind === 'refund' ? Undo2 : Scale} tone={item.kind === 'refund' ? 'info' : 'warning'} />
					<span className="min-w-0 flex-1 basis-40">
						<span className="block text-[0.8125rem] text-foreground">
							{item.kind === 'refund' ? 'Refund' : 'Dispute'} · <span className="capitalize">{item.status.replace(/_/g, ' ')}</span>
						</span>
						<span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
							{item.reason ? `${item.reason} · ` : ''}
							{f.date(item.createdAt)}
							{item.evidenceDueBy ? ` · evidence due ${f.date(item.evidenceDueBy, 'short')}` : ''}
						</span>
					</span>
					<span className="text-end text-[0.8125rem] tabular-nums">
						<span className="block font-medium text-foreground">{f.money(item.amount, { precise: true })}</span>
						{item.creditAmount ? (
							<span className="block text-xs text-muted-foreground">
								−{f.quantity(item.creditAmount)} {plural(item.creditAmount, { one: 'credit', other: 'credits' })}
							</span>
						) : null}
					</span>
				</li>
			))}
		</ul>
	);
}

const METHOD_ICON: Record<PaymentMethodSummary['kind'], LucideIcon> = {
	card: CreditCard,
	bank_account: Landmark,
	wallet: Wallet,
	invoice: FileText,
	other: CircleDollarSign,
};

/** Whole months from `now` to a card's expiry month: negative once it has expired, 0 in its last month. */
function monthsToExpiry(method: PaymentMethodSummary, now: string) {
	if (!method.expMonth || !method.expYear) return null;
	const today = new Date(now);
	return (method.expYear - today.getUTCFullYear()) * 12 + (method.expMonth - (today.getUTCMonth() + 1));
}

/**
 * The payment method on file, whichever provider holds it: brand or scheme,
 * the last four digits, and a card's expiry, flagged when it has run out or
 * runs out next month.
 */
export function PaymentMethodRow({ method, className }: { method: PaymentMethodSummary; className?: string }) {
	const f = useBillingFormat();
	const months = monthsToExpiry(method, f.now);
	const expiry = months === null ? null : `${months < 0 ? 'Expired' : 'Expires'} ${String(method.expMonth).padStart(2, '0')}/${String(method.expYear).slice(-2)}`;
	return (
		<div className={cn('flex min-w-0 items-center gap-3', className)}>
			<IconTile icon={METHOD_ICON[method.kind]} tone={months !== null && months < 0 ? 'danger' : 'neutral'} />
			<span className="min-w-0 flex-1">
				<span title={method.label} className="block truncate text-[0.8125rem] text-foreground">
					{method.label}
					{method.last4 ? <span className="text-muted-foreground tabular-nums"> •••• {method.last4}</span> : null}
				</span>
				{method.detail || expiry ? (
					<span className={cn('block truncate text-xs tabular-nums', months !== null && months < 0 ? 'text-destructive' : 'text-muted-foreground')}>
						{[method.detail, expiry].filter(Boolean).join(' · ')}
					</span>
				) : null}
			</span>
			{months !== null && months >= 0 && months <= 1 ? <ToneBadge tone="warning">Expires soon</ToneBadge> : null}
		</div>
	);
}
