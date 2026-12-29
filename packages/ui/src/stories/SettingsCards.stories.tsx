import { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '../components/button';
import {
	DEFAULT_INTEGRATIONS,
	GoogleFontsIntegrationCard,
	IntegrationConfigCard,
	SettingsStack,
	type GoogleFontsValue,
	type PasswordSettingsValue,
	type PublishSettingsValue,
	type SettingsSectionId,
	type SiteDefaultsValue,
	type SiteMember,
	type SiteProfileValue,
} from '../components/settings-cards';
import type { CardInjectedProps } from '../components/stack/stack.types';

const sampleImage = './settings-studio.svg';

function PhotoLibrary({ onPick, card }: { onPick: (url: string) => void } & CardInjectedProps) {
	return (
		<div className="grid justify-items-start gap-4 p-6">
			<img src={sampleImage} alt="Studio monogram on a grid" className="size-36 rounded-xl" />
			<Button size="lg" onClick={() => { onPick(sampleImage); card.close(); }}>Use studio image</Button>
		</div>
	);
}

const initialGoogleFonts: GoogleFontsValue = {
	enabled: true,
	fonts: [
		{ family: 'Abril Fatface', spec: 'Abril+Fatface', stylesCount: 1, enabled: false },
		{ family: 'Archivo Narrow', spec: 'Archivo+Narrow:ital,wght@0,400;0,700;1,400', stylesCount: 3, enabled: false },
		{ family: 'Averia Serif Libre', spec: 'Averia+Serif+Libre:ital,wght@0,400;0,700;1,400', stylesCount: 3, enabled: true },
		{ family: 'Crimson Text', spec: 'Crimson+Text:wght@400;600', stylesCount: 2, enabled: false },
	],
};

function SettingsCardsDemo({ initialSection }: { initialSection?: SettingsSectionId }) {
	const [connected, setConnected] = useState(['stripe', 'github', 'google-fonts']);
	const [googleFonts, setGoogleFonts] = useState<GoogleFontsValue>(initialGoogleFonts);
	const [publish, setPublish] = useState<PublishSettingsValue>({ published: true, subdomain: 'studio-north', customDomain: 'www.studio-north.example' });
	const [profile, setProfile] = useState<SiteProfileValue>({
		name: 'Studio North',
		description: 'An independent design practice working across brand, digital and editorial.',
		imageUrl: sampleImage,
	});
	const [password, setPassword] = useState<PasswordSettingsValue>({ enabled: false, message: '' });
	const [passwordConfigured, setPasswordConfigured] = useState(false);
	const [defaults, setDefaults] = useState<SiteDefaultsValue>({
		locale: 'en-US',
		timezone: 'America/New_York',
		metaTitle: 'Studio North — Design & direction',
		metaDescription: 'An independent design practice.',
	});
	const [members, setMembers] = useState<SiteMember[]>([
		{ id: 'riley', name: 'Riley Chen', email: 'riley@studio-north.example', role: 'owner' },
		{ id: 'jordan', name: 'Jordan Lee', email: 'jordan@studio-north.example', role: 'editor' },
		{ id: 'sam', name: 'Sam Rivera', email: 'sam@studio-north.example', role: 'viewer' },
	]);

	useEffect(() => {
		const url = profile.imageUrl;
		return () => { if (url?.startsWith('blob:')) URL.revokeObjectURL(url); };
	}, [profile.imageUrl]);

	return (
		<>
			<main className="min-h-dvh bg-muted/30 p-8 sm:p-12">
				<div className="max-w-72 space-y-4">
					<div className="grid size-12 place-items-center rounded-xl bg-primary text-lg font-semibold text-primary-foreground">N</div>
					<p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">Site workspace</p>
					<h1 className="text-3xl font-semibold tracking-tight">Studio North</h1>
					<p className="text-sm leading-relaxed text-muted-foreground">Manage your website, team and connected services.</p>
				</div>
			</main>
			<SettingsStack
				key={initialSection}
				initialSection={initialSection}
				publish={{
					value: publish,
					onChange: setPublish,
					siteUrl: 'https://example.com',
					domainSuffix: '.sites.example',
					dnsRecord: { host: '@', value: '192.0.2.42' },
				}}
				siteProfile={{
					value: profile,
					onChange: setProfile,
					onUploadPhoto: (file) => {
						const imageUrl = URL.createObjectURL(file);
						setProfile((current) => ({ ...current, imageUrl }));
					},
					onOpenFilePicker: (card) => card?.push({
						id: 'studio-photo-library',
						title: 'File Picker',
						Component: PhotoLibrary,
						props: { onPick: (imageUrl: string) => setProfile((current) => ({ ...current, imageUrl })) },
					}),
				}}
				users={{
					workspaceName: 'Studio North',
					members,
					onInvite: (email) => {
						if (members.some((member) => member.email.toLowerCase() === email.toLowerCase())) {
							throw new Error('This email is already a site member.');
						}
						setMembers((current) => [...current, { id: email, email, role: 'viewer' }]);
					},
					onRoleChange: (id, role) => setMembers((current) => current.map((member) => member.id === id ? { ...member, role } : member)),
				}}
				password={{
					value: password,
					onChange: setPassword,
					passwordConfigured,
					onSave: (next) => setPasswordConfigured(next.enabled && (Boolean(next.password) || passwordConfigured)),
				}}
				siteDefaults={{ value: defaults, onChange: setDefaults, onSave: () => {} }}
				integrations={{
					connectedIds: connected,
					connectedAccounts: { github: '@studio-north (ops@studio-north.example)' },
					onConnect: (id) => setConnected((current) => current.includes(id) ? current : [...current, id]),
					onOAuthConnect: (id) => setConnected((current) => current.includes(id) ? current : [...current, id]),
					onDisconnect: (id) => setConnected((current) => current.filter((item) => item !== id)),
					googleFonts: {
						value: googleFonts,
						onChange: (next) => {
							setGoogleFonts(next);
							const hasActiveFonts = next.enabled && next.fonts.some((font) => font.enabled);
							setConnected((current) =>
								hasActiveFonts
									? (current.includes('google-fonts') ? current : [...current, 'google-fonts'])
									: current.filter((item) => item !== 'google-fonts'),
							);
						},
					},
				}}
			/>
		</>
	);
}

const meta = {
	title: 'Blocks/Settings Cards',
	component: SettingsCardsDemo,
	parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SettingsCardsDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Integrations: Story = {
	args: { initialSection: 'integrations' },
	parameters: {
		docs: { description: { story: 'Shows the searchable integration catalog with a top My integrations button that pushes a stacked card listing only connected services; selecting any service opens its configuration detail card.' } },
	},
};
export const Publish: Story = { args: { initialSection: 'publish' } };
export const SiteProfile: Story = { args: { initialSection: 'site-profile' } };
export const Users: Story = { args: { initialSection: 'users' } };

function GoogleFontsStandaloneDemo({ dark = false }: { dark?: boolean }) {
	const [googleFonts, setGoogleFonts] = useState<GoogleFontsValue>(initialGoogleFonts);
	return (
		<div className={dark ? 'dark min-h-dvh bg-background p-8 text-foreground' : 'min-h-dvh bg-muted/30 p-8 text-foreground'}>
			<div className="mx-auto w-[440px] overflow-hidden rounded-2xl border border-border bg-card shadow-lg dark:border-white/10">
				<GoogleFontsIntegrationCard
					value={googleFonts}
					onChange={setGoogleFonts}
					stylesheetKey={dark ? 'story-dark' : 'story-light'}
				/>
			</div>
		</div>
	);
}

export const GoogleFonts: Story = {
	render: () => <GoogleFontsStandaloneDemo />,
	parameters: {
		docs: { description: { story: 'Google Fonts integration card with snippet parser, live font stylesheet loading, and installed font previews in light theme.' } },
	},
};

export const GoogleFontsDark: Story = {
	render: () => <GoogleFontsStandaloneDemo dark />,
	parameters: {
		docs: { description: { story: 'Google Fonts integration card in dark theme.' } },
	},
};

const SHAPE_PREVIEW_IDS = ['openai', 'github', 'amazon-s3', 'postgresql', 'slack', 'google-fonts'] as const;

function IntegrationCardShapesDemo({ dark = false }: { dark?: boolean }) {
	const [googleFonts, setGoogleFonts] = useState<GoogleFontsValue>(initialGoogleFonts);
	const [connectedIds, setConnectedIds] = useState<string[]>(['github']);
	const providers = SHAPE_PREVIEW_IDS.map((id) => DEFAULT_INTEGRATIONS.find((item) => item.id === id)!);

	return (
		<div className={dark ? 'dark min-h-dvh bg-background p-8 text-foreground' : 'min-h-dvh bg-muted/30 p-8 text-foreground'}>
			<div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
				{providers.map((provider) => (
					<div
						key={provider.id}
						className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm dark:border-white/10 dark:shadow-md"
					>
						<IntegrationConfigCard
							provider={provider}
							connected={connectedIds.includes(provider.id)}
							connectedAccount={provider.id === 'github' ? '@studio-north (ops@studio-north.example)' : undefined}
							initialValues={
								provider.id === 'slack'
									? { callbackUrl: 'https://hooks.example.com/webhooks/slack' }
									: undefined
							}
							onConnect={(id) => setConnectedIds((current) => (current.includes(id) ? current : [...current, id]))}
							onOAuthConnect={(id) => setConnectedIds((current) => (current.includes(id) ? current : [...current, id]))}
							onDisconnect={(id) => setConnectedIds((current) => current.filter((item) => item !== id))}
							googleFonts={{
								value: googleFonts,
								onChange: setGoogleFonts,
								stylesheetKey: dark ? 'shapes-dark' : 'shapes-light',
							}}
						/>
					</div>
				))}
			</div>
		</div>
	);
}

export const IntegrationCardShapes: Story = {
	render: () => <IntegrationCardShapesDemo />,
	parameters: {
		docs: {
			description: {
				story: 'All 6 schema-driven integration card shapes (API key, OAuth, cloud key pair, host & credentials, webhook, and Google Fonts custom block) in light theme.',
			},
		},
	},
};

export const IntegrationCardShapesDark: Story = {
	render: () => <IntegrationCardShapesDemo dark />,
	parameters: {
		docs: {
			description: {
				story: 'All 6 schema-driven integration card shapes in dark theme.',
			},
		},
	},
};
