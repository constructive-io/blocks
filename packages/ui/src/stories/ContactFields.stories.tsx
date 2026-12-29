import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import {
	AddressField,
	CountryPickerField,
	FullNameField,
	PhoneNumberField,
	SplitDateField,
	StatePickerField,
	VatIdField,
	type AddressValue,
	type FullNameValue,
	type PhoneNumberValue,
	type SplitDateValue,
	type VatIdValue,
} from '../components/contact-fields';
import { ConstructiveIcon } from '../components/constructive-icon';
import { RelationFieldInput, TextFieldInput } from '../components/form-fields';

const meta: Meta = {
	title: 'Blocks/Contact & Address Fields',
	parameters: {
		layout: 'fullscreen',
	},
};

export default meta;
type Story = StoryObj;

function ShowcaseTile({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
	return (
		<section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-2xs">
			<div className="flex items-baseline justify-between gap-2">
				<h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
				{subtitle ? <span className="text-xs text-muted-foreground">{subtitle}</span> : null}
			</div>
			<div className="min-w-0">{children}</div>
		</section>
	);
}

function ContactFieldsShowcase({ openCountryPicker = false }: { openCountryPicker?: boolean }) {
	const [name, setName] = useState<FullNameValue>({ prefix: '', firstName: '', middleName: '', lastName: '' });
	const [phone, setPhone] = useState<PhoneNumberValue>({ countryCode: 'US', dialCode: '+1', number: '', e164: '' });
	const [phoneSplit, setPhoneSplit] = useState<PhoneNumberValue>({
		countryCode: 'GB',
		dialCode: '+44',
		number: '',
		e164: '',
	});
	const [country, setCountry] = useState('US');
	const [stateCode, setStateCode] = useState('CA');
	const [countryOpen, setCountryOpen] = useState(openCountryPicker);
	const [address, setAddress] = useState<AddressValue>({
		line1: '',
		line2: '',
		city: '',
		state: '',
		postalCode: '',
		country: 'US',
	});
	const [singleLineAddress, setSingleLineAddress] = useState<AddressValue>({
		line1: '',
		line2: '',
		city: '',
		state: '',
		postalCode: '',
		country: '',
	});
	const [splitDate, setSplitDate] = useState<SplitDateValue>({ month: null, day: null, year: null, iso: '' });
	const [vatId, setVatId] = useState<VatIdValue>({ countryCode: 'DE', number: '', full: '' });
	const [email, setEmail] = useState('');
	const [department, setDepartment] = useState('eng');

	return (
		<div className="min-h-dvh bg-background px-6 py-8 text-foreground sm:px-10">
			<div className="mx-auto max-w-6xl space-y-6">
				<header className="flex items-center justify-between border-b border-border/70 pb-4">
					<div className="flex items-center gap-2.5">
						<ConstructiveIcon className="size-6 text-foreground" />
						<span className="text-base font-semibold tracking-tight">Constructive</span>
						<span className="text-xs text-muted-foreground">Contact & Address Fields</span>
					</div>
					<span className="text-xs text-muted-foreground">@constructive-io/country-flags + @constructive-io/ui</span>
				</header>

				<div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
					<ShowcaseTile title="Full Name" subtitle="Prefix + First + Middle + Last">
						<FullNameField id="demo-name" value={name} onChange={setName} showPrefix showMiddleName />
					</ShowcaseTile>

					<ShowcaseTile title="Phone Number" subtitle="Default & split variants with SVG flags">
						<div className="space-y-3">
							<PhoneNumberField id="demo-phone" value={phone} onChange={setPhone} />
							<PhoneNumberField
								id="demo-phone-split"
								variant="split"
								value={phoneSplit}
								onChange={setPhoneSplit}
							/>
						</div>
					</ShowcaseTile>

					<ShowcaseTile title="Country & Dynamic State / Province" subtitle="Searchable ISO flags + dynamic subdivisions">
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<div className="space-y-1.5">
								<label htmlFor="demo-country" className="text-xs font-medium text-muted-foreground">
									Country
								</label>
								<CountryPickerField
									id="demo-country"
									value={country}
									onChange={(next) => {
										setCountry(next);
										setStateCode('');
									}}
									variant="with-dial-code"
									open={countryOpen}
									onOpenChange={setCountryOpen}
								/>
							</div>
							<div className="space-y-1.5">
								<label htmlFor="demo-state" className="text-xs font-medium text-muted-foreground">
									State / Province (dynamic)
								</label>
								<StatePickerField
									id="demo-state"
									countryCode={country}
									value={stateCode}
									onChange={setStateCode}
								/>
							</div>
						</div>
					</ShowcaseTile>

					<ShowcaseTile title="Split Date & VAT / Tax ID" subtitle="MDY date + country-prefixed VAT">
						<div className="space-y-4">
							<SplitDateField id="demo-birthday" value={splitDate} onChange={setSplitDate} order="mdy" />
							<VatIdField id="demo-vat" value={vatId} onChange={setVatId} />
						</div>
					</ShowcaseTile>

					<ShowcaseTile title="Address (Multi-line)" subtitle="Dynamic state picker + location pin">
						<AddressField
							id="demo-address"
							value={address}
							onChange={setAddress}
							onLocationClick={() => {}}
						/>
					</ShowcaseTile>

					<ShowcaseTile title="Single-line Address, Email & Lookup" subtitle="Variants & trailing-icon polish">
						<div className="space-y-4">
							<div className="space-y-1.5">
								<label htmlFor="demo-addr-single-line1" className="text-xs font-medium text-muted-foreground">
									Single-line Address
								</label>
								<AddressField
									id="demo-addr-single"
									variant="single-line"
									value={singleLineAddress}
									onChange={setSingleLineAddress}
									onLocationClick={() => {}}
								/>
							</div>
							<div className="space-y-1.5">
								<label htmlFor="demo-email" className="text-xs font-medium text-muted-foreground">
									Email (trailing-box icon)
								</label>
								<TextFieldInput
									id="demo-email"
									type="email"
									iconPlacement="trailing-box"
									placeholder="name@company.com"
									value={email}
									onChange={(event) => setEmail(event.target.value)}
								/>
							</div>
							<div className="space-y-1.5">
								<label htmlFor="demo-lookup" className="text-xs font-medium text-muted-foreground">
									Lookup (minimal clearable + searchable)
								</label>
								<RelationFieldInput
									id="demo-lookup"
									variant="minimal"
									searchable
									clearable
									value={department}
									onChange={setDepartment}
									options={[
										{ value: 'eng', label: 'Engineering' },
										{ value: 'design', label: 'Design' },
										{ value: 'ops', label: 'Operations' },
										{ value: 'data', label: 'Data Platform' },
									]}
								/>
							</div>
						</div>
					</ShowcaseTile>
				</div>
			</div>
		</div>
	);
}

export const Showcase: Story = {
	render: () => <ContactFieldsShowcase />,
};

export const CountryDropdownOpen: Story = {
	render: () => <ContactFieldsShowcase openCountryPicker />,
};
