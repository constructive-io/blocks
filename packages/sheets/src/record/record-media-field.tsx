'use client';

import { useRef } from 'react';
import {
	Camera,
	ChevronLeft,
	ChevronRight,
	Eye,
	FileText,
	Image,
	Maximize2,
	Plus,
	RefreshCw,
	Upload,
	Video,
	X,
} from 'lucide-react';

import type { ColumnModel, TableModel } from '@constructive-io/data';
import { Button } from '@constructive-io/ui/button';
import { FileTypeIcon } from '@constructive-io/ui/storage';

import { FileThumbnail } from '../cell-model/views/image-view';
import { useSheetsContext } from '../context/sheets-context';
import { useColumnMediaResolver } from '../hooks/use-sheets-upload';
import { pendingWriteKey, usePendingFileWrite } from '../uploads/pending-file-writes';
import { cn } from '../utils/cn';
import { fileLabel, formatFileSize, isImageFile, isVideoLink, storedFilesOf, type StoredFile } from '../utils/file.utils';
import type { RecordMediaVariant } from './record-display-options';

export type { RecordMediaVariant } from './record-display-options';

export interface RecordMediaFieldProps {
	column: ColumnModel;
	table: TableModel;
	recordId: string;
	label: string;
	value: unknown;
	multiple: boolean;
	readOnly: boolean;
	saving: boolean;
	emptyText: string;
	actionRef: React.Ref<HTMLButtonElement>;
	describedBy?: string;
	/** Layout variant for single-image / Avatar fields (`'banner' | 'square' | 'circle'`). Default: `'square'`. */
	variant?: RecordMediaVariant;
	onOpen: () => void;
	onChooseFile?: () => void;
	pickerAction?: React.ReactNode;
	/** Open the stacked External Link card pre-focused on video links. */
	onOpenVideoLink?: () => void;
	onRemove: (next: unknown) => void;
}

const OVERLAY_ICON_BUTTON =
	'size-7 rounded-md border-0 bg-black/45 text-white shadow-none backdrop-blur-xs hover:bg-black/65 hover:text-white';
const GHOST_ICON_BUTTON = 'text-muted-foreground hover:text-foreground';

