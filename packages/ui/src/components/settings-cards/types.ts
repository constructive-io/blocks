export type SettingsSectionId = 'publish' | 'site-profile' | 'users' | 'password' | 'site-defaults' | 'integrations';

export interface SettingsSectionItem {
	id: string;
	title: string;
	subtitle: string;
}

export interface IntegrationConfigField {
	id: string;
	label: string;
	type?: 'text' | 'password' | 'url';
	placeholder?: string;
	required?: boolean;
}

export interface IntegrationProvider {
	id: string;
	name: string;
	description: string;
	category?: string;
	icon?: string;
	docsUrl?: string;
	fields?: readonly IntegrationConfigField[];
}

export type IntegrationConfigValues = Record<string, string>;
export type SettingsActionResult = void | Promise<void>;

export interface PublishSettingsValue {
	published: boolean;
	subdomain: string;
	customDomain: string;
}

export interface DnsARecord {
	host: string;
	value: string;
}

export interface SiteProfileValue {
	name: string;
	description: string;
	imageUrl?: string;
}

export type SiteMemberRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface SiteMember {
	id: string;
	name?: string;
	email: string;
	avatarUrl?: string;
	role: SiteMemberRole;
}

export interface PasswordSettingsValue {
	enabled: boolean;
	message: string;
}

export interface PasswordSettingsUpdate extends PasswordSettingsValue {
	password?: string;
}

export interface SiteDefaultsValue {
	locale: string;
	timezone: string;
	metaTitle: string;
	metaDescription: string;
}

export interface SettingsChoice {
	value: string;
	label: string;
}

export interface GoogleFontItem {
	family: string;
	spec: string;
	stylesCount: number;
	enabled: boolean;
}

export interface GoogleFontsValue {
	enabled: boolean;
	fonts: readonly GoogleFontItem[];
}
