'use client';

import { useId, useState } from 'react';
import { RiExternalLinkLine, RiFileCopyLine, RiGlobalLine } from '@remixicon/react';

import { Button } from '../button';
import { Input } from '../input';
import { Label } from '../label';
import { Switch } from '../switch';

import { SettingsField } from './settings-card-parts';
import type { DnsARecord, PublishSettingsValue } from './types';

export interface PublishSettingsCardProps {
	value: PublishSettingsValue;
	onChange?: (value: PublishSettingsValue) => void;
	siteUrl?: string;
	domainSuffix?: string;
	dnsRecord?: DnsARecord;
}

export function PublishSettingsCard({
	value,
	onChange,
	siteUrl,
	domainSuffix,
	dnsRecord,
}: PublishSettingsCardProps) {
	const subdomainHint = useId();
	const [copyResult, setCopyResult] = useState<{ value: string; success: boolean }>();
	const invalidSubdomain = value.subdomain.length > 0 && value.subdomain.length < 3;

	return (
		<div className="grid gap-6 p-5 sm:p-6">
			<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-4">
				<Label className="flex cursor-pointer items-center gap-3">
					<Switch
						aria-label="Published"
						checked={value.published}
						onCheckedChange={(published) => onChange?.({ ...value, published })}
						disabled={!onChange || (!value.published && invalidSubdomain)}
					/>
					<span className="grid gap-1">
						<span>Published</span>
						<span className="text-xs font-normal text-muted-foreground">
							{value.published ? 'Your site is visible to visitors.' : 'Your site is not publicly visible.'}
						</span>
					</span>
				</Label>
				{value.published && siteUrl ? (
					<Button asChild size="lg" variant="outline">
						<a href={siteUrl} target="_blank" rel="noopener noreferrer">View Site <RiExternalLinkLine aria-hidden="true" /></a>
					</Button>
				) : (
					<Button size="lg" variant="outline" disabled>View Site <RiExternalLinkLine aria-hidden="true" /></Button>
				)}
			</div>
			<SettingsField label="Subdomain">
				{(id) => (
					<>
						<div className="flex flex-wrap items-center gap-2">
							<Input
								id={id}
								size="lg"
								className="min-w-28 flex-1"
								value={value.subdomain}
								minLength={3}
								aria-invalid={invalidSubdomain || undefined}
								aria-describedby={subdomainHint}
								disabled={!onChange}
								onChange={(event) => onChange?.({ ...value, subdomain: event.currentTarget.value })}
							/>
							{domainSuffix && <span className="break-all text-sm text-muted-foreground">{domainSuffix}</span>}
						</div>
						<p id={subdomainHint} className={`text-xs ${invalidSubdomain ? 'text-destructive' : 'text-muted-foreground'}`}>
							Use at least 3 characters for your subdomain.
						</p>
					</>
				)}
			</SettingsField>
			<SettingsField label="Custom domain">
				{(id) => (
					<Input
						id={id}
						size="lg"
						value={value.customDomain}
						placeholder="www.example.com"
						disabled={!onChange}
						onChange={(event) => onChange?.({ ...value, customDomain: event.currentTarget.value })}
					/>
				)}
			</SettingsField>
			{dnsRecord && (
				<section className="grid gap-3 rounded-xl border p-4">
					<div className="flex items-center gap-2">
						<RiGlobalLine aria-hidden="true" className="size-4 text-muted-foreground" />
						<h3 className="text-sm font-semibold">DNS A record</h3>
					</div>
					<p className="text-sm text-muted-foreground">Point this host to the address below at your DNS provider.</p>
					<dl className="flex flex-wrap justify-between gap-3 rounded-md bg-muted/50 p-3">
						<div className="min-w-0">
							<dt className="text-xs text-muted-foreground">Host</dt>
							<dd className="break-all font-mono text-sm">{dnsRecord.host}</dd>
						</div>
						<div className="min-w-0">
							<dt className="text-xs text-muted-foreground">Value</dt>
							<dd className="break-all font-mono text-sm">{dnsRecord.value}</dd>
						</div>
						<Button
							size="icon"
							variant="outline"
							aria-label="Copy DNS A record"
							onClick={async () => {
								try {
									await navigator.clipboard.writeText(dnsRecord.value);
									setCopyResult({ value: dnsRecord.value, success: true });
								} catch {
									setCopyResult({ value: dnsRecord.value, success: false });
								}
							}}
						>
							<RiFileCopyLine aria-hidden="true" />
						</Button>
					</dl>
					{copyResult?.value === dnsRecord.value && (
						<p role="status" className="text-xs text-muted-foreground">
							{copyResult.success ? 'Address copied.' : 'Could not copy. Select and copy the address instead.'}
						</p>
					)}
				</section>
			)}
		</div>
	);
}
