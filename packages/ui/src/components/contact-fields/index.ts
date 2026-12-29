'use client';

export {
	CountryFlagBadge,
	FlagRendererProvider,
	GeoListsProvider,
	useFlagRenderer,
	useGeoLists,
	type CountryFlagBadgeProps,
	type CountryListLoader,
	type FlagRenderer,
	type FlagRenderProps,
	type GeoListsContextValue,
	type SubdivisionListLoader,
	type SubdivisionOption,
} from './flag-registry';

export {
	DEFAULT_NAME_PREFIXES,
	EMPTY_FULL_NAME,
	FullNameField,
	normalizeFullNameValue,
	type FullNameFieldProps,
	type FullNameLabels,
	type FullNamePlaceholders,
	type FullNameValue,
	type FullNameVariant,
} from './full-name-field';

export {
	CountryPickerField,
	type CountryPickerFieldProps,
	type CountryPickerVariant,
} from './country-picker-field';

export {
	StatePickerField,
	type StatePickerFieldProps,
	type StatePickerVariant,
} from './state-picker-field';

export {
	buildE164,
	normalizePhoneNumberValue,
	PhoneNumberField,
	type PhoneNumberFieldProps,
	type PhoneNumberValue,
	type PhoneNumberVariant,
} from './phone-number-field';

export {
	AddressField,
	EMPTY_ADDRESS,
	normalizeAddressValue,
	type AddressFieldProps,
	type AddressLabels,
	type AddressPlaceholders,
	type AddressValue,
	type AddressVariant,
} from './address-field';

export {
	normalizeSplitDateValue,
	SplitDateField,
	type SplitDateFieldProps,
	type SplitDateOrder,
	type SplitDateValue,
} from './split-date-field';

export {
	normalizeVatIdValue,
	VatIdField,
	type VatIdFieldProps,
	type VatIdValue,
	type VatIdVariant,
} from './vat-id-field';
