'use client';

import { useRef } from 'react';
import { RiFolderOpenLine, RiImageLine, RiUpload2Line } from '@remixicon/react';

import { Button } from '../button';
import { Input } from '../input';
import { Textarea } from '../textarea';
import type { CardInjectedProps } from '../stack/stack.types';

import { SettingsError, SettingsField, useSettingsAction } from './settings-card-parts';
import type { SettingsActionResult, SiteProfileValue } from './types';

export interface SiteProfileCardProps {
	value: SiteProfileValue;
	onChange?: (value: SiteProfileValue) => void;
	onUploadPhoto?: (file: File) => SettingsActionResult;
	onOpenFilePicker?: (card?: CardInjectedProps['card']) => void;
	card?: CardInjectedProps['card'];
}

export function SiteProfileCard({ value, onChange, onUploadPhoto, onOpenFilePicker, card }: SiteProfileCardProps) {
	const fileInput = useRef<HTMLInputElement>(null);
	const { pending, error, saved, run } = useSettingsAction();

	return (
		<div className="grid gap-6 p-5 sm:p-6">
			<SettingsField label="Site name">
				{(id) => <Input id={id} size="lg" value={value.name} disabled={!onChange} onChange={(event) => onChange?.({ ...value, name: event.currentTarget.value })} />}
			</SettingsField>
			<SettingsField label="Site description">
				{(id) => <Textarea id={id} rows={4} value={value.description} disabled={!onChange} onChange={(event) => onChange?.({ ...value, description: event.currentTarget.value })} />}
			</SettingsField>
			<section className="grid gap-3 rounded-xl border bg-muted/30 p-4">
				<h3 className="text-sm font-semibold">Website profile image</h3>
				<div className="flex flex-wrap items-center gap-4">
					<div className="flex size-18 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-background">
						{value.imageUrl
							? <img src={value.imageUrl} alt="Website profile" className="size-full object-cover" />
							: <RiImageLine aria-hidden="true" className="size-6 text-muted-foreground" />}
					</div>
					<div className="flex flex-wrap gap-2">
						<input
							ref={fileInput}
							type="file"
							accept="image/*"
							hidden
							onChange={(event) => {
								const file = event.currentTarget.files?.[0];
								event.currentTarget.value = '';
								if (file && onUploadPhoto) void run(() => onUploadPhoto(file), 'Could not upload the profile image.');
							}}
						/>
						<Button size="lg" variant="outline" disabled={pending || !onUploadPhoto} onClick={() => fileInput.current?.click()}>
							<RiUpload2Line aria-hidden="true" /> Upload Photo
						</Button>
						<Button size="icon-lg" variant="outline" aria-label="Open file picker" disabled={pending || !onOpenFilePicker} onClick={() => onOpenFilePicker?.(card)}>
							<RiFolderOpenLine aria-hidden="true" />
						</Button>
					</div>
				</div>
				<SettingsError message={error} />
				{saved && <p role="status" className="text-sm text-muted-foreground">Photo uploaded.</p>}
			</section>
		</div>
	);
}
