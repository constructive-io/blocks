import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bell, Globe, Layers, Shield, Sparkles, Zap } from 'lucide-react';
import * as React from 'react';

import { ConstructiveIcon } from '../components/constructive-icon';
import { Field } from '../components/field';
import {
	AutoGrowTextareaField,
	CardCvcInputField,
	CardExpiryInputField,
	CheckboxGroupField,
	ConsentCheckboxField,
	CreditCardInputField,
	DeliveryMethodField,
	detectCardBrand,
	EmailInputField,
	EnhancedTextField,
	FormattedNumberField,
	MaskedInputField,
	MultiSelectField,
	NumberStepperField,
	NumericRangeField,
	PasswordStrengthField,
	RadioGroupField,
	SearchInputField,
	TriStateCheckbox,
	UrlInputField,
	type ChoiceOption,
	type DeliveryMethodOption,
	type NumericRangeValue,
	type TriStateChecked,
} from '../components/form-field-variants';

const PLAN_OPTIONS: ChoiceOption[] = [
	{
		value: 'starter',
		label: 'Starter',
		description: 'Up to 3 workspaces and 10k rows per table.',
		icon: <Layers className="size-4" />,
	},
	{
		value: 'pro',
		label: 'Pro',
		description: 'Unlimited workspaces, audit logs, and custom roles.',
		badge: 'Popular',
		icon: <Zap className="size-4" />,
	},
	{
		value: 'enterprise',
		label: 'Enterprise',
		description: 'Dedicated clusters, SAML SSO, and 99.99% SLA.',
		badge: 'Custom',
		icon: <Shield className="size-4" />,
	},
];

const BILLING_PILLS: ChoiceOption[] = [
	{ value: 'monthly', label: 'Monthly' },
	{ value: 'quarterly', label: 'Quarterly', badge: '-10%' },
	{ value: 'annual', label: 'Annual', badge: '-20%' },
];

const NOTIFICATION_CARDS: ChoiceOption[] = [
	{
		value: 'email',
		label: 'Email digest',
		description: 'Daily summary of schema and data changes.',
		icon: <Bell className="size-4" />,
	},
	{
		value: 'webhooks',
		label: 'Webhooks',
		description: 'Signed HTTP callbacks on row mutations.',
		badge: 'Realtime',
		icon: <Globe className="size-4" />,
	},
	{
		value: 'ai-notes',
		label: 'AI summaries',
		description: 'Weekly anomaly and usage recap.',
		icon: <Sparkles className="size-4" />,
	},
];

const CAPABILITY_PILLS: ChoiceOption[] = [
	{ value: 'read', label: 'Read' },
	{ value: 'write', label: 'Write' },
	{ value: 'schema', label: 'Schema' },
	{ value: 'admin', label: 'Admin' },
];

const REGION_OPTIONS: ChoiceOption[] = [
	{ value: 'us-east', label: 'US East (Virginia)', group: 'Americas', badge: 'Primary' },
	{ value: 'us-west', label: 'US West (Oregon)', group: 'Americas' },
	{ value: 'eu-west', label: 'EU West (Dublin)', group: 'Europe' },
	{ value: 'eu-central', label: 'EU Central (Frankfurt)', group: 'Europe' },
	{ value: 'ap-northeast', label: 'Asia Pacific (Tokyo)', group: 'Asia Pacific' },
	{ value: 'ap-southeast', label: 'Asia Pacific (Singapore)', group: 'Asia Pacific' },
];

const DELIVERY_OPTIONS: DeliveryMethodOption[] = [
	{
		value: 'dhl-standard',
		label: 'DHL Standard',
		carrier: 'dhl',
		eta: '2–5 working days',
		price: '4.95 USD',
	},
	{
		value: 'fedex-express',
		label: 'FedEx Priority Overnight',
		carrier: 'fedex',
		eta: 'Next business day',
		badge: 'Fastest',
		price: '14.90 USD',
	},
	{
		value: 'ups-ground',
		label: 'UPS Ground',
		carrier: 'ups',
		eta: '3–6 working days',
		price: 'Free',
	},
];

function ShowcaseCard({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xs">
			<h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
			<div className="flex min-w-0 flex-col gap-3.5">{children}</div>
		</section>
	);
}

