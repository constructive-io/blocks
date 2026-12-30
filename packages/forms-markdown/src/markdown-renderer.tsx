'use client';

import { Fragment, type ReactNode } from 'react';

import { AdaptiveMarkdownImage } from './adaptive-image';
import type {
	MarkdownImageMetadataMap,
	MarkdownImageResolver,
} from './storage-image';

export interface StorageMarkdownRendererProps {
	/** Markdown string, optionally containing `storage://<file-id>` image references. */
	content: string;
	/** Injectable Storage resolver for `storage://<file-id>` images. */
	resolveImage?: MarkdownImageResolver;
	/** Companion file/image metadata map (keyed by `fileId` or `storage://<file-id>`). */
	imageMetadata?: MarkdownImageMetadataMap;
	/** Default `sizes` attribute for adaptive `<img>` rendering. */
	imageSizes?: string;
	className?: string;
}

interface RenderImageContext {
	resolveImage?: MarkdownImageResolver;
	imageMetadata?: MarkdownImageMetadataMap;
	imageSizes?: string;
}

function cx(...parts: Array<string | false | null | undefined>): string {
	return parts.filter(Boolean).join(' ');
}

function safeHref(raw: string): string | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed)) return trimmed;
	return null;
}

const STANDALONE_IMAGE = /^!\[((?:\\.|[^\]\\])*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"((?:\\.|[^"\\])*)")?\)$/;

