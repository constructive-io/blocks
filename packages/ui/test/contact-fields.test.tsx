import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	AddressField,
	CountryFlagBadge,
	CountryPickerField,
	FlagRendererProvider,
	FullNameField,
	GeoListsProvider,
	PhoneNumberField,
	SplitDateField,
	StatePickerField,
	VatIdField,
	type AddressValue,
	type FullNameValue,
	type PhoneNumberValue,
	type SplitDateValue,
	type VatIdValue,
} from '../src/components/contact-fields';
import { FormLocaleProvider } from '../src/components/form-locale';
import { RelationFieldInput, TextFieldInput } from '../src/components/form-fields';
import { LocaleSwitcher } from '../src/components/locale-switcher';
import { TranslationsField } from '../src/components/translations-field';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: ReturnType<typeof createRoot> | null = null;

async function mount(node: React.ReactNode) {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	await act(async () => {
		root!.render(node);
	});
	return container;
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root!.unmount();
		});
		root = null;
	}
	if (container) {
		container.remove();
		container = null;
	}
});

function setInputValue(input: HTMLInputElement, value: string) {
	const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
	setter?.call(input, value);
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('contact-fields', () => {
	it('injects a custom flag renderer via FlagRendererProvider', async () => {
		const el = await mount(
			<FlagRendererProvider renderFlag={({ code }) => <span data-testid={`custom-flag-${code}`}>{code}</span>}>
				<CountryPickerField value="JP" />
			</FlagRendererProvider>,
		);

		expect(el.querySelector('[data-testid="custom-flag-JP"]')).not.toBeNull();
		expect(el.textContent).toContain('Japan');
	});

	it('FullNameField renders clean empty defaults and emits structured name updates', async () => {
		const onChange = vi.fn<(value: FullNameValue) => void>();
		const el = await mount(<FullNameField id="emp-name" showPrefix showMiddleName onChange={onChange} />);

		const first = el.querySelector('#emp-name-first') as HTMLInputElement;
		const middle = el.querySelector('#emp-name-middle') as HTMLInputElement;
		const last = el.querySelector('#emp-name-last') as HTMLInputElement;
		expect(first.value).toBe('');
		expect(middle.value).toBe('');
		expect(last.value).toBe('');

		await act(async () => {
			setInputValue(first, 'Ada');
		});
		expect(onChange).toHaveBeenLastCalledWith({
			prefix: '',
			firstName: 'Ada',
			middleName: '',
			lastName: '',
		});

		const prefixBtn = el.querySelector('#emp-name-prefix') as HTMLButtonElement;
		await act(async () => {
			prefixBtn.click();
		});
		const drBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Dr.');
		expect(drBtn).toBeDefined();
		await act(async () => {
			drBtn!.click();
		});
		expect(onChange).toHaveBeenLastCalledWith({
			prefix: 'Dr.',
			firstName: '',
			middleName: '',
			lastName: '',
		});
	});

	it('CountryPickerField searches, selects ISO alpha-2 code, and clears', async () => {
		const onChange = vi.fn<(code: string) => void>();
		const el = await mount(<CountryPickerField id="country" value="" onChange={onChange} />);

		const trigger = el.querySelector('#country') as HTMLButtonElement;
		await act(async () => {
			trigger.click();
		});
		const search = document.querySelector('input[aria-label="Search countries…"]') as HTMLInputElement;
		await act(async () => {
			setInputValue(search, 'united kingdom');
		});
		const option = Array.from(document.querySelectorAll('[role="option"]')).find((o) =>
			o.textContent?.includes('United Kingdom'),
		) as HTMLButtonElement;
		expect(option).toBeDefined();
		await act(async () => {
			option.click();
		});
		expect(onChange).toHaveBeenLastCalledWith('GB');

		await act(async () => {
			root!.render(<CountryPickerField id="country" value="GB" onChange={onChange} />);
		});
		const clearBtn = el.querySelector('button[aria-label="Clear country"]') as HTMLButtonElement;
		await act(async () => {
			clearBtn.click();
		});
		expect(onChange).toHaveBeenLastCalledWith('');
	});

	it('PhoneNumberField switches dial code and emits structured + E.164 values', async () => {
		const onChange = vi.fn<(value: PhoneNumberValue) => void>();
		const onE164Change = vi.fn<(e164: string) => void>();
		const el = await mount(
			<PhoneNumberField
				id="phone"
				defaultCountry="US"
				value={{ countryCode: 'US', dialCode: '+1', number: '', e164: '' }}
				onChange={onChange}
				onE164Change={onE164Change}
			/>,
		);

		const input = el.querySelector('#phone') as HTMLInputElement;
		expect(input.value).toBe('');
		await act(async () => {
			setInputValue(input, '512 289-6950');
		});
		expect(onChange).toHaveBeenLastCalledWith({
			countryCode: 'US',
			dialCode: '+1',
			number: '512 289-6950',
			e164: '+15122896950',
		});
		expect(onE164Change).toHaveBeenLastCalledWith('+15122896950');

		const countryBtn = el.querySelector('[data-slot="phone-number-country-trigger"]') as HTMLButtonElement;
		await act(async () => {
			countryBtn.click();
		});
		const search = document.querySelector('input[aria-label="Search country or dial code…"]') as HTMLInputElement;
		await act(async () => {
			setInputValue(search, '+81');
		});
		const jpOption = Array.from(document.querySelectorAll('[role="option"]')).find((o) =>
			o.textContent?.includes('Japan'),
		) as HTMLButtonElement;
		expect(jpOption).toBeDefined();
		await act(async () => {
			jpOption.click();
		});
		expect(onChange).toHaveBeenLastCalledWith({
			countryCode: 'JP',
			dialCode: '+81',
			number: '',
			e164: '',
		});
	});

	it('AddressField updates structured fields, triggers location hook, and supports single-line variant', async () => {
		const onChange = vi.fn<(value: AddressValue) => void>();
		const onLocationClick = vi.fn();
		const el = await mount(<AddressField id="addr" onChange={onChange} onLocationClick={onLocationClick} />);

		const line1 = el.querySelector('#addr-line1') as HTMLInputElement;
		await act(async () => {
			setInputValue(line1, '100 Main St');
		});
		expect(onChange).toHaveBeenLastCalledWith({
			line1: '100 Main St',
			line2: '',
			city: '',
			state: '',
			postalCode: '',
			country: '',
		});

		const pinBtn = el.querySelector('button[aria-label="Pick location"]') as HTMLButtonElement;
		await act(async () => {
			pinBtn.click();
		});
		expect(onLocationClick).toHaveBeenCalledTimes(1);

		await act(async () => {
			root!.render(<AddressField id="addr" variant="single-line" onChange={onChange} />);
		});
		expect(el.querySelector('#addr-postal')).toBeNull();
	});

	it('SplitDateField builds ISO date from Month, Day, and Year', async () => {
		const onChange = vi.fn<(value: SplitDateValue) => void>();
		const el = await mount(
			<SplitDateField id="bday" value={{ month: 5, day: 14, year: null, iso: '' }} onChange={onChange} />,
		);

		const year = el.querySelector('#bday-year') as HTMLInputElement;
		await act(async () => {
			setInputValue(year, '2026');
		});
		expect(onChange).toHaveBeenLastCalledWith({
			month: 5,
			day: 14,
			year: 2026,
			iso: '2026-05-14',
		});
	});

	it('VatIdField combines country prefix and VAT number', async () => {
		const onChange = vi.fn<(value: VatIdValue) => void>();
		const el = await mount(
			<VatIdField id="vat" value={{ countryCode: 'DE', number: '', full: '' }} onChange={onChange} />,
		);

		const input = el.querySelector('#vat') as HTMLInputElement;
		await act(async () => {
			setInputValue(input, '123456789');
		});
		expect(onChange).toHaveBeenLastCalledWith({
			countryCode: 'DE',
			number: '123456789',
			full: 'DE123456789',
		});
	});

	it('TextFieldInput supports trailing-box icon placement and RelationFieldInput supports clearable minimal lookup', async () => {
		const onLookupChange = vi.fn();
		const el = await mount(
			<div>
				<TextFieldInput type="email" iconPlacement="trailing-box" value="" onChange={() => {}} />
				<RelationFieldInput
					variant="minimal"
					value="eng"
					onChange={onLookupChange}
					options={[
						{ value: 'eng', label: 'Engineering' },
						{ value: 'des', label: 'Design' },
					]}
				/>
			</div>,
		);

		expect(el.querySelector('[data-icon-placement="trailing-box"]')).not.toBeNull();
		const clearBtn = el.querySelector('button[aria-label="Clear Engineering"]') as HTMLButtonElement;
		await act(async () => {
			clearBtn.click();
		});
		expect(onLookupChange).toHaveBeenCalledWith('');
	});

	it('StatePickerField dynamically loads states by country and supports custom GeoListsProvider loaders', async () => {
		const onChange = vi.fn<(state: string) => void>();
		const loadSubdivisions = vi.fn(async (code: string) =>
			code === 'US'
				? [
						{ code: 'TX', name: 'Texas' },
						{ code: 'CA', name: 'California' },
					]
				: [],
		);

		const el = await mount(
			<GeoListsProvider loadSubdivisions={loadSubdivisions}>
				<StatePickerField id="st" countryCode="US" value="" onChange={onChange} />
			</GeoListsProvider>,
		);

		expect(loadSubdivisions).toHaveBeenCalledWith('US');
		const trigger = el.querySelector('#st') as HTMLButtonElement;
		await act(async () => {
			trigger.click();
		});
		const txOption = Array.from(document.querySelectorAll('[role="option"]')).find((o) =>
			o.textContent?.includes('Texas'),
		) as HTMLButtonElement;
		expect(txOption).toBeDefined();
		await act(async () => {
			txOption.click();
		});
		expect(onChange).toHaveBeenLastCalledWith('TX');
	});

	it('renders grayscale disabled flags across CountryFlagBadge, contact fields, TranslationsField, and LocaleSwitcher', async () => {
		const el = await mount(
			<div className="space-y-4">
				<CountryFlagBadge code="US" name="United States" disabled />
				<CountryPickerField value="GB" disabled />
				<PhoneNumberField value={{ countryCode: 'JP', dialCode: '+81', number: '90-1234-5678', e164: '+819012345678' }} disabled />
				<AddressField value={{ line1: '100 Main St', city: 'Austin', state: 'TX', postalCode: '78701', country: 'US' }} disabled />
				<VatIdField value={{ countryCode: 'DE', number: '123456789', full: 'DE123456789' }} disabled />
				<FormLocaleProvider locales={['en', 'es', 'fr']}>
					<LocaleSwitcher variant="tabs" disabled />
					<LocaleSwitcher variant="pills" disabled />
					<LocaleSwitcher variant="dropdown" disabled />
					<TranslationsField label="Title" value={{ en: 'Hello', es: 'Hola' }} disabled>
						<input />
					</TranslationsField>
				</FormLocaleProvider>
			</div>,
		);

		const flags = Array.from(el.querySelectorAll('[data-slot="country-flag-badge"]'));
		expect(flags.length).toBeGreaterThanOrEqual(14);
		for (const flag of flags) {
			expect(flag.getAttribute('data-disabled')).toBe('');
			expect(flag.className).toContain('grayscale');
			expect(flag.className).toContain('opacity-50');
		}
	});
});
