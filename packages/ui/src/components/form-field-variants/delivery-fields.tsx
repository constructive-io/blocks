'use client';

import { Package, Truck } from 'lucide-react';
import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Checkbox } from '../checkbox';
import { RadioGroup, RadioGroupItem } from '../radio-group';

export type DeliveryCarrier =
	| 'dhl'
	| 'ups'
	| 'fedex'
	| 'usps'
	| 'dpd'
	| 'pickup'
	| 'custom';

export interface DeliveryMethodOption {
	value: string;
	label: string;
	carrier?: DeliveryCarrier;
	/** Delivery window / ETA subtitle, e.g. `"2-5 working days"`. */
	eta?: string;
	/** Right-aligned price label, e.g. `"4.95 USD"` or `"Free"`. */
	price?: string;
	badge?: string;
	disabled?: boolean;
}

export interface DeliveryCarrierBadgeProps {
	carrier: DeliveryCarrier;
	className?: string;
}

export function DeliveryCarrierBadge({ carrier, className }: DeliveryCarrierBadgeProps) {
	const baseClass = cn(
		'inline-flex h-5 min-w-10 items-center justify-center rounded border px-1.5 font-sans text-[0.6rem] font-extrabold tracking-tight select-none',
		className,
	);

	switch (carrier) {
		case 'dhl':
			return (
				<span
					data-slot="carrier-badge"
					data-carrier="dhl"
					aria-label="DHL"
					className={cn(baseClass, 'border-[#FFCC00]/60 bg-[#FFCC00] text-[#D40511] italic')}
				>
					DHL
				</span>
			);
		case 'ups':
			return (
				<span
					data-slot="carrier-badge"
					data-carrier="ups"
					aria-label="UPS"
					className={cn(baseClass, 'border-[#351C15]/40 bg-[#351C15] text-[#FFB500]')}
				>
					UPS
				</span>
			);
		case 'fedex':
			return (
				<span
					data-slot="carrier-badge"
					data-carrier="fedex"
					aria-label="FedEx"
					className={cn(baseClass, 'border-border/80 bg-background dark:bg-card')}
				>
					<span className="text-[#4D148C] dark:text-[#A78BFA]">Fed</span>
					<span className="text-[#FF6600]">Ex</span>
				</span>
			);
		case 'usps':
			return (
				<span
					data-slot="carrier-badge"
					data-carrier="usps"
					aria-label="USPS"
					className={cn(baseClass, 'border-[#004B87]/35 bg-[#004B87] text-white italic')}
				>
					USPS
				</span>
			);
		case 'dpd':
			return (
				<span
					data-slot="carrier-badge"
					data-carrier="dpd"
					aria-label="DPD"
					className={cn(baseClass, 'border-[#DC0032]/35 bg-[#DC0032] text-white lowercase')}
				>
					dpd
				</span>
			);
		case 'pickup':
			return (
				<span
					data-slot="carrier-badge"
					data-carrier="pickup"
					aria-label="Pickup"
					className={cn(baseClass, 'border-border/80 bg-muted/60 text-muted-foreground')}
				>
					<Package className="size-3" aria-hidden="true" />
				</span>
			);
		default:
			return (
				<span
					data-slot="carrier-badge"
					data-carrier="custom"
					aria-label="Courier"
					className={cn(baseClass, 'border-border/80 bg-muted/60 text-muted-foreground')}
				>
					<Truck className="size-3" aria-hidden="true" />
				</span>
			);
	}
}

