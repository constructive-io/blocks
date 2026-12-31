'use client';

import { FileIcon, UploadIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import { Progress } from '../progress';
import { MiddleTruncate } from '../workspace-kit/middle-truncate';
import { fileLabel, fileProjection } from './fields';
import { useImageUrl } from './field-value';
import type { FormValue } from './form-values';
import type { ResourceField, ResourceRow } from './types';

export type FileUpload = {
	choose(file: File): void;
	cancel(): void;
	dismiss(): void;
	pending?: boolean;
	/** The share sent so far, from 0 to 1, when the host reports it. */
	progress?: number;
	error?: string;
};

type FileFieldControlProps = {
	field: ResourceField;
	value: FormValue;
	onChange: (value: FormValue) => void;
	id: string;
	invalid?: boolean;
	describedBy?: string;
	disabled?: boolean;
	upload?: FileUpload;
	/** The record the file belongs to, for its download URL; empty on a new record. */
	row: ResourceRow;
};

/** A file the user picked in this form: its name, and a preview URL for an image. */
type Picked = { file: File; url: string | null };

const ROW = 'flex min-w-0 items-center gap-3 rounded-lg bg-muted/50 p-1.5 pe-2';
const TILE = 'grid size-10 shrink-0 place-items-center rounded-[calc(var(--radius-lg)-6px)]';

function usePicked() {
	const [picked, setPicked] = React.useState<Picked | null>(null);
	React.useEffect(() => () => {
		if (picked?.url) URL.revokeObjectURL(picked.url);
	}, [picked]);
	const pick = React.useCallback((file: File | null, image: boolean) => {
		setPicked(file ? { file, url: image && file.type.startsWith('image/') ? URL.createObjectURL(file) : null } : null);
	}, []);
	return [picked, pick] as const;
}

function Thumbnail({ image, url, onError }: { image: boolean; url: string | null; onError?: () => void }) {
	if (image && url) {
		return <img src={url} alt="" onError={onError} className={cn(TILE, 'object-cover outline -outline-offset-1 outline-black/10 dark:outline-white/10')} />;
	}
	return (
		<span aria-hidden="true" className={cn(TILE, 'bg-card text-muted-foreground shadow-card')}>
			{image ? null : <FileIcon className="size-4" />}
		</span>
	);
}

/**
 * Edits an image or file field: a drop zone with a picker when it is empty, the
 * stored file with Replace and Remove when it is not, and the upload's progress
 * with Cancel while one runs. The real file input stays in the form, so the
 * field's label names it and the keyboard opens the picker.
 */
export function FileFieldControl({ field, value, onChange, id, invalid, describedBy, disabled, upload, row }: FileFieldControlProps) {
	const inputRef = React.useRef<HTMLInputElement>(null);
	const rootRef = React.useRef<HTMLDivElement>(null);
	// Cancel, Dismiss and Remove unmount the button that had focus; the next render hands it to the control that replaced it.
	const refocus = React.useRef(false);
	React.useEffect(() => {
		if (!refocus.current) return;
		refocus.current = false;
		rootRef.current?.querySelector<HTMLElement>('input:not([tabindex="-1"]), button')?.focus();
	});
	const [dragging, setDragging] = React.useState(false);
	const [rejected, setRejected] = React.useState('');
	const image = field.input === 'image';
	const [picked, pick] = usePicked();
	const stored = fileProjection(value);
	// The tile is 40px square and crops the image.
	const { url: storedUrl, onError: onStoredError } = useImageUrl(field, stored, row, 40, true);
	const canChoose = Boolean(upload) && !disabled && !upload?.pending;
	const canRemove = !disabled && !field.required && !upload?.pending;
	const errorId = `${id}-upload-error`;
	const noun = image ? 'image' : 'file';

	const choose = (file: File) => {
		setRejected('');
		pick(file, image);
		upload?.choose(file);
	};
	const browse = () => inputRef.current?.click();

	const input = (
		<input
			ref={inputRef}
			id={id}
			type="file"
			accept={image ? 'image/*' : undefined}
			className="sr-only"
			tabIndex={stored || upload?.pending || upload?.error ? -1 : undefined}
			disabled={!canChoose}
			aria-invalid={invalid || Boolean(upload?.error) || undefined}
			aria-describedby={[describedBy, (upload?.error || rejected) && errorId].filter(Boolean).join(' ') || undefined}
			onChange={(event) => {
				const chosen = event.currentTarget.files?.[0];
				event.currentTarget.value = '';
				if (chosen) choose(chosen);
			}}
		/>
	);

	const drop = {
		onDragOver: (event: React.DragEvent) => {
			if (!canChoose) return;
			event.preventDefault();
			setDragging(true);
		},
		onDragLeave: (event: React.DragEvent) => {
			if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
		},
		onDrop: (event: React.DragEvent) => {
			if (!canChoose) return;
			event.preventDefault();
			setDragging(false);
			const file = event.dataTransfer.files[0];
			if (!file) return;
			if (image && !file.type.startsWith('image/')) {
				setRejected('That file is not an image. Drop an image, such as a PNG or JPEG.');
				return;
			}
			choose(file);
		},
	};

	const message = upload?.error || rejected;
	const alert = message ? (
		<p id={errorId} role="alert" className="text-xs text-destructive [overflow-wrap:anywhere]">
			{message}
		</p>
	) : null;

	// The file being sent, or the one that failed: the user's own pick, not the stored one.
	if (picked && (upload?.pending || upload?.error)) {
		const name = picked.file.name;
		return (
			<div ref={rootRef} className="flex flex-col gap-1.5">
				<div className={ROW}>
					<Thumbnail image={image} url={picked.url} />
					<div className="flex min-w-0 flex-1 flex-col gap-1.5">
						<MiddleTruncate text={name} className="text-[0.8125rem] font-medium" />
						{upload.pending ? (
							<Progress
								aria-label={`Uploading ${name}`}
								value={upload.progress === undefined ? null : Math.round(upload.progress * 100)}
								className="h-1"
							/>
						) : null}
					</div>
					{upload.pending ? (
						<Button type="button" size="xs" variant="ghost" aria-label="Cancel upload" onClick={() => {
							refocus.current = true;
							pick(null, image);
							upload.cancel();
						}}>
							Cancel
						</Button>
					) : (
						<span className="flex shrink-0 gap-1">
							<Button type="button" size="xs" variant="outline" onClick={() => choose(picked.file)}>
								Try again
							</Button>
							<Button type="button" size="xs" variant="ghost" onClick={() => {
								refocus.current = true;
								pick(null, image);
								upload.dismiss();
							}}>
								Dismiss
							</Button>
						</span>
					)}
				</div>
				{alert}
				{input}
			</div>
		);
	}

	if (stored) {
		const name = fileLabel(stored, field.label);
		return (
			<div ref={rootRef} className="flex flex-col gap-1.5" {...drop}>
				<div className={cn(ROW, dragging && 'bg-primary/[0.06] ring-1 ring-primary/40')}>
					<Thumbnail image={image} url={storedUrl ?? picked?.url ?? null} onError={onStoredError} />
					<MiddleTruncate text={name} className="min-w-0 flex-1 text-[0.8125rem] font-medium" />
					{canChoose || canRemove ? (
						<span className="flex shrink-0 gap-1">
							{canChoose ? (
								<Button type="button" size="xs" variant="outline" aria-label={`Replace ${name}`} onClick={browse}>
									Replace
								</Button>
							) : null}
							{canRemove ? (
								<Button type="button" size="xs" variant="ghost" aria-label={`Remove ${name}`} onClick={() => {
									refocus.current = true;
									pick(null, image);
									onChange('');
								}}>
									Remove
								</Button>
							) : null}
						</span>
					) : null}
				</div>
				{alert}
				{input}
			</div>
		);
	}

	if (!upload) {
		return <p className="text-[0.8125rem] text-muted-foreground">{field.readOnly ? 'Not set' : 'Uploads are unavailable for this field.'}</p>;
	}

	return (
		<div ref={rootRef} className="flex flex-col gap-1.5">
			<label
				htmlFor={id}
				{...drop}
				data-dragging={dragging || undefined}
				data-disabled={!canChoose || undefined}
				className={cn(
					'flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-input bg-muted/40 p-1.5 pe-3 hover:bg-muted/70',
					'has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50',
					'data-dragging:border-primary/60 data-dragging:bg-primary/[0.06]',
					'data-disabled:cursor-not-allowed data-disabled:opacity-64',
					(invalid || message) && 'border-destructive/60',
				)}
			>
				<span aria-hidden="true" className={cn(TILE, 'bg-card text-muted-foreground shadow-card')}>
					<UploadIcon className="size-4" />
				</span>
				<span className="min-w-0 text-[0.8125rem]">
					<span className="font-medium text-foreground">{dragging ? `Drop the ${noun}` : `Choose ${image ? 'an image' : 'a file'}`}</span>
					{dragging ? null : <span className="text-muted-foreground"> or drop it here</span>}
				</span>
				{input}
			</label>
			{alert}
		</div>
	);
}