function unescapeMarkdown(value: string): string {
	return value.replace(/\\([\\[\]"])/g, '$1');
}

function renderInline(text: string, imgCtx: RenderImageContext, keyPrefix: string): ReactNode[] {
	const nodes: ReactNode[] = [];
	// Tokenize inline code, images, links, bold+italic, bold, italic, strike, underline
	const pattern =
		/(`[^`\n]+`)|(!\[(?:\\.|[^\]\\])*\]\((?:[^()\s]|\([^()\s]*\))+(?:\s+"(?:\\.|[^"\\])*")?\))|(\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))|(\*\*\*[^*\n]+?\*\*\*)|(\*\*[^*\n]+?\*\*)|(~~[^~\n]+?~~)|(<u>[\s\S]*?<\/u>)|(\*[^*\n]+?\*)/gi;

	let lastIndex = 0;
	let match: RegExpExecArray | null;
	let tokenIndex = 0;

	while ((match = pattern.exec(text)) !== null) {
		if (match.index > lastIndex) {
			nodes.push(text.slice(lastIndex, match.index));
		}

		const token = match[0];
		const key = `${keyPrefix}-${tokenIndex++}`;

		if (match[1]) {
			nodes.push(
				<code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
					{token.slice(1, -1)}
				</code>,
			);
		} else if (match[2]) {
			const imgMatch = token.match(STANDALONE_IMAGE);
			if (imgMatch) {
				const alt = unescapeMarkdown(imgMatch[1] ?? '');
				const src = imgMatch[2] ?? '';
				const title = imgMatch[3] ? unescapeMarkdown(imgMatch[3]) : undefined;
				nodes.push(
					<AdaptiveMarkdownImage
						key={key}
						src={src}
						alt={alt}
						title={title}
						resolveImage={imgCtx.resolveImage}
						imageMetadata={imgCtx.imageMetadata}
						sizes={imgCtx.imageSizes}
					/>,
				);
			} else {
				nodes.push(token);
			}
		} else if (match[3]) {
			const linkMatch = token.match(/^\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)$/);
			const href = linkMatch ? safeHref(linkMatch[2] ?? '') : null;
			if (linkMatch && href) {
				nodes.push(
					<a
						key={key}
						href={href}
						target="_blank"
						rel="noopener noreferrer"
						className="text-foreground underline underline-offset-2 hover:opacity-75"
					>
						{linkMatch[1]}
					</a>,
				);
			} else {
				nodes.push(token);
			}
		} else if (match[4]) {
			nodes.push(
				<strong key={key} className="font-semibold">
					<em className="italic">{renderInline(token.slice(3, -3), imgCtx, key)}</em>
				</strong>,
			);
		} else if (match[5]) {
			nodes.push(
				<strong key={key} className="font-semibold">
					{renderInline(token.slice(2, -2), imgCtx, key)}
				</strong>,
			);
		} else if (match[6]) {
			nodes.push(
				<s key={key} className="line-through">
					{renderInline(token.slice(2, -2), imgCtx, key)}
				</s>,
			);
		} else if (match[7]) {
			nodes.push(
				<u key={key} className="underline underline-offset-2">
					{renderInline(token.slice(3, -4), imgCtx, key)}
				</u>,
			);
		} else if (match[8]) {
			nodes.push(
				<em key={key} className="italic">
					{renderInline(token.slice(1, -1), imgCtx, key)}
				</em>,
			);
		} else {
			nodes.push(token);
		}

		lastIndex = pattern.lastIndex;
	}

	if (lastIndex < text.length) {
		nodes.push(text.slice(lastIndex));
	}

	return nodes;
}

function splitTableRow(line: string): string[] {
	const trimmed = line.trim();
	const cells: string[] = [];
	let current = '';
	let i = 0;
	let endedWithUnescapedPipe = false;
	while (i < trimmed.length) {
		const ch = trimmed[i]!;
		if (ch === '\\' && i + 1 < trimmed.length && (trimmed[i + 1] === '|' || trimmed[i + 1] === '\\')) {
			current += trimmed[i + 1]!;
			i += 2;
			endedWithUnescapedPipe = false;
			continue;
		}
		if (ch === '|') {
			cells.push(current.trim());
			current = '';
			i++;
			endedWithUnescapedPipe = i === trimmed.length;
			continue;
		}
		current += ch;
		i++;
		endedWithUnescapedPipe = false;
	}
	cells.push(current.trim());
	if (trimmed.startsWith('|') && cells[0] === '') cells.shift();
	if (endedWithUnescapedPipe && cells[cells.length - 1] === '') cells.pop();
	return cells;
}

function isTableSeparator(line: string): boolean {
	const trimmed = line.trim();
	if (!trimmed.includes('|')) return false;
	const cells = splitTableRow(trimmed);
	return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

/**
 * Opt-in Markdown renderer with portable `storage://<file-id>` image resolution
 * and adaptive `srcset` / `sizes` `<img>` rendering.
 */
export function StorageMarkdownRenderer({
	content,
	resolveImage,
	imageMetadata,
	imageSizes,
	className,
}: StorageMarkdownRendererProps) {
	const imgCtx: RenderImageContext = { resolveImage, imageMetadata, imageSizes };
	const lines = content.replace(/\r\n/g, '\n').split('\n');
	const blocks: ReactNode[] = [];

	let i = 0;
	let blockKey = 0;

	while (i < lines.length) {
		const line = lines[i] ?? '';
		const trimmed = line.trim();

		if (trimmed === '') {
			i++;
			continue;
		}

		// Fenced code block
		const fenceMatch = trimmed.match(/^(`{3,})(.*)$/);
		if (fenceMatch) {
			const fenceLen = fenceMatch[1]!.length;
			const info = (fenceMatch[2] ?? '').trim();
			const lang = info.split(/\s+/)[0] || undefined;
			const closingPattern = new RegExp(`^\`{${fenceLen},}\\s*$`);
			const codeLines: string[] = [];
			i++;
			while (i < lines.length && !closingPattern.test((lines[i] ?? '').trim())) {
				codeLines.push(lines[i] ?? '');
				i++;
			}
			i++; // skip closing fence
			blocks.push(
				<pre
					key={`b-${blockKey++}`}
					data-language={lang}
					className="my-2 overflow-x-auto rounded-md border border-border bg-muted/60 p-3 font-mono text-xs text-foreground"
				>
					<code>{codeLines.join('\n')}</code>
				</pre>,
			);
			continue;
		}

		// Horizontal rule
		if (/^([-*_])\1{2,}$/.test(trimmed)) {
			blocks.push(<hr key={`b-${blockKey++}`} className="my-3 border-border" />);
			i++;
			continue;
		}

		// Standalone image block
		const standaloneImg = trimmed.match(STANDALONE_IMAGE);
		if (standaloneImg) {
			const alt = unescapeMarkdown(standaloneImg[1] ?? '');
			const src = standaloneImg[2] ?? '';
			const title = standaloneImg[3] ? unescapeMarkdown(standaloneImg[3]) : undefined;
			blocks.push(
				<AdaptiveMarkdownImage
					key={`b-${blockKey++}`}
					src={src}
					alt={alt}
					title={title}
					resolveImage={resolveImage}
					imageMetadata={imageMetadata}
					sizes={imageSizes}
				/>,
			);
			i++;
			continue;
		}

		// Heading
		const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
		if (headingMatch) {
			const level = headingMatch[1]!.length;
			const text = headingMatch[2]!;
			const key = `b-${blockKey++}`;
			const children = renderInline(text, imgCtx, key);
			if (level === 1) {
				blocks.push(<h1 key={key} className="mt-3 mb-1.5 text-xl font-semibold tracking-tight first:mt-0">{children}</h1>);
			} else if (level === 2) {
				blocks.push(<h2 key={key} className="mt-2.5 mb-1 text-lg font-semibold tracking-tight first:mt-0">{children}</h2>);
			} else if (level === 3) {
				blocks.push(<h3 key={key} className="mt-2 mb-1 text-base font-semibold first:mt-0">{children}</h3>);
			} else if (level === 4) {
				blocks.push(<h4 key={key} className="mt-2 mb-1 text-sm font-semibold first:mt-0">{children}</h4>);
			} else if (level === 5) {
				blocks.push(<h5 key={key} className="mt-1.5 mb-1 text-xs font-semibold first:mt-0">{children}</h5>);
			} else {
				blocks.push(<h6 key={key} className="mt-1.5 mb-1 text-xs font-medium text-muted-foreground first:mt-0">{children}</h6>);
			}
			i++;
			continue;
		}

		// GFM table
		if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? '')) {
			const headerCells = splitTableRow(trimmed);
			i += 2;
			const bodyRows: string[][] = [];
			while (i < lines.length && (lines[i] ?? '').trim().includes('|')) {
				bodyRows.push(splitTableRow(lines[i] ?? ''));
				i++;
			}
			const key = `b-${blockKey++}`;
			blocks.push(
				<div key={key} className="my-2 overflow-x-auto">
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr>
								{headerCells.map((cell, ci) => (
									<th key={ci} className="border border-border bg-muted/50 px-2.5 py-1.5 text-left font-medium">
										{renderInline(cell, imgCtx, `${key}-th-${ci}`)}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{bodyRows.map((row, ri) => (
								<tr key={ri}>
									{headerCells.map((_, ci) => (
										<td key={ci} className="border border-border px-2.5 py-1.5 align-top">
											{renderInline(row[ci] ?? '', imgCtx, `${key}-td-${ri}-${ci}`)}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>,
			);
			continue;
		}

		// Blockquote
		if (trimmed.startsWith('>')) {
			const quoteLines: string[] = [];
			while (i < lines.length && (lines[i] ?? '').trim().startsWith('>')) {
				quoteLines.push((lines[i] ?? '').trim().replace(/^>\s?/, ''));
				i++;
			}
			const key = `b-${blockKey++}`;
			blocks.push(
				<blockquote key={key} className="my-2 border-l-2 border-border pl-3 italic text-muted-foreground">
					{quoteLines.map((ql, qi) => (
						<Fragment key={qi}>
							{qi > 0 && <br />}
							{renderInline(ql, imgCtx, `${key}-q-${qi}`)}
						</Fragment>
					))}
				</blockquote>,
			);
			continue;
		}

		// Task list
		if (/^[-*]\s+\[[ xX]\]\s+/.test(trimmed)) {
			const items: Array<{ checked: boolean; text: string }> = [];
			while (i < lines.length) {
				const m = (lines[i] ?? '').trim().match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
				if (!m) break;
				items.push({ checked: m[1]!.toLowerCase() === 'x', text: m[2]! });
				i++;
			}
			const key = `b-${blockKey++}`;
			blocks.push(
				<ul key={key} className="my-1.5 list-none space-y-1 pl-0">
					{items.map((item, li) => (
						<li key={li} className="flex items-start gap-2">
							<input
								type="checkbox"
								checked={item.checked}
								readOnly
								tabIndex={-1}
								className="mt-1 h-3.5 w-3.5 shrink-0 accent-foreground"
							/>
							<span className="min-w-0 flex-1">{renderInline(item.text, imgCtx, `${key}-ti-${li}`)}</span>
						</li>
					))}
				</ul>,
			);
			continue;
		}

		// Unordered list
		if (/^[-*]\s+/.test(trimmed)) {
			const items: string[] = [];
			while (i < lines.length) {
				const m = (lines[i] ?? '').trim().match(/^[-*]\s+(.+)$/);
				if (!m || /^\[[ xX]\]\s+/.test(m[1]!)) break;
				items.push(m[1]!);
				i++;
			}
			const key = `b-${blockKey++}`;
			blocks.push(
				<ul key={key} className="my-1.5 list-disc space-y-0.5 pl-5">
					{items.map((item, li) => (
						<li key={li}>{renderInline(item, imgCtx, `${key}-ul-${li}`)}</li>
					))}
				</ul>,
			);
			continue;
		}

		// Ordered list
		if (/^\d+\.\s+/.test(trimmed)) {
			const items: string[] = [];
			while (i < lines.length) {
				const m = (lines[i] ?? '').trim().match(/^\d+\.\s+(.+)$/);
				if (!m) break;
				items.push(m[1]!);
				i++;
			}
			const key = `b-${blockKey++}`;
			blocks.push(
				<ol key={key} className="my-1.5 list-decimal space-y-0.5 pl-5">
					{items.map((item, li) => (
						<li key={li}>{renderInline(item, imgCtx, `${key}-ol-${li}`)}</li>
					))}
				</ol>,
			);
			continue;
		}

		// Paragraph: consume consecutive plain lines
		const paraLines: string[] = [];
		while (i < lines.length) {
			const next = (lines[i] ?? '').trim();
			if (
				next === '' ||
				next.startsWith('```') ||
				/^([-*_])\1{2,}$/.test(next) ||
				STANDALONE_IMAGE.test(next) ||
				/^#{1,6}\s+/.test(next) ||
				next.startsWith('>') ||
				/^[-*]\s+/.test(next) ||
				/^\d+\.\s+/.test(next) ||
				(next.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? ''))
			) {
				break;
			}
			paraLines.push(lines[i] ?? '');
			i++;
		}
		if (paraLines.length === 0 && i < lines.length) {
			paraLines.push(lines[i] ?? '');
			i++;
		}
		const key = `b-${blockKey++}`;
		blocks.push(
			<p key={key} className="my-1.5 first:mt-0 last:mb-0">
				{paraLines.map((pl, pi) => (
					<Fragment key={pi}>
						{pi > 0 && <br />}
						{renderInline(pl, imgCtx, `${key}-p-${pi}`)}
					</Fragment>
				))}
			</p>,
		);
	}

	return (
		<div
			data-slot="storage-markdown-renderer"
			className={cx('text-sm leading-relaxed text-foreground', className)}
		>
			{blocks}
		</div>
	);
}