function FormFieldVariantsShowcase() {
	const [handle, setHandle] = React.useState('');
	const [unitValue, setUnitValue] = React.useState('');
	const [license, setLicense] = React.useState('');
	const [cardNumber, setCardNumber] = React.useState('');
	const [cardExpiry, setCardExpiry] = React.useState('');
	const [cardCvc, setCardCvc] = React.useState('');
	const [postal, setPostal] = React.useState('');
	const [password, setPassword] = React.useState('');
	const [search, setSearch] = React.useState('');
	const [website, setWebsite] = React.useState('');
	const [email, setEmail] = React.useState('');

	const [notes, setNotes] = React.useState('');

	const [stepperSplit, setStepperSplit] = React.useState<number | null>(null);
	const [stepperStacked, setStepperStacked] = React.useState<number | null>(null);
	const [stepperTrailing, setStepperTrailing] = React.useState<number | null>(null);
	const [percentVal, setPercentVal] = React.useState<number | null>(null);
	const [formattedVal, setFormattedVal] = React.useState<number | null>(null);
	const [range, setRange] = React.useState<NumericRangeValue>({ min: null, max: null });

	const [plan, setPlan] = React.useState('');
	const [cycle, setCycle] = React.useState('');
	const [triState, setTriState] = React.useState<TriStateChecked>('indeterminate');
	const [channels, setChannels] = React.useState<string[]>([]);
	const [capabilities, setCapabilities] = React.useState<string[]>([]);
	const [regions, setRegions] = React.useState<string[]>([]);
	const [delivery, setDelivery] = React.useState('');
	const [newsletterConsent, setNewsletterConsent] = React.useState(false);
	const [termsConsent, setTermsConsent] = React.useState(false);

	return (
		<div className="mx-auto max-w-[60rem] rounded-2xl border border-border bg-background p-6 text-foreground shadow-sm sm:p-7">
			<header className="mb-6 flex flex-col gap-2">
				<div className="flex items-center justify-between gap-4">
					<div className="flex items-center gap-2">
						<ConstructiveIcon className="size-5 text-foreground" />
						<span className="text-sm font-semibold tracking-tight text-foreground">Constructive</span>
					</div>
					<span className="text-xs font-medium text-muted-foreground">08 / Form Field Variants</span>
				</div>
				<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
					Text, textarea, number &amp; choice fields
				</h1>
			</header>

			<div className="grid gap-4 md:grid-cols-2">
				<ShowcaseCard title="Text adornments & states">
					<Field label="Workspace handle">
						<EnhancedTextField
							value={handle}
							onChange={setHandle}
							prefix="@"
							suffix=".dev"
							suffixPill
							clearable
							showCharCount
							maxLength={24}
							valid={handle.length >= 3}
							placeholder="workspace-slug"
						/>
					</Field>
					<Field label="Timeout & unit pill">
						<EnhancedTextField
							value={unitValue}
							onChange={setUnitValue}
							prefix="TTL"
							prefixPill
							suffix="ms"
							suffixPill
							clearable
							placeholder="2500"
						/>
					</Field>
					<div className="grid grid-cols-2 gap-3">
						<Field label="Read-only">
							<EnhancedTextField defaultValue="" placeholder="System generated" readOnly />
						</Field>
						<Field label="Error state" error="Required value">
							<EnhancedTextField defaultValue="" placeholder="Enter value" invalid />
						</Field>
					</div>
				</ShowcaseCard>

				<ShowcaseCard title="Formatted, masked & payment cards">
					<Field label="Credit card number">
						<CreditCardInputField
							value={cardNumber}
							onChange={(raw) => setCardNumber(raw)}
							showAcceptedBrands
						/>
					</Field>
					<div className="grid grid-cols-2 gap-3">
						<Field label="Expiration date">
							<CardExpiryInputField value={cardExpiry} onChange={(raw) => setCardExpiry(raw)} />
						</Field>
						<Field label="Security code">
							<CardCvcInputField
								value={cardCvc}
								onChange={setCardCvc}
								brand={detectCardBrand(cardNumber)}
							/>
						</Field>
					</div>
					<div className="grid grid-cols-2 gap-3">
						<Field label="License key">
							<MaskedInputField
								value={license}
								onChange={(raw) => setLicense(raw)}
								preset="license-key"
							/>
						</Field>
						<Field label="US Postal code">
							<MaskedInputField
								value={postal}
								onChange={(raw) => setPostal(raw)}
								preset="postal-us"
							/>
						</Field>
					</div>
					<Field label="Quick search">
						<SearchInputField
							value={search}
							onChange={setSearch}
							shortcut="⌘K"
							placeholder="Search tables, fields, or policies…"
						/>
					</Field>
				</ShowcaseCard>

				<ShowcaseCard title="URL & email with inline validation">
					<Field label="Endpoint URL">
						<UrlInputField
							value={website}
							onChange={setWebsite}
							placeholder="api.example.com/v1"
						/>
					</Field>
					<Field label="Contact email">
						<EmailInputField
							value={email}
							onChange={setEmail}
							clearable
							placeholder="team@example.com"
						/>
					</Field>
				</ShowcaseCard>

				<ShowcaseCard title="Password strength">
					<Field label="Account password">
						<PasswordStrengthField
							value={password}
							onChange={setPassword}
							placeholder="Create a strong password"
						/>
					</Field>
				</ShowcaseCard>

				<ShowcaseCard title="Auto-grow textarea">
					<Field label="Release notes">
						<AutoGrowTextareaField
							value={notes}
							onChange={setNotes}
							minRows={3}
							maxRows={7}
							maxLength={280}
							showCharCount
							showWordCount
							clearable
							copyable
							placeholder="Summarize changes, migration steps, or notes…"
						/>
					</Field>
				</ShowcaseCard>

				<ShowcaseCard title="Number steppers, units & range">
					<div className="grid grid-cols-3 gap-2.5">
						<Field label="Retries (split)">
							<NumberStepperField
								value={stepperSplit}
								onChange={setStepperSplit}
								min={0}
								max={10}
								step={1}
								placeholder="0"
							/>
						</Field>
						<Field label="Quantity (stacked)">
							<NumberStepperField
								value={stepperStacked}
								onChange={setStepperStacked}
								stepperLayout="stacked"
								min={0}
								max={99}
								step={1}
								placeholder="1"
							/>
						</Field>
						<Field label="Padding (unit)">
							<NumberStepperField
								value={stepperTrailing}
								onChange={setStepperTrailing}
								stepperLayout="trailing"
								min={0}
								max={128}
								step={4}
								unit="px"
								placeholder="16"
							/>
						</Field>
					</div>
					<div className="grid grid-cols-2 gap-3">
						<Field label="Discount rate">
							<FormattedNumberField
								value={percentVal}
								onChange={setPercentVal}
								min={0}
								max={100}
								decimals={2}
								fixedDecimals
								suffix="%"
								placeholder="0.00"
							/>
						</Field>
						<Field label="Annual budget">
							<FormattedNumberField
								value={formattedVal}
								onChange={setFormattedVal}
								prefix="€"
								suffix="EUR"
								decimals={2}
								fixedDecimals
								placeholder="12,500.00"
							/>
						</Field>
					</div>
					<Field label="Latency window">
						<NumericRangeField
							value={range}
							onChange={setRange}
							min={0}
							max={1000}
							step={10}
							unit="ms"
							showSlider
						/>
					</Field>
				</ShowcaseCard>

				<ShowcaseCard title="Radio group (card & pill variants)">
					<Field label="Workspace tier">
						<RadioGroupField
							value={plan}
							onChange={setPlan}
							options={PLAN_OPTIONS}
							variant="card"
						/>
					</Field>
					<Field label="Billing cycle">
						<RadioGroupField
							value={cycle}
							onChange={setCycle}
							options={BILLING_PILLS}
							variant="pill"
						/>
					</Field>
				</ShowcaseCard>

				<ShowcaseCard title="Checkboxes, tri-state & multi-select">
					<Field label="Tri-state checkbox">
						<TriStateCheckbox
							checked={triState}
							onCheckedChange={(next) => setTriState(next)}
							label="Inherit parent permissions"
							description="Indeterminate when only some child scopes are enabled."
						/>
					</Field>
					<Field label="Notification channels">
						<CheckboxGroupField
							value={channels}
							onChange={setChannels}
							options={NOTIFICATION_CARDS}
							variant="card"
							showSelectAll
						/>
					</Field>
					<Field label="Token scopes (pills)">
						<CheckboxGroupField
							value={capabilities}
							onChange={setCapabilities}
							options={CAPABILITY_PILLS}
							variant="pill"
						/>
					</Field>
					<Field label="Deploy regions (grouped, max 3)">
						<MultiSelectField
							value={regions}
							onChange={setRegions}
							options={REGION_OPTIONS}
							maxSelected={3}
							placeholder="Choose up to 3 regions…"
						/>
					</Field>
				</ShowcaseCard>
				<section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xs md:col-span-2">
					<h2 className="text-sm font-semibold tracking-tight text-foreground">
						Delivery method &amp; consent checkboxes
					</h2>
					<div className="grid gap-5 md:grid-cols-2">
						<Field label="Delivery method">
							<DeliveryMethodField
								value={delivery}
								onChange={setDelivery}
								options={DELIVERY_OPTIONS}
							/>
						</Field>
						<div className="flex flex-col justify-center gap-3.5">
							<ConsentCheckboxField
								checked={newsletterConsent}
								onCheckedChange={setNewsletterConsent}
								label="Subscribe to product updates."
								description="By signing up you agree to our"
								links={[{ label: 'email privacy policy', href: '#privacy' }]}
							/>
							<ConsentCheckboxField
								checked={termsConsent}
								onCheckedChange={setTermsConsent}
								label="I have read and agree to the"
								links={[
									{ label: 'terms and conditions', href: '#terms' },
									{ label: 'cookie policy', href: '#cookies' },
								]}
								required
							/>
						</div>
					</div>
				</section>
			</div>
		</div>
	);
}

const meta: Meta<typeof FormFieldVariantsShowcase> = {
	title: 'Fields/Essential Form Field Variants',
	component: FormFieldVariantsShowcase,
	parameters: {
		layout: 'padded',
	},
};

export default meta;
type Story = StoryObj<typeof FormFieldVariantsShowcase>;

export const Showcase: Story = {
	render: () => <FormFieldVariantsShowcase />,
};

export const DarkShowcase: Story = {
	render: () => (
		<div className="dark rounded-2xl bg-background p-4 text-foreground">
			<FormFieldVariantsShowcase />
		</div>
	),
};
