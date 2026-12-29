'use client';

import { User } from 'lucide-react';
import * as React from 'react';

import { initials as computeInitials } from '../lib/initials';
import { cn } from '../lib/utils';
import { Avatar, AvatarFallback } from './avatar';

export type UserAvatarSize = 'xs' | 'sm' | 'md' | 'lg';

const AVATAR_SIZE_CLASSES: Record<UserAvatarSize, string> = {
	xs: 'size-5',
	sm: 'size-6',
	md: 'size-8',
	lg: 'size-10',
};

const TEXT_SIZE_CLASSES: Record<UserAvatarSize, { name: string; subtitle: string; gap: string }> = {
	xs: { name: 'text-xs leading-tight', subtitle: 'text-[11px] leading-tight', gap: 'gap-1.5' },
	sm: { name: 'text-xs leading-tight', subtitle: 'text-[11px] leading-tight', gap: 'gap-2' },
	md: { name: 'text-sm leading-tight', subtitle: 'text-xs leading-tight', gap: 'gap-2.5' },
	lg: { name: 'text-sm leading-snug', subtitle: 'text-xs leading-snug', gap: 'gap-3' },
};

export interface UserAvatarProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
	/** Display name of the user. Used for alt text, initials fallback, and the visible label when `showName` is true. */
	name?: string | null;
	/** Optional subtitle (e.g. handle, email, role). Shown beneath the display name when `showSubtitle` is true. */
	subtitle?: string | null;
	/** Resolved image URL for the circular avatar. */
	avatarUrl?: string | null;
	/** Explicit initials override (e.g. `"AL"`). Defaults to `initials(name ?? subtitle)`. */
	initials?: string | null;
	/** Avatar circle size. Default `'md'`. */
	size?: UserAvatarSize;
	/** Render the display name beside the avatar. Default `true`. */
	showName?: boolean;
	/** Render the subtitle beneath the display name. Default `false`. */
	showSubtitle?: boolean;
	/** Subtle loading state while profile data is being fetched. */
	loading?: boolean;
	/** Accessible label override when rendered avatar-only (`showName={false}`). */
	label?: string;
}

/**
 * Pure read-only user avatar and badge primitive. Renders a circular profile
 * photo with locale-safe initials fallback, optional display name, and optional
 * subtitle (handle or email). Zero data or SDK coupling.
 */
export function UserAvatar({
	name,
	subtitle,
	avatarUrl,
	initials: explicitInitials,
	size = 'md',
	showName = true,
	showSubtitle = false,
	loading = false,
	label,
	className,
	...props
}: UserAvatarProps) {
	const [imageError, setImageError] = React.useState(false);

	React.useEffect(() => {
		setImageError(false);
	}, [avatarUrl]);

	const cleanName = name?.trim() || undefined;
	const cleanSubtitle = subtitle?.trim() || undefined;
	const cleanAvatarUrl = avatarUrl?.trim() || undefined;
	const showImage = Boolean(cleanAvatarUrl && !imageError);

	const fallbackLetters =
		explicitInitials?.trim() ||
		computeInitials(cleanName ?? cleanSubtitle) ||
		null;

	const textClasses = TEXT_SIZE_CLASSES[size];
	const accessibleLabel = label ?? cleanName ?? cleanSubtitle;
	const renderText = showName || (showSubtitle && Boolean(cleanSubtitle));

	return (
		<span
			data-slot="user-avatar"
			data-size={size}
			data-loading={loading ? 'true' : undefined}
			aria-label={!renderText && accessibleLabel ? accessibleLabel : undefined}
			title={!renderText && accessibleLabel ? accessibleLabel : props.title}
			className={cn(
				'inline-flex min-w-0 max-w-full items-center align-middle',
				renderText && textClasses.gap,
				className,
			)}
			{...props}
		>
			<Avatar
				className={cn(
					AVATAR_SIZE_CLASSES[size],
					loading && 'animate-pulse',
				)}
			>
				{showImage ? (
					<img
						data-slot="user-avatar-image"
						src={cleanAvatarUrl}
						alt={cleanName ? `${cleanName} avatar` : 'User avatar'}
						onError={() => setImageError(true)}
						className="aspect-square size-full object-cover"
					/>
				) : (
					<AvatarFallback
						aria-hidden="true"
						className="font-medium text-foreground/80"
					>
						{fallbackLetters ?? <User className="size-[45%] text-muted-foreground" aria-hidden="true" />}
					</AvatarFallback>
				)}
			</Avatar>
			{renderText ? (
				<span className="flex min-w-0 flex-col">
					{showName ? (
						<span
							data-slot="user-avatar-name"
							className={cn(
								'truncate font-medium text-foreground',
								textClasses.name,
								loading && !cleanName && 'text-muted-foreground',
							)}
						>
							{cleanName ?? cleanSubtitle ?? ''}
						</span>
					) : null}
					{showSubtitle && cleanSubtitle && cleanSubtitle !== cleanName ? (
						<span
							data-slot="user-avatar-subtitle"
							className={cn('truncate text-muted-foreground', textClasses.subtitle)}
						>
							{cleanSubtitle}
						</span>
					) : null}
				</span>
			) : null}
		</span>
	);
}
