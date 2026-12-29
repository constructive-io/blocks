import type { UIDocument } from 'blocks-schema';
import type { JSONSchema } from 'json-schema-to-blocks';

export type SettingsSectionId = 'publish' | 'site-profile' | 'users' | 'password' | 'site-defaults' | 'integrations';

export interface SettingsSectionItem {
	id: string;
	title: string;
	subtitle: string;
}

export type IntegrationCardShape =
	| 'api-key'
	| 'oauth'
	| 'cloud-key-pair'
	| 'host-credentials'
	| 'webhook'
	| 'custom';

export interface IntegrationConfigField {
	id: string;
	label: string;
	type?: 'text' | 'password' | 'url';
	placeholder?: string;
	required?: boolean;
}

export interface IntegrationOAuthScope {
	id: string;
	label: string;
	description?: string;
	required?: boolean;
}

export interface IntegrationWebhookEvent {
	id: string;
	label: string;
	description?: string;
	defaultEnabled?: boolean;
}

export interface IntegrationProvider {
	id: string;
	name: string;
	description: string;
	category?: string;
	/** Semantic icon slug resolved by `@constructive-io/integration-icons` (e.g. `"amazon-s3"`). */
	icon?: string;
	docsUrl?: string;
	/** Canonical `blocks-schema` UI document backing this integration's configuration card. */
	uiDocument?: UIDocument;
	/** Optional JSON Schema lowered into a `blocks-schema` UI document via `json-schema-to-blocks`. */
	jsonSchema?: JSONSchema;
	/** Optional shape hint for catalog filtering or metadata. */
	cardShape?: IntegrationCardShape;
	/** Legacy flat field descriptors; lowered into a canonical UI document when `uiDocument` is omitted. */
	fields?: readonly IntegrationConfigField[];
}

export type IntegrationConfigValue = string | number | boolean | readonly string[];
export type IntegrationConfigValues = Record<string, IntegrationConfigValue>;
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
