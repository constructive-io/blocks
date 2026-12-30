'use client';

import { TableKit } from '@tiptap/extension-table';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
	Bold,
	Code,
	Code2,
	FileCode2,
	FolderOpen,
	ImagePlus,
	Italic,
	Link as LinkIcon,
	List,
	ListOrdered,
	ListTodo,
	Loader2,
	Quote,
	Redo2,
	RemoveFormatting,
	Strikethrough,
	Table as TableIcon,
	Underline as UnderlineIcon,
	Undo2,
	Unlink,
	Upload,
} from 'lucide-react';
import {
	type ChangeEvent,
	type ComponentType,
	type MouseEvent,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import {
	isStorageImageUri,
	parseStorageImageUri,
	resolveImageSelectionUri,
	safeImageUrl,
	type MarkdownImageMetadataMap,
	type MarkdownImageResolver,
	type MarkdownImageSelection,
	type MarkdownResolvedImage,
} from './storage-image';
import { StorageImageContext, StorageImageExtension } from './storage-image-extension';

export type MarkdownEditorVariant = 'compact' | 'full';

export interface TipTapMarkdownEditorProps {
	/** Markdown string value. Defaults to `""`. */
	value?: string;
	/** Called with the serialized Markdown string whenever content changes. */
	onChange?: (markdown: string) => void;
	onBlur?: () => void;
	/**
	 * `compact`: inline single/short-line formatting toolbar (B, I, U, clear formatting, link)
	 * for form field labels, descriptions, and help text.
	 * `full`: full WYSIWYG markdown editor with headings, lists, task lists, blockquote,
	 * link, images, table, code, undo/redo, and optional Markdown source toggle.
	 */
	variant?: MarkdownEditorVariant;
	id?: string;
	name?: string;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	minHeight?: number;
	/** Show the Markdown source toggle button in the toolbar (defaults to `true` for `full`, `false` for `compact`). */
	showSourceToggle?: boolean;
	/** Enable image insertion and `storage://<file-id>` rendering (defaults to `true` for `full`, `false` for `compact`). */
	allowImages?: boolean;
	/** Direct image upload handler (e.g. via dedicated Storage API). Returns `{ fileId }` to persist `storage://<fileId>`. */
	onUploadImage?: (file: File) => Promise<MarkdownImageSelection>;
	/** File picker handler (e.g. `FilePickerDrawer`). Returns `{ fileId }` to persist `storage://<fileId>`, or `null` on cancel. */
	onChooseImage?: (options: { accept: string }) => Promise<MarkdownImageSelection | null>;
	/** Injectable Storage resolver for `storage://<file-id>` image references. */
	resolveImage?: MarkdownImageResolver;
	/** Companion image metadata map keyed by `fileId` or `storage://<file-id>`. */
	imageMetadata?: MarkdownImageMetadataMap;
	/** Default `sizes` attribute for adaptive `<img>` rendering. */
	imageSizes?: string;
	className?: string;
	'aria-label'?: string;
	'aria-describedby'?: string;
	'aria-invalid'?: boolean;
}

function cx(...parts: Array<string | false | null | undefined>): string {
	return parts.filter(Boolean).join(' ');
}

function normalizeMarkdownOutput(raw: string, isEmpty: boolean): string {
	if (isEmpty) return '';
	const cleaned = raw.trimEnd();
	return cleaned.trim().length === 0 ? '' : cleaned;
}

function normalizeUrl(raw: string): string {
	const trimmed = raw.trim();
	if (!trimmed) return '';
	if (/^(https?:|mailto:|tel:|\/|#)/i.test(trimmed)) return trimmed;
	return `https://${trimmed}`;
}

interface ToolbarIconButtonProps {
	icon: ComponentType<{ className?: string }>;
	label: string;
	active?: boolean;
	disabled?: boolean;
	onClick: () => void;
}

function ToolbarIconButton({ icon: Icon, label, active = false, disabled = false, onClick }: ToolbarIconButtonProps) {
	const handleMouseDown = useCallback((event: MouseEvent<HTMLButtonElement>) => {
		event.preventDefault();
	}, []);

	return (
		<button
			type="button"
			aria-label={label}
			aria-pressed={active}
			title={label}
			disabled={disabled}
			onMouseDown={handleMouseDown}
			onClick={onClick}
			className={cx(
				'inline-flex h-7 w-7 items-center justify-center rounded-md text-xs transition-colors',
				'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
				'disabled:pointer-events-none disabled:opacity-40',
				active
					? 'bg-foreground text-background'
					: 'text-muted-foreground hover:bg-accent hover:text-foreground',
			)}
		>
			<Icon className="h-3.5 w-3.5" />
		</button>
	);
}

function ToolbarDivider() {
	return <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />;
}

const PROSE_CLASSES = [
	'[&_.ProseMirror]:outline-none',
	'[&_.ProseMirror]:text-sm [&_.ProseMirror]:leading-relaxed [&_.ProseMirror]:text-foreground',
	'[&_.ProseMirror_p]:my-1.5 [&_.ProseMirror_p:first-child]:mt-0 [&_.ProseMirror_p:last-child]:mb-0',
	'[&_.ProseMirror_h1]:mt-3 [&_.ProseMirror_h1]:mb-1.5 [&_.ProseMirror_h1]:text-xl [&_.ProseMirror_h1]:font-semibold [&_.ProseMirror_h1]:tracking-tight [&_.ProseMirror_h1:first-child]:mt-0',
	'[&_.ProseMirror_h2]:mt-2.5 [&_.ProseMirror_h2]:mb-1 [&_.ProseMirror_h2]:text-lg [&_.ProseMirror_h2]:font-semibold [&_.ProseMirror_h2]:tracking-tight [&_.ProseMirror_h2:first-child]:mt-0',
	'[&_.ProseMirror_h3]:mt-2 [&_.ProseMirror_h3]:mb-1 [&_.ProseMirror_h3]:text-base [&_.ProseMirror_h3]:font-semibold [&_.ProseMirror_h3:first-child]:mt-0',
	'[&_.ProseMirror_h4]:mt-2 [&_.ProseMirror_h4]:mb-1 [&_.ProseMirror_h4]:text-sm [&_.ProseMirror_h4]:font-semibold [&_.ProseMirror_h4:first-child]:mt-0',
	'[&_.ProseMirror_h5]:mt-1.5 [&_.ProseMirror_h5]:mb-1 [&_.ProseMirror_h5]:text-xs [&_.ProseMirror_h5]:font-semibold [&_.ProseMirror_h5:first-child]:mt-0',
	'[&_.ProseMirror_h6]:mt-1.5 [&_.ProseMirror_h6]:mb-1 [&_.ProseMirror_h6]:text-xs [&_.ProseMirror_h6]:font-medium [&_.ProseMirror_h6]:text-muted-foreground [&_.ProseMirror_h6:first-child]:mt-0',
	'[&_.ProseMirror_strong]:font-semibold',
	'[&_.ProseMirror_em]:italic',
	'[&_.ProseMirror_u]:underline [&_.ProseMirror_u]:underline-offset-2',
	'[&_.ProseMirror_s]:line-through',
	'[&_.ProseMirror_a]:underline [&_.ProseMirror_a]:underline-offset-2 [&_.ProseMirror_a]:text-foreground hover:[&_.ProseMirror_a]:opacity-75',
	'[&_.ProseMirror_ul]:my-1.5 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-5 [&_.ProseMirror_ul]:space-y-0.5',
	'[&_.ProseMirror_ol]:my-1.5 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-5 [&_.ProseMirror_ol]:space-y-0.5',
	'[&_.ProseMirror_ul[data-type="taskList"]]:list-none [&_.ProseMirror_ul[data-type="taskList"]]:pl-0 [&_.ProseMirror_ul[data-type="taskList"]]:space-y-1',
	'[&_.ProseMirror_ul[data-type="taskList"]>li]:flex [&_.ProseMirror_ul[data-type="taskList"]>li]:items-start [&_.ProseMirror_ul[data-type="taskList"]>li]:gap-2',
	'[&_.ProseMirror_ul[data-type="taskList"]>li>label]:mt-0.5 [&_.ProseMirror_ul[data-type="taskList"]>li>label]:flex [&_.ProseMirror_ul[data-type="taskList"]>li>label]:shrink-0 [&_.ProseMirror_ul[data-type="taskList"]>li>label]:items-center',
	'[&_.ProseMirror_ul[data-type="taskList"]>li>label>input[type="checkbox"]]:h-3.5 [&_.ProseMirror_ul[data-type="taskList"]>li>label>input[type="checkbox"]]:w-3.5 [&_.ProseMirror_ul[data-type="taskList"]>li>label>input[type="checkbox"]]:accent-foreground',
	'[&_.ProseMirror_ul[data-type="taskList"]>li>div]:min-w-0 [&_.ProseMirror_ul[data-type="taskList"]>li>div]:flex-1',
	'[&_.ProseMirror_blockquote]:my-2 [&_.ProseMirror_blockquote]:border-l-2 [&_.ProseMirror_blockquote]:border-border [&_.ProseMirror_blockquote]:pl-3 [&_.ProseMirror_blockquote]:italic [&_.ProseMirror_blockquote]:text-muted-foreground',
	'[&_.ProseMirror_code]:rounded [&_.ProseMirror_code]:bg-muted [&_.ProseMirror_code]:px-1 [&_.ProseMirror_code]:py-0.5 [&_.ProseMirror_code]:font-mono [&_.ProseMirror_code]:text-[0.85em]',
	'[&_.ProseMirror_pre]:my-2 [&_.ProseMirror_pre]:overflow-x-auto [&_.ProseMirror_pre]:rounded-md [&_.ProseMirror_pre]:border [&_.ProseMirror_pre]:border-border [&_.ProseMirror_pre]:bg-muted/60 [&_.ProseMirror_pre]:p-3 [&_.ProseMirror_pre]:font-mono [&_.ProseMirror_pre]:text-xs',
	'[&_.ProseMirror_pre_code]:bg-transparent [&_.ProseMirror_pre_code]:p-0 [&_.ProseMirror_pre_code]:text-inherit',
	'[&_.ProseMirror_hr]:my-3 [&_.ProseMirror_hr]:border-border',
	'[&_.ProseMirror_table]:my-2 [&_.ProseMirror_table]:w-full [&_.ProseMirror_table]:border-collapse [&_.ProseMirror_table]:text-sm',
	'[&_.ProseMirror_th]:border [&_.ProseMirror_th]:border-border [&_.ProseMirror_th]:bg-muted/50 [&_.ProseMirror_th]:px-2.5 [&_.ProseMirror_th]:py-1.5 [&_.ProseMirror_th]:text-left [&_.ProseMirror_th]:font-medium',
	'[&_.ProseMirror_td]:border [&_.ProseMirror_td]:border-border [&_.ProseMirror_td]:px-2.5 [&_.ProseMirror_td]:py-1.5 [&_.ProseMirror_td]:align-top',
	'[&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none [&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left [&_.ProseMirror_p.is-editor-empty:first-child::before]:h-0 [&_.ProseMirror_p.is-editor-empty:first-child::before]:text-muted-foreground/70 [&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]',
].join(' ');

export function TipTapMarkdownEditor({
	value = '',
	onChange,
	onBlur,
	variant = 'full',
	id,
	name,
	placeholder,
	disabled = false,
	readOnly = false,
	minHeight,
	showSourceToggle,
	allowImages,
	onUploadImage,
	onChooseImage,
	resolveImage,
	imageMetadata,
	imageSizes,
	className,
	'aria-label': ariaLabel,
	'aria-describedby': ariaDescribedBy,
	'aria-invalid': ariaInvalid,
}: TipTapMarkdownEditorProps) {
	const isCompact = variant === 'compact';
	const resolvedPlaceholder = placeholder ?? (isCompact ? 'Enter formatted text...' : 'Write markdown content...');
	const resolvedMinHeight = minHeight ?? (isCompact ? 42 : 180);
	const resolvedShowSourceToggle = showSourceToggle ?? !isCompact;
	const resolvedAllowImages = allowImages ?? !isCompact;
	const editable = !disabled && !readOnly;

	const [sourceMode, setSourceMode] = useState(false);
	const [sourceDraft, setSourceDraft] = useState(value);
	const [linkEditorOpen, setLinkEditorOpen] = useState(false);
	const [linkUrl, setLinkUrl] = useState('');
	const [imageBarOpen, setImageBarOpen] = useState(false);
	const [imageUri, setImageUri] = useState('');
	const [imageAlt, setImageAlt] = useState('');
	const [imageBusy, setImageBusy] = useState(false);
	const [imageError, setImageError] = useState<string | null>(null);
	const [localPreviews, setLocalPreviews] = useState<ReadonlyMap<string, MarkdownResolvedImage>>(() => new Map());

	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;
	const onUploadImageRef = useRef(onUploadImage);
	onUploadImageRef.current = onUploadImage;
	const uploadFileHandlerRef = useRef<((files: File[], pos?: number) => void) | null>(null);

	const lastEmittedRef = useRef<string>(value);

	const extensions = useMemo(() => {
		const linkConfig = {
			openOnClick: false,
			autolink: true,
			HTMLAttributes: {
				rel: 'noopener noreferrer',
				target: '_blank',
			},
		};

		if (isCompact) {
			return [
				StarterKit.configure({
					heading: false,
					blockquote: false,
					bulletList: false,
					orderedList: false,
					listItem: false,
					codeBlock: false,
					horizontalRule: false,
					strike: false,
					link: linkConfig,
				}),
				...(resolvedAllowImages ? [StorageImageExtension] : []),
				Placeholder.configure({ placeholder: resolvedPlaceholder }),
				Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
			];
		}

		return [
			StarterKit.configure({
				heading: { levels: [1, 2, 3, 4, 5, 6] },
				link: linkConfig,
			}),
			TaskList,
			TaskItem.configure({ nested: true }),
			TableKit.configure({
				table: { resizable: false },
			}),
			...(resolvedAllowImages ? [StorageImageExtension] : []),
			Placeholder.configure({ placeholder: resolvedPlaceholder }),
			Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
		];
	}, [isCompact, resolvedAllowImages, resolvedPlaceholder]);

	const editor = useEditor({
		extensions,
		content: value,
		contentType: 'markdown',
		editable,
		immediatelyRender: false,
		editorProps: {
			attributes: {
				...(id ? { id } : {}),
				role: 'textbox',
				'aria-multiline': isCompact ? 'false' : 'true',
				...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
				...(ariaDescribedBy ? { 'aria-describedby': ariaDescribedBy } : {}),
				...(ariaInvalid ? { 'aria-invalid': 'true' } : {}),
				...(disabled ? { 'aria-disabled': 'true' } : {}),
				...(readOnly ? { 'aria-readonly': 'true' } : {}),
				class: cx('w-full px-3 py-2', isCompact ? 'min-h-[2.625rem]' : 'min-h-[11.25rem]'),
				style: `min-height: ${resolvedMinHeight}px;`,
			},
			handleDrop: (view, event) => {
				if (!resolvedAllowImages || !editable || !onUploadImageRef.current) return false;
				const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'));
				if (files.length === 0) return false;
				event.preventDefault();
				const dropPos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
				uploadFileHandlerRef.current?.(files, dropPos);
				return true;
			},
			handlePaste: (_view, event) => {
				if (!resolvedAllowImages || !editable || !onUploadImageRef.current) return false;
				const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
				if (files.length === 0) return false;
				event.preventDefault();
				uploadFileHandlerRef.current?.(files);
				return true;
			},
		},
		onUpdate: ({ editor: instance }) => {
			const next = normalizeMarkdownOutput(instance.getMarkdown(), instance.isEmpty);
			lastEmittedRef.current = next;
			setSourceDraft(next);
			onChangeRef.current?.(next);
		},
		onBlur: () => {
			onBlur?.();
		},
	});

	useEffect(() => {
		if (!editor || editor.isDestroyed) return;
		if (editor.isEditable !== editable) {
			editor.setEditable(editable, false);
		}
	}, [editor, editable]);

	useEffect(() => {
		if (!id || !editable || sourceMode || !editor || editor.isDestroyed) return;
		const handleLabelClick = (event: globalThis.MouseEvent) => {
			const target = event.target;
			if (!(target instanceof Element)) return;
			const label = target.closest('label');
			if (!label || label.htmlFor !== id) return;
			editor.commands.focus();
		};
		document.addEventListener('click', handleLabelClick);
		return () => document.removeEventListener('click', handleLabelClick);
	}, [id, editable, editor, sourceMode]);

	useEffect(() => {
		setSourceDraft(value);
		if (!editor || editor.isDestroyed) return;
		if (value === lastEmittedRef.current) return;
		const current = normalizeMarkdownOutput(editor.getMarkdown(), editor.isEmpty);
		if (value === current) {
			lastEmittedRef.current = value;
			return;
		}
		lastEmittedRef.current = value;
		editor.commands.setContent(value || '', { contentType: 'markdown', emitUpdate: false });
	}, [editor, value]);

	const toolbarState = useEditorState({
		editor,
		selector: ({ editor: ed }) => {
			if (!ed) {
				return {
					blockType: 'paragraph',
					bold: false,
					italic: false,
					underline: false,
					strike: false,
					code: false,
					codeBlock: false,
					blockquote: false,
					bulletList: false,
					orderedList: false,
					taskList: false,
					link: false,
					table: false,
					canUndo: false,
					canRedo: false,
				};
			}
			const blockType = ed.isActive('heading', { level: 1 })
				? 'h1'
				: ed.isActive('heading', { level: 2 })
					? 'h2'
					: ed.isActive('heading', { level: 3 })
						? 'h3'
						: 'paragraph';

			return {
				blockType,
				bold: ed.isActive('bold'),
				italic: ed.isActive('italic'),
				underline: ed.isActive('underline'),
				strike: ed.isActive('strike'),
				code: ed.isActive('code'),
				codeBlock: ed.isActive('codeBlock'),
				blockquote: ed.isActive('blockquote'),
				bulletList: ed.isActive('bulletList'),
				orderedList: ed.isActive('orderedList'),
				taskList: ed.isActive('taskList'),
				link: ed.isActive('link'),
				table: ed.isActive('table'),
				canUndo: ed.can().chain().focus().undo().run(),
				canRedo: ed.can().chain().focus().redo().run(),
			};
		},
	});

	const state = toolbarState ?? {
		blockType: 'paragraph',
		bold: false,
		italic: false,
		underline: false,
		strike: false,
		code: false,
		codeBlock: false,
		blockquote: false,
		bulletList: false,
		orderedList: false,
		taskList: false,
		link: false,
		table: false,
		canUndo: false,
		canRedo: false,
	};

	const openLinkEditor = useCallback(() => {
		if (!editor || !editable || sourceMode) return;
		const existing = editor.getAttributes('link').href;
		setLinkUrl(typeof existing === 'string' ? existing : '');
		setImageBarOpen(false);
		setLinkEditorOpen(true);
	}, [editor, editable, sourceMode]);

	const insertImageSelection = useCallback(
		(selection: MarkdownImageSelection, pos?: number) => {
			if (!editor || !editable) return;
			const src = resolveImageSelectionUri(selection);
			if (!src) {
				setImageError('Enter a valid storage://<file-id> URI or image URL.');
				return;
			}
			const fileId = parseStorageImageUri(src);
			if (fileId && selection.resolved) {
				setLocalPreviews((prev) => {
					const next = new Map(prev);
					next.set(fileId, selection.resolved!);
					return next;
				});
			}
			const alt = selection.alt?.trim() || imageAlt.trim() || undefined;
			const attrs = {
				src,
				...(alt ? { alt } : {}),
				...(selection.title ? { title: selection.title } : {}),
			};
			if (typeof pos === 'number') {
				const clamped = Math.max(0, Math.min(pos, editor.state.doc.content.size));
				editor.chain().focus().insertContentAt(clamped, { type: 'image', attrs }).run();
			} else {
				editor.chain().focus().setStorageImage(attrs).run();
			}
			setImageBarOpen(false);
			setImageUri('');
			setImageAlt('');
			setImageError(null);
		},
		[editor, editable, imageAlt],
	);

	const openImageBar = useCallback(() => {
		if (!editor || !editable || sourceMode || !resolvedAllowImages) return;
		setLinkEditorOpen(false);
		setImageError(null);
		setImageBarOpen((open) => !open);
	}, [editor, editable, sourceMode, resolvedAllowImages]);

	const applyImageUri = useCallback(() => {
		const trimmed = imageUri.trim();
		if (!trimmed) {
			setImageError('Enter a storage://<file-id> URI or image URL.');
			return;
		}
		const validSrc = isStorageImageUri(trimmed) ? trimmed : safeImageUrl(trimmed);
		if (!validSrc) {
			setImageError('Enter a valid storage://<file-id> URI or https:// image URL.');
			return;
		}
		insertImageSelection({
			src: validSrc,
			alt: imageAlt.trim() || undefined,
		});
	}, [imageUri, imageAlt, insertImageSelection]);

	const handleChooseImage = useCallback(async () => {
		if (!onChooseImage || !editable || imageBusy) return;
		setImageBusy(true);
		setImageError(null);
		try {
			const selection = await onChooseImage({ accept: 'image/*' });
			if (selection) {
				insertImageSelection(selection);
			}
		} catch (error) {
			setImageError(error instanceof Error ? error.message : 'Could not select image.');
		} finally {
			setImageBusy(false);
		}
	}, [onChooseImage, editable, imageBusy, insertImageSelection]);

	const handleUploadImageFiles = useCallback(
		async (files: File[], pos?: number) => {
			const upload = onUploadImageRef.current;
			if (!upload || !editable || files.length === 0) return;
			setImageBusy(true);
			setImageError(null);
			try {
				let insertPos = pos;
				for (const file of files) {
					const selection = await upload(file);
					insertImageSelection(
						{
							...selection,
							alt: selection.alt ?? file.name.replace(/\.[^.]+$/, ''),
						},
						insertPos,
					);
					if (typeof insertPos === 'number' && editor && !editor.isDestroyed) {
						insertPos = editor.state.selection.to;
					}
				}
			} catch (error) {
				setImageError(error instanceof Error ? error.message : 'Image upload failed.');
				setImageBarOpen(true);
			} finally {
				setImageBusy(false);
			}
		},
		[editable, editor, insertImageSelection],
	);
	const handleUploadImageFile = useCallback(
		(file: File) => handleUploadImageFiles([file]),
		[handleUploadImageFiles],
	);
	uploadFileHandlerRef.current = (files: File[], pos?: number) => {
		void handleUploadImageFiles(files, pos);
	};

	const handleFileInputChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			const file = event.target.files?.[0];
			event.target.value = '';
			if (file) {
				void handleUploadImageFile(file);
			}
		},
		[handleUploadImageFile],
	);

	const imageContextValue = useMemo(
		() => ({
			resolveImage,
			imageMetadata,
			localPreviews,
			imageSizes,
		}),
		[resolveImage, imageMetadata, localPreviews, imageSizes],
	);

	const applyLink = useCallback(() => {
		if (!editor || !editable) return;
		const normalized = normalizeUrl(linkUrl);
		if (!normalized) {
			editor.chain().focus().extendMarkRange('link').unsetLink().run();
		} else {
			editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
		}
		setLinkEditorOpen(false);
		setLinkUrl('');
	}, [editor, editable, linkUrl]);

	const removeLink = useCallback(() => {
		if (!editor || !editable) return;
		editor.chain().focus().extendMarkRange('link').unsetLink().run();
		setLinkEditorOpen(false);
		setLinkUrl('');
	}, [editor, editable]);

	const handleToggleSource = useCallback(() => {
		if (!editor) {
			setSourceMode((prev) => !prev);
			return;
		}
		if (!sourceMode) {
			const md = normalizeMarkdownOutput(editor.getMarkdown(), editor.isEmpty);
			setSourceDraft(md);
			setLinkEditorOpen(false);
			setImageBarOpen(false);
			setSourceMode(true);
		} else {
			lastEmittedRef.current = sourceDraft;
			editor.commands.setContent(sourceDraft || '', { contentType: 'markdown', emitUpdate: false });
			setSourceMode(false);
		}
	}, [editor, sourceDraft, sourceMode]);

	const handleSourceChange = useCallback(
		(next: string) => {
			setSourceDraft(next);
			lastEmittedRef.current = next;
			onChangeRef.current?.(next);
		},
		[],
	);

	const handleBlockTypeChange = useCallback(
		(nextBlock: string) => {
			if (!editor || !editable) return;
			const chain = editor.chain().focus();
			if (nextBlock === 'h1') chain.setHeading({ level: 1 }).run();
			else if (nextBlock === 'h2') chain.setHeading({ level: 2 }).run();
			else if (nextBlock === 'h3') chain.setHeading({ level: 3 }).run();
			else chain.setParagraph().run();
		},
		[editor, editable],
	);

	const controlsDisabled = !editable || !editor || sourceMode;

	return (
		<div
			data-slot="forms-markdown-editor"
			data-variant={variant}
			data-source-mode={sourceMode ? 'true' : 'false'}
			className={cx(
				'overflow-hidden rounded-lg border bg-background text-foreground transition-colors',
				ariaInvalid
					? 'border-destructive focus-within:border-destructive focus-within:ring-2 focus-within:ring-destructive/20'
					: 'border-input focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20',
				disabled && 'cursor-not-allowed opacity-60',
				className,
			)}
		>
			{name && <input type="hidden" name={name} value={sourceDraft} />}

			<div
				role="toolbar"
				aria-label={isCompact ? 'Inline formatting' : 'Markdown formatting'}
				className="flex flex-wrap items-center justify-between gap-1 border-b border-border bg-muted/40 px-2 py-1.5"
			>
				<div className="flex flex-wrap items-center gap-0.5">
					{!isCompact && (
						<>
							<select
								aria-label="Text style"
								value={state.blockType}
								disabled={controlsDisabled}
								onChange={(event) => handleBlockTypeChange(event.target.value)}
								className={cx(
									'h-7 rounded-md border border-border/70 bg-background px-2 text-xs font-medium text-foreground',
									'focus:border-ring focus:outline-none disabled:pointer-events-none disabled:opacity-40',
								)}
							>
								<option value="paragraph">Paragraph</option>
								<option value="h1">Heading 1</option>
								<option value="h2">Heading 2</option>
								<option value="h3">Heading 3</option>
							</select>
							<ToolbarDivider />
						</>
					)}

					<ToolbarIconButton
						icon={Bold}
						label="Bold"
						active={state.bold}
						disabled={controlsDisabled}
						onClick={() => editor?.chain().focus().toggleBold().run()}
					/>
					<ToolbarIconButton
						icon={Italic}
						label="Italic"
						active={state.italic}
						disabled={controlsDisabled}
						onClick={() => editor?.chain().focus().toggleItalic().run()}
					/>
					<ToolbarIconButton
						icon={UnderlineIcon}
						label="Underline"
						active={state.underline}
						disabled={controlsDisabled}
						onClick={() => editor?.chain().focus().toggleUnderline().run()}
					/>
					{!isCompact && (
						<ToolbarIconButton
							icon={Strikethrough}
							label="Strikethrough"
							active={state.strike}
							disabled={controlsDisabled}
							onClick={() => editor?.chain().focus().toggleStrike().run()}
						/>
					)}
					<ToolbarIconButton
						icon={RemoveFormatting}
						label="Clear formatting"
						disabled={controlsDisabled}
						onClick={() => {
							if (!editor) return;
							const chain = editor.chain().focus().unsetAllMarks();
							if (!isCompact) {
								chain.clearNodes();
							}
							chain.run();
						}}
					/>

					<ToolbarDivider />

					{isCompact ? (
						<>
							<ToolbarIconButton
								icon={LinkIcon}
								label="Link"
								active={state.link || linkEditorOpen}
								disabled={controlsDisabled}
								onClick={openLinkEditor}
							/>
							{state.link && (
								<ToolbarIconButton
									icon={Unlink}
									label="Remove link"
									disabled={controlsDisabled}
									onClick={removeLink}
								/>
							)}
						</>
					) : (
						<>
							<ToolbarIconButton
								icon={ListOrdered}
								label="Ordered list"
								active={state.orderedList}
								disabled={controlsDisabled}
								onClick={() => editor?.chain().focus().toggleOrderedList().run()}
							/>
							<ToolbarIconButton
								icon={List}
								label="Bullet list"
								active={state.bulletList}
								disabled={controlsDisabled}
								onClick={() => editor?.chain().focus().toggleBulletList().run()}
							/>
							<ToolbarIconButton
								icon={ListTodo}
								label="Task list"
								active={state.taskList}
								disabled={controlsDisabled}
								onClick={() => editor?.chain().focus().toggleTaskList().run()}
							/>
							<ToolbarIconButton
								icon={Quote}
								label="Blockquote"
								active={state.blockquote}
								disabled={controlsDisabled}
								onClick={() => editor?.chain().focus().toggleBlockquote().run()}
							/>

							<ToolbarDivider />

							<ToolbarIconButton
								icon={LinkIcon}
								label="Link"
								active={state.link || linkEditorOpen}
								disabled={controlsDisabled}
								onClick={openLinkEditor}
							/>
							{state.link && (
								<ToolbarIconButton
									icon={Unlink}
									label="Remove link"
									disabled={controlsDisabled}
									onClick={removeLink}
								/>
							)}
							{resolvedAllowImages && (
								<ToolbarIconButton
									icon={ImagePlus}
									label="Insert image"
									active={imageBarOpen}
									disabled={controlsDisabled}
									onClick={openImageBar}
								/>
							)}
							<ToolbarIconButton
								icon={TableIcon}
								label="Insert table"
								active={state.table}
								disabled={controlsDisabled}
								onClick={() =>
									editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
								}
							/>
							<ToolbarIconButton
								icon={Code}
								label="Inline code"
								active={state.code}
								disabled={controlsDisabled}
								onClick={() => editor?.chain().focus().toggleCode().run()}
							/>
							<ToolbarIconButton
								icon={FileCode2}
								label="Code block"
								active={state.codeBlock}
								disabled={controlsDisabled}
								onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
							/>

							<ToolbarDivider />

							<ToolbarIconButton
								icon={Undo2}
								label="Undo"
								disabled={controlsDisabled || !state.canUndo}
								onClick={() => editor?.chain().focus().undo().run()}
							/>
							<ToolbarIconButton
								icon={Redo2}
								label="Redo"
								disabled={controlsDisabled || !state.canRedo}
								onClick={() => editor?.chain().focus().redo().run()}
							/>
						</>
					)}
				</div>

				{resolvedShowSourceToggle && (
					<button
						type="button"
						aria-label="Toggle Markdown source"
						aria-pressed={sourceMode}
						disabled={disabled}
						onClick={handleToggleSource}
						className={cx(
							'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors',
							'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
							'disabled:pointer-events-none disabled:opacity-40',
							sourceMode
								? 'border-foreground bg-foreground text-background'
								: 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
						)}
					>
						<Code2 className="h-3.5 w-3.5" />
						<span>Markdown</span>
					</button>
				)}
			</div>

			{linkEditorOpen && !sourceMode && (
				<div
					data-slot="markdown-link-bar"
					className="flex flex-wrap items-center gap-1.5 border-b border-border bg-muted/25 px-2.5 py-1.5"
				>
					<input
						type="url"
						aria-label="Link URL"
						value={linkUrl}
						onChange={(event) => setLinkUrl(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								applyLink();
							} else if (event.key === 'Escape') {
								event.preventDefault();
								setLinkEditorOpen(false);
							}
						}}
						placeholder="https://example.com"
						className="h-7 min-w-[12rem] flex-1 rounded-md border border-input bg-background px-2 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-ring focus:outline-none"
					/>
					<button
						type="button"
						onClick={applyLink}
						className="inline-flex h-7 items-center rounded-md bg-foreground px-2.5 text-xs font-medium text-background transition-opacity hover:opacity-90"
					>
						Apply
					</button>
					{state.link && (
						<button
							type="button"
							onClick={removeLink}
							className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground hover:bg-accent"
						>
							Remove
						</button>
					)}
					<button
						type="button"
						onClick={() => setLinkEditorOpen(false)}
						className="inline-flex h-7 items-center rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
					>
						Cancel
					</button>
				</div>
			)}

			{resolvedAllowImages && imageBarOpen && !sourceMode && (
				<div
					data-slot="markdown-image-bar"
					className="space-y-2 border-b border-border bg-muted/25 px-2.5 py-2"
				>
					<div className="flex flex-wrap items-center gap-1.5">
						{onChooseImage && (
							<button
								type="button"
								disabled={imageBusy}
								onClick={() => void handleChooseImage()}
								className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
							>
								<FolderOpen className="h-3.5 w-3.5" />
								<span>Choose from Files</span>
							</button>
						)}
						{onUploadImage && (
							<>
								<input
									ref={fileInputRef}
									type="file"
									accept="image/*"
									aria-label="Upload image file"
									onChange={handleFileInputChange}
									className="hidden"
								/>
								<button
									type="button"
									disabled={imageBusy}
									onClick={() => fileInputRef.current?.click()}
									className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
								>
									{imageBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
									<span>{imageBusy ? 'Uploading…' : 'Upload image'}</span>
								</button>
							</>
						)}
					</div>
					<div className="flex flex-wrap items-center gap-1.5">
						<input
							type="text"
							aria-label="Image URI or URL"
							value={imageUri}
							disabled={imageBusy}
							onChange={(event) => {
								setImageUri(event.target.value);
								if (imageError) setImageError(null);
							}}
							onKeyDown={(event) => {
								if (event.key === 'Enter') {
									event.preventDefault();
									applyImageUri();
								} else if (event.key === 'Escape') {
									event.preventDefault();
									setImageBarOpen(false);
								}
							}}
							placeholder="storage://<file-id> or https://..."
							className="h-7 min-w-[12rem] flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-ring focus:outline-none"
						/>
						<input
							type="text"
							aria-label="Image alt text"
							value={imageAlt}
							disabled={imageBusy}
							onChange={(event) => setImageAlt(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === 'Enter') {
									event.preventDefault();
									applyImageUri();
								} else if (event.key === 'Escape') {
									event.preventDefault();
									setImageBarOpen(false);
								}
							}}
							placeholder="Alt text (optional)"
							className="h-7 w-40 rounded-md border border-input bg-background px-2 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-ring focus:outline-none"
						/>
						<button
							type="button"
							disabled={imageBusy}
							onClick={applyImageUri}
							className="inline-flex h-7 items-center rounded-md bg-foreground px-2.5 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
						>
							Insert
						</button>
						<button
							type="button"
							onClick={() => {
								setImageBarOpen(false);
								setImageError(null);
							}}
							className="inline-flex h-7 items-center rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
						>
							Cancel
						</button>
					</div>
					{imageError && (
						<p role="alert" className="text-xs text-destructive">
							{imageError}
						</p>
					)}
				</div>
			)}

			{!isCompact && state.table && !sourceMode && editable && (
				<div
					data-slot="markdown-table-bar"
					className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/20 px-2.5 py-1 text-xs"
				>
					<span className="mr-1 text-muted-foreground">Table:</span>
					<button
						type="button"
						onClick={() => editor?.chain().focus().addRowAfter().run()}
						className="rounded border border-border bg-background px-2 py-0.5 text-foreground hover:bg-accent"
					>
						+ Row
					</button>
					<button
						type="button"
						onClick={() => editor?.chain().focus().addColumnAfter().run()}
						className="rounded border border-border bg-background px-2 py-0.5 text-foreground hover:bg-accent"
					>
						+ Column
					</button>
					<button
						type="button"
						onClick={() => editor?.chain().focus().deleteTable().run()}
						className="rounded border border-border bg-background px-2 py-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
					>
						Delete table
					</button>
				</div>
			)}

			{sourceMode ? (
				<textarea
					id={id}
					data-slot="markdown-source"
					value={sourceDraft}
					onChange={(event) => handleSourceChange(event.target.value)}
					onBlur={onBlur}
					placeholder={resolvedPlaceholder}
					disabled={disabled}
					readOnly={readOnly}
					spellCheck={false}
					aria-label={ariaLabel ? `${ariaLabel} (Markdown source)` : 'Markdown source'}
					aria-describedby={ariaDescribedBy}
					aria-invalid={ariaInvalid}
					style={{ minHeight: resolvedMinHeight }}
					className="block w-full resize-y border-0 bg-transparent px-3 py-2 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground/70 outline-none disabled:cursor-not-allowed"
				/>
			) : (
				<StorageImageContext.Provider value={imageContextValue}>
					<div className={PROSE_CLASSES}>
						<EditorContent editor={editor} />
					</div>
				</StorageImageContext.Provider>
			)}
		</div>
	);
}
