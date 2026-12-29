'use client';

import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Eye, Image, Plus, Upload, X } from 'lucide-react';

import type { ColumnModel, TableModel } from '@constructive-io/data';
import { Button } from '@constructive-io/ui/button';

import { FileThumbnail } from '../cell-model/views/image-view';
import { useSheetsContext } from '../context/sheets-context';
import { useColumnMediaResolver } from '../hooks/use-sheets-upload';
import { pendingWriteKey, usePendingFileWrite } from '../uploads/pending-file-writes';
import { fileLabel, formatFileSize, storedFilesOf, type StoredFile } from '../utils/file.utils';

export function RecordMediaField({
	column, table, recordId, label, value, multiple, readOnly, saving, emptyText, actionRef, describedBy, onOpen, pickerAction, onRemove,
}: {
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
	onOpen: () => void;
	pickerAction?: React.ReactNode;
	onRemove: (next: unknown) => void;
}) {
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

	function removeButton(file: StoredFile, index: number) {
		if (readOnly) return null;
		const name = fileLabel(file);
		const remove = () => onRemove(multiple ? raw.filter((_, i) => i !== index) : null);
		return (
			<Button
				type='button'
				variant='outline'
				size={multiple ? 'icon-xs' : 'icon-sm'}
				className={multiple ? 'absolute end-1 top-1' : undefined}
				aria-label={`Remove ${name}`}
				title={`Remove ${name}`}
				disabled={busy}
				onClick={remove}
			>
				<X aria-hidden />
			</Button>
		);
	}

	const actionLabel = readOnly ? `View ${label}` : multiple ? `Add to ${label}` : `Upload ${label}`;
	const action = (
		<Button
			ref={actionRef}
			type='button'
			variant='outline'
			size='icon-sm'
			aria-label={actionLabel}
			title={actionLabel}
			aria-describedby={describedBy}
			disabled={busy}
			onClick={onOpen}
		>
			{readOnly ? <Eye aria-hidden /> : multiple ? <Plus aria-hidden /> : <Upload aria-hidden />}
		</Button>
	);

	if (!multiple) {
		const entry = entries[0];
		return (
			<div className='bg-muted/25 border-border/60 flex min-w-0 flex-wrap items-center gap-3 rounded-lg border p-2.5'>
				{entry ? (
					<>
						<FileThumbnail file={entry.file} kind={kind} media={media} className='size-20 rounded-md border' alt={fileLabel(entry.file)} />
						<div className='min-w-0 flex-1'>
							<p className='truncate text-sm font-medium' title={fileLabel(entry.file)}>{fileLabel(entry.file)}</p>
							{entry.file.size !== null ? (
								<p className='text-muted-foreground text-xs tabular-nums'>{formatFileSize(entry.file.size)}</p>
							) : null}
						</div>
					</>
				) : (
					<p className='text-muted-foreground flex flex-1 items-center gap-2 text-sm'>
						{kind === 'image' ? <Image aria-hidden className='size-4' /> : null}
						{emptyText}
					</p>
				)}
				<div className='flex shrink-0 items-center gap-1'>
					{action}
					{pickerAction}
					{entry ? removeButton(entry.file, entry.index) : null}
				</div>
			</div>
		);
	}

	return (
		<div className='bg-muted/25 border-border/60 flex min-w-0 flex-col gap-2 rounded-lg border p-2.5'>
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
					{action}
					{pickerAction}
				</div>
			</div>
			{entries.length ? (
				<ul ref={strip} aria-label={label} className='flex min-w-0 gap-2 overflow-x-auto rounded-md p-1'>
					{entries.map(({ file, index }) => {
						const name = fileLabel(file);
						return (
							<li key={`${file.id ?? file.key ?? name}-${index}`} className='relative w-20 shrink-0'>
								<FileThumbnail file={file} kind={kind} media={media} className='size-20 rounded-md border' alt={name} />
								<p className='text-muted-foreground mt-1 truncate text-xs' title={name}>{name}</p>
								{removeButton(file, index)}
							</li>
						);
					})}
				</ul>
			) : null}
		</div>
	);
}
