'use client';

import { useEffect, useState } from 'react';
import {
	getCachedIconDataUri,
	getIcon,
	loadIconDataUri,
} from '@constructive-io/integration-icons/browser';

import type { IntegrationProvider } from './types';

const DARK_MONO_COLOR = '#ffffff';

const LEGACY_ICON_SLUGS: Record<string, string> = {
	'aws-s3': 'amazon-s3',
	apns: 'apple-apns',
	'digitalocean-spaces': 'digitalocean',
	'firebase-cloud-messaging': 'firebase',
	'vertex-ai': 'google-vertex-ai',
	'azure-openai': 'azure',
	'vercel-ai-gateway': 'vercel',
	'openstreetmap-nominatim': 'openstreetmap',
	'google-tag-manager': 'google',
	'google-search-console': 'google',
};

function GoogleFontsLogo({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 24 24" fill="#4285F4" className={className}>
			<path d="M4 2.8A3.6 3.6 0 1 0 4 10a3.6 3.6 0 0 0 0-7.2zm7.6 0v18.4h7.2a5.2 5.2 0 1 1 0-10.4 4 4 0 1 1 0-8zm7.2 0v8a4 4 0 1 0 0-8zm0 8v10.4A5.2 5.2 0 0 0 24 16a5.2 5.2 0 0 0-5.2-5.2zm-7.7-7.206L0 21.199h8.8l2.3-3.64Z" />
		</svg>
	);
}

function resolveSlug(provider: IntegrationProvider): string {
	const raw = provider.icon ?? provider.id;
	return LEGACY_ICON_SLUGS[raw] ?? raw;
}

type LoadedUris = {
	slug: string;
	color?: string;
	darkMono?: string;
};

function readCachedUris(slug: string, needsDarkMono: boolean): LoadedUris {
	return {
		slug,
		color: getCachedIconDataUri(slug, { variant: 'color' }),
		darkMono: needsDarkMono
			? getCachedIconDataUri(slug, { variant: 'mono', monoColor: DARK_MONO_COLOR })
			: undefined,
	};
}

export function IntegrationIconBadge({
	provider,
	size = 'default',
	bare = false,
}: {
	provider: IntegrationProvider;
	size?: 'default' | 'lg';
	bare?: boolean;
}) {
	const slug = resolveSlug(provider);
	const iconDef = getIcon(slug);
	const needsDarkMono = Boolean(iconDef?.darkMono);

	const [loaded, setLoaded] = useState<LoadedUris>(() =>
		iconDef ? readCachedUris(slug, needsDarkMono) : { slug },
	);

	const current = loaded.slug === slug ? loaded : (iconDef ? readCachedUris(slug, needsDarkMono) : { slug });

	useEffect(() => {
		if (!iconDef) return;
		const cached = readCachedUris(slug, needsDarkMono);
		if (cached.color && (!needsDarkMono || cached.darkMono)) {
			setLoaded(cached);
			return;
		}
		let cancelled = false;
		Promise.all([
			loadIconDataUri(slug, { variant: 'color' }),
			needsDarkMono
				? loadIconDataUri(slug, { variant: 'mono', monoColor: DARK_MONO_COLOR })
				: Promise.resolve(undefined),
		]).then(([color, darkMono]) => {
			if (cancelled) return;
			setLoaded({ slug, color, darkMono });
		});
		return () => {
			cancelled = true;
		};
	}, [iconDef, slug, needsDarkMono]);

	const frameClassName = bare
		? 'text-sm'
		: size === 'lg'
			? 'size-12 rounded-xl border border-border bg-card shadow-xs text-base'
			: 'size-10 rounded-lg border border-border/60 bg-muted/40 text-sm';
	const glyphClassName = size === 'lg' ? 'size-6.5 object-contain opacity-100' : 'size-5.5 object-contain opacity-100';
	const fallbackInitial = (Array.from(provider.name.trim())[0] || '?').toUpperCase();

	return (
		<span
			aria-hidden="true"
			className={`flex shrink-0 items-center justify-center font-bold text-foreground ${frameClassName}`}
		>
			{slug === 'google-fonts' ? (
				<GoogleFontsLogo className={glyphClassName} />
			) : current.color ? (
				needsDarkMono && current.darkMono ? (
					<>
						<img src={current.color} alt="" decoding="async" className={`${glyphClassName} dark:hidden`} />
						<img src={current.darkMono} alt="" decoding="async" className={`${glyphClassName} hidden dark:block`} />
					</>
				) : (
					<img src={current.color} alt="" decoding="async" className={glyphClassName} />
				)
			) : (
				<span className="text-muted-foreground">{fallbackInitial}</span>
			)}
		</span>
	);
}