export interface DeliveryMethodFieldProps {
	id?: string;
	name?: string;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	options: DeliveryMethodOption[];
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function DeliveryMethodField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	options,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: DeliveryMethodFieldProps) {
	const [value = '', setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});

	return (
		<RadioGroup
			id={id}
			name={name}
			value={value}
			disabled={disabled}
			aria-readonly={readOnly || undefined}
			aria-invalid={invalid || undefined}
			onValueChange={(next) => {
				if (disabled || readOnly) return;
				if (typeof next === 'string') setValue(next);
			}}
			data-slot="delivery-method-field"
			className={cn('flex flex-col gap-2', className)}
		>
			{options.map((opt) => {
				const selected = value === opt.value;
				const isDisabled = disabled || Boolean(opt.disabled);
				return (
					<label
						key={opt.value}
						data-slot="delivery-method-option"
						data-selected={selected ? 'true' : undefined}
						data-disabled={isDisabled ? 'true' : undefined}
						className={cn(
							'flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-3 transition-colors select-none',
							selected
								? 'border-foreground bg-accent/55 dark:bg-accent/35'
								: 'border-input bg-background hover:border-foreground/30 hover:bg-accent/25 dark:bg-input/20',
							invalid && !selected && 'border-destructive/60',
							isDisabled && 'cursor-not-allowed opacity-55',
						)}
					>
						<div className="flex min-w-0 items-center gap-3">
							<RadioGroupItem value={opt.value} disabled={isDisabled} />
							<div className="flex min-w-0 flex-col gap-1">
								<div className="flex flex-wrap items-center gap-2">
									{opt.carrier ? <DeliveryCarrierBadge carrier={opt.carrier} /> : null}
									<span className="text-sm font-medium text-foreground">{opt.label}</span>
									{opt.badge ? (
										<span className="rounded-md border border-border/80 bg-muted/65 px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
											{opt.badge}
										</span>
									) : null}
								</div>
								{opt.eta ? (
									<span data-slot="delivery-method-eta" className="text-xs text-muted-foreground">
										{opt.eta}
									</span>
								) : null}
							</div>
						</div>
						{opt.price ? (
							<span
								data-slot="delivery-method-price"
								className="shrink-0 text-sm font-medium tabular-nums text-foreground"
							>
								{opt.price}
							</span>
						) : null}
					</label>
				);
			})}
		</RadioGroup>
	);
}

export interface ConsentLink {
	label: string;
	href: string;
	external?: boolean;
}

export interface ConsentCheckboxFieldProps {
	id?: string;
	name?: string;
	checked?: boolean;
	defaultChecked?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	/** Primary checkbox label, e.g. `"Subscribe to our newsletter."` or `"I agree to the terms"`. */
	label: React.ReactNode;
	/** Secondary line before inline policy links, e.g. `"By signing up you agree to our"`. */
	description?: string;
	/** Inline policy links rendered after `description` (or alongside `label` when no description). */
	links?: ConsentLink[];
	required?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function ConsentCheckboxField({
	id,
	name,
	checked: checkedProp,
	defaultChecked = false,
	onCheckedChange,
	label,
	description,
	links,
	required = false,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: ConsentCheckboxFieldProps) {
	const [checked = false, setChecked] = useControllableState<boolean>({
		prop: checkedProp,
		defaultProp: defaultChecked,
		onChange: onCheckedChange,
	});

	const renderLinks = () => {
		if (!links || links.length === 0) return null;
		return links.map((link, idx) => (
			<React.Fragment key={`${link.href}-${link.label}`}>
				{idx > 0 ? (idx === links.length - 1 ? ' and ' : ', ') : ' '}
				<a
					href={link.href}
					target={link.external !== false ? '_blank' : undefined}
					rel={link.external !== false ? 'noreferrer noopener' : undefined}
					onClick={(e) => e.stopPropagation()}
					className="font-medium text-foreground underline underline-offset-2 hover:text-foreground/80"
				>
					{link.label}
				</a>
			</React.Fragment>
		));
	};

	return (
		<label
			data-slot="consent-checkbox-field"
			data-invalid={invalid ? 'true' : undefined}
			className={cn(
				'flex cursor-pointer items-start gap-2.5 text-sm select-none',
				disabled && 'cursor-not-allowed opacity-60',
				className,
			)}
		>
			<Checkbox
				id={id}
				name={name}
				checked={checked}
				disabled={disabled}
				aria-readonly={readOnly || undefined}
				aria-invalid={invalid || undefined}
				onCheckedChange={(next) => {
					if (disabled || readOnly) return;
					setChecked(Boolean(next));
				}}
				className="mt-0.5"
			/>
			<span className="flex min-w-0 flex-col gap-0.5 leading-snug">
				<span className={cn('text-sm text-foreground', invalid && 'text-destructive')}>
					{label}
					{!description ? renderLinks() : null}
					{required ? (
						<span aria-hidden="true" className="ms-0.5 text-destructive">
							*
						</span>
					) : null}
				</span>
				{description ? (
					<span className="text-xs text-muted-foreground">
						{description}
						{renderLinks()}
					</span>
				) : null}
			</span>
		</label>
	);
}