export function RecordMediaField({
	column,
	table,
	recordId,
	label,
	value,
	multiple,
	readOnly,
	saving,
	emptyText,
	actionRef,
	describedBy,
	variant = 'square',
	onOpen,
	onChooseFile,
	pickerAction,
	onOpenVideoLink,
	onRemove,
}: RecordMediaFieldProps) {
	const media = useColumnMediaResolver(table, column);
	const { scopeKey } = useSheetsContext();
	const pending = usePendingFileWrite(scopeKey, pendingWriteKey(table.key, recordId, column.name));
	const busy = saving || pending?.status === 'processing';
	const strip = useRef<HTMLUListElement>(null);
	const kind = column.value.file?.kind ?? 'upload';
	const raw = Array.isArray(value) ? value : [value];
	const entries = raw.flatMap((item, index) => storedFilesOf(item).map((file) => ({ file, index })));

	function scroll(direction: -1 | 1) {
		const list = strip.current;
		if (list) list.scrollBy({ left: direction * Math.max(88, list.clientWidth * 0.75) });
	}

	function removeButton(file: StoredFile, index: number, style: 'ghost' | 'overlay' | 'gallery' = 'ghost') {
		if (readOnly) return null;
		const name = fileLabel(file);
		const remove = () => onRemove(multiple ? raw.filter((_, i) => i !== index) : null);
		return (
			<Button
				type='button'
				variant={style === 'ghost' ? 'ghost' : 'outline'}
				size={style === 'gallery' ? 'icon-xs' : 'icon-sm'}
				className={cn(
					style === 'ghost' && GHOST_ICON_BUTTON,
					style === 'overlay' && OVERLAY_ICON_BUTTON,
					style === 'gallery' && 'absolute end-1 top-1 size-5 rounded-md border-0 bg-black/55 text-white opacity-0 transition-opacity group-hover/thumb:opacity-100 focus-visible:opacity-100 hover:bg-black/75 hover:text-white',
				)}
				aria-label={`Remove ${name}`}
				title={`Remove ${name}`}
				disabled={busy}
				onClick={remove}
			>
				<X aria-hidden className={style === 'gallery' ? 'size-3' : undefined} />
			</Button>
		);
	}

	const actionLabel = readOnly ? `View ${label}` : multiple ? `Add to ${label}` : `Upload ${label}`;
	function renderActionButton(style: 'ghost' | 'overlay' | 'outline' = 'ghost') {
		return (
			<Button
				ref={actionRef}
				type='button'
				variant={style === 'outline' ? 'outline' : 'ghost'}
				size={multiple ? 'icon-xs' : 'icon-sm'}
				className={cn(style === 'ghost' && GHOST_ICON_BUTTON, style === 'overlay' && OVERLAY_ICON_BUTTON)}
				aria-label={actionLabel}
				title={actionLabel}
				aria-describedby={describedBy}
				disabled={busy}
				onClick={onOpen}
			>
				{readOnly ? <Eye aria-hidden /> : multiple ? <Plus aria-hidden /> : <Upload aria-hidden />}
			</Button>
		);
	}

	const videoLinkButton = !readOnly && onOpenVideoLink ? (
		<Button
			type='button'
			variant={multiple ? 'outline' : 'ghost'}
			size={multiple ? 'icon-xs' : 'icon-sm'}
			className={!multiple ? GHOST_ICON_BUTTON : undefined}
			aria-label={`Add video link to ${label}`}
			title='Add video link'
			disabled={busy}
			onClick={onOpenVideoLink}
		>
			<Video aria-hidden />
		</Button>
	) : null;

	// Single file (Avatar / Image OR Document)
	if (!multiple) {
		const entry = entries[0];
		const isImageField = kind === 'image' || (entry ? isImageFile(entry.file, kind) : false);

		// Single-row Document card (PDF / general upload / video)
		if (!isImageField) {
			const isPdf = entry?.file.mime?.toLowerCase() === 'application/pdf' || entry?.file.filename?.toLowerCase().endsWith('.pdf');
			const isVideo = entry ? isVideoLink(entry.file) : false;
			return (
				<div
					data-slot='record-document-field'
					className='flex min-w-0 items-center gap-3 rounded-xl border border-border/60 bg-card/60 px-2.5 py-2'
				>
					{entry ? (
						<>
							{isVideo ? (
								<FileThumbnail file={entry.file} kind={kind} media={media} className='size-12 rounded-xl border border-border/60' alt={fileLabel(entry.file)} />
							) : (
								<span
									className='flex size-12 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-muted/40'
									aria-hidden='true'
								>
									{isPdf ? (
										<FileText className='size-6 text-red-500 dark:text-red-400' />
									) : (
										<FileTypeIcon mimeType={entry.file.mime} className='size-6' />
									)}
								</span>
							)}
							<div className='min-w-0 flex-1'>
								<p className='truncate text-sm font-medium' title={fileLabel(entry.file)}>{fileLabel(entry.file)}</p>
								{entry.file.size !== null ? (
									<p className='text-muted-foreground text-xs tabular-nums'>{formatFileSize(entry.file.size)}</p>
								) : null}
							</div>
						</>
					) : (
						<p className='text-muted-foreground flex flex-1 items-center gap-2 px-1 text-sm'>
							<FileText aria-hidden className='size-4 opacity-70' />
							{emptyText}
						</p>
					)}
					<div className='flex shrink-0 items-center gap-0.5'>
						{renderActionButton('ghost')}
						{pickerAction}
						{videoLinkButton}
						{entry ? removeButton(entry.file, entry.index, 'ghost') : null}
					</div>
				</div>
			);
		}

		// Avatar / Single-Image Variant 1: `'banner'` (full-bleed rounded landscape banner with bottom dark scrim)
		if (variant === 'banner') {
			return (
				<div
					data-slot='record-media-field'
					data-media-variant='banner'
					className='group/banner relative h-32 w-full overflow-hidden rounded-xl border border-border/60 bg-muted/30'
				>
					{entry ? (
						<>
							<FileThumbnail
								file={entry.file}
								kind={kind}
								media={media}
								className='size-full rounded-none border-0'
								alt={fileLabel(entry.file)}
							/>
							<div
								aria-hidden='true'
								className='pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 via-black/30 to-transparent'
							/>
							<div className='absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-3 py-2'>
								<p className='truncate text-xs font-medium text-white drop-shadow-xs' title={fileLabel(entry.file)}>
									{fileLabel(entry.file)}
								</p>
								<div className='flex shrink-0 items-center gap-1 [&_button]:border-0 [&_button]:bg-black/45 [&_button]:text-white [&_button]:shadow-none [&_button]:backdrop-blur-xs [&_button]:hover:bg-black/65 [&_button]:hover:text-white'>
									{renderActionButton('overlay')}
									{pickerAction}
									{removeButton(entry.file, entry.index, 'overlay')}
								</div>
							</div>
						</>
					) : (
						<div className='flex size-full items-center justify-between gap-3 px-3.5'>
							<p className='text-muted-foreground flex items-center gap-2 text-sm'>
								<Image aria-hidden className='size-4' />
								{emptyText}
							</p>
							<div className='flex shrink-0 items-center gap-1'>
								{renderActionButton('outline')}
								{pickerAction}
							</div>
						</div>
					)}
				</div>
			);
		}

		// Avatar / Single-Image Variant 2: `'square'` (compact rounded square thumbnail with expand/replace corner icons + filename/size beside it)
		if (variant === 'square') {
			return (
				<div
					data-slot='record-media-field'
					data-media-variant='square'
					className='flex min-w-0 items-center gap-3.5 py-0.5'
				>
					{entry ? (
						<>
							<div className='group/square relative size-20 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted/30'>
								<FileThumbnail
									file={entry.file}
									kind={kind}
									media={media}
									className='size-full rounded-none border-0'
									alt={fileLabel(entry.file)}
								/>
								<div
									aria-hidden='true'
									className='pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-black/65 to-transparent'
								/>
								<button
									type='button'
									aria-label={`Expand ${fileLabel(entry.file)}`}
									title='Preview / edit'
									disabled={busy}
									onClick={onOpen}
									className='absolute bottom-1.5 left-1.5 flex size-6 items-center justify-center rounded-md bg-black/50 text-white backdrop-blur-xs transition-colors hover:bg-black/75'
								>
									<Maximize2 className='size-3.5' aria-hidden='true' />
								</button>
								{!readOnly ? (
									<button
										type='button'
										aria-label={`Replace ${label}`}
										title='Replace'
										disabled={busy}
										onClick={onChooseFile ?? onOpen}
										className='absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-md bg-black/50 text-white backdrop-blur-xs transition-colors hover:bg-black/75'
									>
										<RefreshCw className='size-3.5' aria-hidden='true' />
									</button>
								) : null}
							</div>
							<div className='min-w-0 flex-1'>
								<p className='truncate text-sm font-medium' title={fileLabel(entry.file)}>{fileLabel(entry.file)}</p>
								{entry.file.size !== null ? (
									<p className='text-muted-foreground text-xs tabular-nums'>{formatFileSize(entry.file.size)}</p>
								) : null}
							</div>
						</>
					) : (
						<p className='text-muted-foreground flex flex-1 items-center gap-2 text-sm'>
							<Image aria-hidden className='size-4' />
							{emptyText}
						</p>
					)}
					<div className='flex shrink-0 items-center gap-0.5'>
						{renderActionButton('ghost')}
						{pickerAction}
						{entry ? removeButton(entry.file, entry.index, 'ghost') : null}
					</div>
				</div>
			);
		}

		// Avatar / Single-Image Variant 3: `'circle'` (circular avatar with camera badge, filename/size, and right-aligned Upload/Pick/Clear icons)
		return (
			<div
				data-slot='record-media-field'
				data-media-variant='circle'
				className='flex min-w-0 items-center gap-3.5 py-0.5'
			>
				{entry ? (
					<>
						<div className='relative size-16 shrink-0'>
							<FileThumbnail
								file={entry.file}
								kind={kind}
								media={media}
								className='size-16 rounded-full border border-border/60'
								alt={fileLabel(entry.file)}
							/>
							{!readOnly ? (
								<button
									type='button'
									aria-label={`Change ${label}`}
									title={`Change ${label}`}
									disabled={busy}
									onClick={onOpen}
									className='bg-foreground text-background ring-background absolute right-0 bottom-0 flex size-6 items-center justify-center rounded-full shadow-sm ring-2 transition-transform hover:scale-105'
								>
									<Camera className='size-3.5' aria-hidden='true' />
								</button>
							) : null}
						</div>
						<div className='min-w-0 flex-1'>
							<p className='truncate text-sm font-medium' title={fileLabel(entry.file)}>{fileLabel(entry.file)}</p>
							{entry.file.size !== null ? (
								<p className='text-muted-foreground text-xs tabular-nums'>{formatFileSize(entry.file.size)}</p>
							) : null}
						</div>
					</>
				) : (
					<p className='text-muted-foreground flex flex-1 items-center gap-2 text-sm'>
						<Image aria-hidden className='size-4' />
						{emptyText}
					</p>
				)}
				<div className='flex shrink-0 items-center gap-0.5'>
					{renderActionButton('ghost')}
					{pickerAction}
					{entry ? removeButton(entry.file, entry.index, 'ghost') : null}
				</div>
			</div>
		);
	}

	// Gallery / multi-file strip (`< > + Folder` + Add video link + hover expand icon)
	return (
		<div data-slot='record-gallery-field' className='flex min-w-0 flex-col gap-2'>
			<div className='flex items-center justify-between gap-2'>
				<span className='text-muted-foreground text-xs tabular-nums'>
					{entries.length ? `${entries.length} ${entries.length === 1 ? 'file' : 'files'}` : emptyText}
				</span>
				<div className='flex items-center gap-1'>
					{entries.length > 1 ? (
						<>
							<Button type='button' size='icon-xs' variant='outline' aria-label={`Scroll ${label} left`} onClick={() => scroll(-1)}>
								<ChevronLeft aria-hidden />
							</Button>
							<Button type='button' size='icon-xs' variant='outline' aria-label={`Scroll ${label} right`} onClick={() => scroll(1)}>
								<ChevronRight aria-hidden />
							</Button>
						</>
					) : null}
					{renderActionButton('outline')}
					{pickerAction}
					{videoLinkButton}
				</div>
			</div>
			{entries.length ? (
				<ul ref={strip} aria-label={label} className='flex min-w-0 gap-2 overflow-x-auto pb-0.5'>
					{entries.map(({ file, index }) => {
						const name = fileLabel(file);
						return (
							<li key={`${file.id ?? file.key ?? name}-${index}`} className='group/thumb relative w-[4.75rem] shrink-0'>
								<div className='relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border/60 bg-muted/30'>
									<FileThumbnail file={file} kind={kind} media={media} className='size-full rounded-none border-0' alt={name} />
									<button
										type='button'
										aria-label={`Inspect ${name}`}
										title={name}
										disabled={busy}
										onClick={onOpen}
										className='absolute start-1 top-1 flex size-5 items-center justify-center rounded-md bg-black/55 text-white opacity-0 transition-opacity group-hover/thumb:opacity-100 focus-visible:opacity-100 hover:bg-black/75'
									>
										<Maximize2 className='size-3' aria-hidden='true' />
									</button>
									{removeButton(file, index, 'gallery')}
								</div>
							</li>
						);
					})}
				</ul>
			) : null}
		</div>
	);
}
