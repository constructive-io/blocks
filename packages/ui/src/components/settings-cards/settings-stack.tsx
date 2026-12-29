'use client';

import { createContext, useContext } from 'react';
import { RiSettings3Line } from '@remixicon/react';

import { CardStackProvider, useStackCards } from '../stack/stack-context';
import { CardStackViewport } from '../stack/stack-viewport';
import type { CardInjectedProps, CardSpec } from '../stack/stack.types';

import { IntegrationsCatalogCard, type IntegrationsCatalogCardProps } from './integrations-catalog-card';
import { PasswordSettingsCard, type PasswordSettingsCardProps } from './password-settings-card';
import { PublishSettingsCard, type PublishSettingsCardProps } from './publish-settings-card';
import {
	DEFAULT_SETTINGS_SECTIONS,
	getSettingsSectionIcon,
	SettingsMenuCard,
} from './settings-menu-card';
import { SiteDefaultsCard, type SiteDefaultsCardProps } from './site-defaults-card';
import { SiteProfileCard, type SiteProfileCardProps } from './site-profile-card';
import type { SettingsSectionId } from './types';
import { UsersSettingsCard, type UsersSettingsCardProps } from './users-settings-card';

export interface SettingsStackProps {
	initialSection?: SettingsSectionId;
	publish?: PublishSettingsCardProps;
	siteProfile?: Omit<SiteProfileCardProps, 'card'>;
	users?: UsersSettingsCardProps;
	password?: PasswordSettingsCardProps;
	siteDefaults?: SiteDefaultsCardProps;
	integrations?: Omit<IntegrationsCatalogCardProps, 'card'>;
}

const SettingsStackContext = createContext<SettingsStackProps>({});
const MENU_ID = 'settings-options';
const STANDARD_CARD_WIDTH = 440;
const emptyPublish = { published: false, subdomain: '', customDomain: '' };
const emptyProfile = { name: '', description: '' };
const emptyPassword = { enabled: false, message: '' };
const emptyDefaults = { locale: 'en-US', timezone: 'UTC', metaTitle: '', metaDescription: '' };

function SectionCard({ section, card }: { section: SettingsSectionId } & CardInjectedProps) {
	const props = useContext(SettingsStackContext);

	switch (section) {
		case 'publish': return <PublishSettingsCard {...props.publish ?? { value: emptyPublish }} />;
		case 'site-profile': return <SiteProfileCard {...props.siteProfile ?? { value: emptyProfile }} card={card} />;
		case 'users': return <UsersSettingsCard {...props.users} />;
		case 'password': return <PasswordSettingsCard {...props.password ?? { value: emptyPassword }} />;
		case 'site-defaults': return <SiteDefaultsCard {...props.siteDefaults ?? { value: emptyDefaults }} />;
		case 'integrations': return <IntegrationsCatalogCard {...props.integrations} card={card} />;
	}
}

function sectionSpec(section: SettingsSectionId): CardSpec<{ section: SettingsSectionId }> {
	const item = DEFAULT_SETTINGS_SECTIONS.find((entry) => entry.id === section)!;
	const SectionIcon = getSettingsSectionIcon(section);
	return {
		id: section,
		title: item.title,
		description: item.subtitle,
		icon: <SectionIcon className="size-5" />,
		headerSize: 'lg',
		Component: SectionCard,
		props: { section },
	};
}

function OptionsCard({ card }: CardInjectedProps) {
	const activeSection = useStackCards()[1]?.id;
	return (
		<SettingsMenuCard
			activeSection={activeSection}
			onSelectSection={(section) => {
				const match = DEFAULT_SETTINGS_SECTIONS.find((item) => item.id === section.id);
				if (match && match.id !== activeSection) card.push(sectionSpec(match.id));
			}}
		/>
	);
}

const optionsSpec: CardSpec = {
	id: MENU_ID,
	title: 'Options',
	description: 'Manage your site settings',
	icon: <RiSettings3Line className="size-5" />,
	headerSize: 'lg',
	dismissable: false,
	Component: OptionsCard,
};

export function SettingsStack({ initialSection = 'integrations', ...props }: SettingsStackProps) {
	return (
		<SettingsStackContext.Provider value={props}>
			<CardStackProvider
				initial={[optionsSpec, sectionSpec(initialSection) as CardSpec]}
				layoutMode="side-by-side"
				defaultPeekOffset={64}
				defaultWidth={STANDARD_CARD_WIDTH}
			>
				<CardStackViewport peekDepth={3} peekGestures={{ hoverExpansion: 0 }} mobile={{ breakpoint: 810 }} />
			</CardStackProvider>
		</SettingsStackContext.Provider>
	);
}
