'use client';

import {
	type RemixiconComponentType,
	RiArrowRightSLine, RiEqualizerLine, RiLock2Line, RiPlugLine, RiProfileLine, RiRocketLine,
	RiSettings3Line, RiTeamLine,
} from '@remixicon/react';

import { Button } from '../button';

import type { SettingsSectionId, SettingsSectionItem } from './types';

export const DEFAULT_SETTINGS_SECTIONS = [
	{ id: 'publish', title: 'Publish', subtitle: 'Visibility, domains and DNS' },
	{ id: 'site-profile', title: 'Site Profile', subtitle: 'Name, description and image' },
	{ id: 'users', title: 'Users', subtitle: 'Invites and member access' },
	{ id: 'password', title: 'Password', subtitle: 'Protect your site with a password' },
	{ id: 'site-defaults', title: 'Site Defaults', subtitle: 'Locale, timezone and metadata' },
	{ id: 'integrations', title: 'Integrations', subtitle: 'Connect tools and services' },
] as const satisfies readonly SettingsSectionItem[];

const sectionIcons = new Map<string, RemixiconComponentType>([
	['publish', RiRocketLine],
	['site-profile', RiProfileLine],
	['users', RiTeamLine],
	['password', RiLock2Line],
	['site-defaults', RiEqualizerLine],
	['integrations', RiPlugLine],
]);

export function getSettingsSectionIcon(section: SettingsSectionId) {
	return sectionIcons.get(section) ?? RiSettings3Line;
}

export interface SettingsMenuCardProps {
	sections?: readonly SettingsSectionItem[];
	activeSection?: string;
	onSelectSection: (section: SettingsSectionItem) => void;
}

export function SettingsMenuCard({
	sections = DEFAULT_SETTINGS_SECTIONS,
	activeSection,
	onSelectSection,
}: SettingsMenuCardProps) {
	return (
		<nav aria-label="Settings sections" className="space-y-1.5 px-4 py-5 group-data-[is-peeking=true]/stack-card:px-2">
			{sections.map((section) => {
				const Icon = sectionIcons.get(section.id) ?? RiSettings3Line;
				const active = activeSection === section.id;
				return (
					<Button
						key={section.id}
						variant="ghost"
						size="lg"
						static
						aria-label={section.title}
						aria-current={active || undefined}
						title={section.subtitle}
						onClick={() => onSelectSection(section)}
						className="h-auto min-h-15 w-full justify-start gap-3 rounded-lg px-3 py-2.5 text-start group-data-[is-peeking=true]/stack-card:gap-2 group-data-[is-peeking=true]/stack-card:px-1.5 aria-[current=true]:border-border aria-[current=true]:bg-muted/80"
					>
						<span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
							<Icon aria-hidden="true" className="size-5" />
						</span>
						<span className="grid min-w-0 flex-1 gap-0.5">
							<span className="truncate font-semibold">{section.title}</span>
							<span className="truncate text-xs font-normal text-muted-foreground">{section.subtitle}</span>
						</span>
						<RiArrowRightSLine aria-hidden="true" className={active ? 'text-foreground' : 'text-muted-foreground'} />
					</Button>
				);
			})}
		</nav>
	);
}
