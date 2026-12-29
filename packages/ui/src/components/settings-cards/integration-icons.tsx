'use client';

import {
	RiAmazonFill, RiDiscordFill, RiGithubFill, RiGoogleFill, RiNotionFill,
	RiOpenaiFill, RiSlackFill, RiVimeoFill, RiYoutubeFill, type RemixiconComponentType,
} from '@remixicon/react';

import type { IntegrationProvider } from './types';

const brands = new Map<string, { icon?: RemixiconComponentType; path?: string; colors: string }>([
	['vimeo', { icon: RiVimeoFill, colors: 'bg-sky-500/12 text-sky-700 dark:text-sky-300' }],
	['youtube', { icon: RiYoutubeFill, colors: 'bg-red-500/10 text-red-700 dark:text-red-300' }],
	['stripe', {
		path: 'M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z',
		colors: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
	}],
	['google', { icon: RiGoogleFill, colors: 'bg-blue-500/12 text-blue-700 dark:text-blue-300' }],
	['github', { icon: RiGithubFill, colors: 'bg-muted text-foreground' }],
	['aws-s3', { icon: RiAmazonFill, colors: 'bg-amber-500/14 text-amber-800 dark:text-amber-300' }],
	['openai', { icon: RiOpenaiFill, colors: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300' }],
	['anthropic', {
		path: 'M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z',
		colors: 'bg-orange-500/12 text-orange-800 dark:text-orange-300',
	}],
	['slack', { icon: RiSlackFill, colors: 'bg-fuchsia-500/10 text-fuchsia-800 dark:text-fuchsia-300' }],
	['notion', { icon: RiNotionFill, colors: 'bg-muted text-foreground' }],
	['discord', { icon: RiDiscordFill, colors: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300' }],
]);

export function IntegrationIconBadge({ provider }: { provider: IntegrationProvider }) {
	const brand = brands.get(provider.icon ?? provider.id);
	const Icon = brand?.icon;
	return (
		<span
			aria-hidden="true"
			className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold ${brand?.colors ?? 'bg-muted text-foreground'}`}
		>
			{Icon ? <Icon className="size-5.5" /> : brand?.path ? (
				<svg viewBox="0 0 24 24" fill="currentColor" className="size-5.5"><path d={brand.path} /></svg>
			) : (Array.from(provider.name.trim())[0] || '?').toUpperCase()}
		</span>
	);
}
