'use client';

/**
 * Container nodes: layout plus, for `Form`, the submit path. Children arrive
 * already rendered, so a container only positions them — except `Tabs`, which
 * needs its children's labels to build triggers and therefore renders them
 * itself through {@link BlockRenderer}.
 */

import { Button, Card, CardContent, CardHeader, CardTitle, Tabs, TabsContent, TabsList, TabsTrigger } from '@constructive-io/ui';
import { BlockRenderer, resolveNodeProps, useRenderer } from 'blocks-renderer';
import type { BlockProps } from 'blocks-renderer';
import {
	isNodeVisible,
	resolveNodeRuleProps,
	type FieldWidth,
	type RowAlign,
	type RowGap,
	type SectionSpacing,
	type UINodeProps,
} from 'blocks-schema';
import { Children, type CSSProperties } from 'react';

/** Renderer-owned minimum widths for fields snapped inside a `Row`. */
export const FIELD_WIDTH_MIN: Record<FieldWidth, string> = {
	small: '10rem',
	medium: '15rem',
	full: '100%',
};

/** Renderer-owned gap tokens for `Row` containers. */
export const ROW_GAP_SIZE: Record<RowGap, string> = {
	none: '0rem',
	tight: '0.5rem',
	normal: '1rem',
	loose: '1.5rem',
};

/** Renderer-owned cross-axis alignment values for `Row` containers. */
export const ROW_ALIGN_VALUE: Record<RowAlign, CSSProperties['alignItems']> = {
	start: 'flex-start',
	center: 'center',
	end: 'flex-end',
	stretch: 'stretch',
	baseline: 'baseline',
};

/** Renderer-owned vertical spacing tokens for `Section` containers. */
export const SECTION_SPACING_SIZE: Record<SectionSpacing, string> = {
	tight: '0.75rem',
	normal: '1.25rem',
	loose: '1.75rem',
};

function fieldWidth(value: unknown): FieldWidth {
	if (value === 'small' || value === 'medium' || value === 'full') return value;
	return 'medium';
}

function rowGap(value: unknown): RowGap {
	if (value === 'none' || value === 'tight' || value === 'normal' || value === 'loose') return value;
	return 'normal';
}

function rowAlign(value: unknown): RowAlign {
	if (value === 'start' || value === 'center' || value === 'end' || value === 'stretch' || value === 'baseline') {
		return value;
	}
	return 'start';
}

function sectionSpacing(value: unknown): SectionSpacing | undefined {
	if (value === 'tight' || value === 'normal' || value === 'loose') return value;
	return undefined;
}

function text(props: UINodeProps, key: string): string | undefined {
	const value = props[key];
	return typeof value === 'string' ? value : undefined;
}

export function PageBlock({ props, children }: BlockProps) {
	const title = text(props, 'title');
	const description = text(props, 'description');

	return (
		<div className={props.className ? String(props.className) : 'flex flex-col gap-6'}>
			{(title || description) && (
				<header className="flex flex-col gap-1">
					{title && <h1 className="text-lg font-semibold tracking-tight">{title}</h1>}
					{description && <p className="text-sm text-muted-foreground">{description}</p>}
				</header>
			)}
			{children}
		</div>
	);
}

/**
 * Submitting delegates to the renderer: it validates every field against the
 * document's constraints before calling the host's `onSubmit`, so this component
 * never inspects values itself.
 */
export function FormBlock({ node, props, children }: BlockProps) {
	const { onAction, errors } = useRenderer();
	const submitLabel = text(props, 'submitLabel') ?? (props.mode === 'update' ? 'Save' : 'Submit');
	const hideSubmit = props.hideSubmit === true;
	const formError = errors._form;

	return (
		<form
			className="flex flex-col gap-5"
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				if (props.disabled) return;
				onAction?.(node.actions?.submit ?? { type: 'handler', handler: 'submit' }, 'submit');
			}}
		>
			{children}
			{formError && (
				<p role="alert" className="text-xs font-medium text-destructive">
					{formError}
				</p>
			)}
			{!hideSubmit && (
				<div className="flex gap-2">
					<Button
						type="submit"
						disabled={Boolean(props.disabled)}
						className="border-transparent bg-foreground text-background shadow-xs hover:bg-foreground/90"
					>
						{submitLabel}
					</Button>
				</div>
			)}
		</form>
	);
}

export function SectionBlock({ props, children }: BlockProps) {
	const title = text(props, 'title');
	const spacing = sectionSpacing(props.spacing);
	const style = spacing ? { gap: SECTION_SPACING_SIZE[spacing] } : undefined;
	const variant = text(props, 'variant');

	if (!title) {
		return (
			<section className="flex flex-col gap-4" style={style}>
				{children}
			</section>
		);
	}

	if (variant === 'plain') {
		return (
			<section className="flex flex-col gap-3 border-t border-border/70 pt-5 first:border-t-0 first:pt-0" style={style}>
				<h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
				<div className="flex flex-col gap-3" style={style}>
					{children}
				</div>
			</section>
		);
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>{title}</CardTitle>
			</CardHeader>
			<CardContent className="flex flex-col gap-5" style={style}>
				{children}
			</CardContent>
		</Card>
	);
}

/**
 * Flex-wrap row of snapped fields. Each child gets `flex: 1 1 <min>` from its
 * named `width` prop so fields share a line while they fit and wrap cleanly at
 * any container width.
 */
export function RowBlock({ node, props, children }: BlockProps) {
	const { scope, values } = useRenderer();
	const renderedChildren = Children.toArray(children);
	const items = (node.children ?? [])
		.map((child, index) => ({
			child,
			childProps: resolveNodeRuleProps(child, values, resolveNodeProps(child, scope), scope),
			rendered: renderedChildren[index] ?? <BlockRenderer node={child} />,
		}))
		.filter(({ childProps }) => !childProps.hidden);

	if (items.length === 0) return null;

	const gap = rowGap(props.gap);
	const align = rowAlign(props.align);

	return (
		<div
			data-slot="block-row"
			data-gap={gap}
			data-align={align}
			style={{
				display: 'flex',
				flexWrap: 'wrap',
				gap: ROW_GAP_SIZE[gap],
				alignItems: ROW_ALIGN_VALUE[align],
			}}
		>
			{items.map(({ child, childProps, rendered }) => {
				const width = fieldWidth(childProps.width);
				return (
					<div
						key={child.key}
						data-slot="block-row-item"
						data-width={width}
						style={{
							flex: `1 1 ${FIELD_WIDTH_MIN[width]}`,
							minWidth: 0,
						}}
					>
						{rendered}
					</div>
				);
			})}
		</div>
	);
}

/** `columns` is a count, so the grid stays declarative rather than class-driven. */
export function GridBlock({ props, children }: BlockProps) {
	const columns = typeof props.columns === 'number' ? Math.min(Math.max(props.columns, 1), 4) : 2;
	const template = ['grid-cols-1', 'md:grid-cols-2', 'md:grid-cols-3', 'md:grid-cols-4'][columns - 1];

	return <div className={`grid gap-5 ${template}`}>{children}</div>;
}

// Spelled out rather than interpolated, because Tailwind only ships classes it
// can see in the source.
const SPANS = ['', 'md:col-span-2', 'md:col-span-3', 'md:col-span-4'];

export function GridColumnBlock({ props, children }: BlockProps) {
	const span = typeof props.span === 'number' ? Math.min(Math.max(props.span, 1), 4) : 1;

	return <div className={['flex flex-col gap-5', SPANS[span - 1]].filter(Boolean).join(' ')}>{children}</div>;
}

export function TabsBlock({ node }: BlockProps) {
	const { scope, values } = useRenderer();
	const tabs = (node.children ?? []).filter((tab) =>
		isNodeVisible(tab, values, resolveNodeProps(tab, scope), scope),
	);
	if (tabs.length === 0) return null;

	const first = tabs[0]!.key;

	return (
		<Tabs defaultValue={first}>
			<TabsList>
				{tabs.map((tab) => (
					<TabsTrigger key={tab.key} value={tab.key}>
						{text(tab.props, 'label') ?? text(tab.props, 'title') ?? tab.key}
					</TabsTrigger>
				))}
			</TabsList>
			{tabs.map((tab) => (
				<TabsContent key={tab.key} value={tab.key}>
					<BlockRenderer node={tab} />
				</TabsContent>
			))}
		</Tabs>
	);
}

/** Rendered inside a `TabsContent` by {@link TabsBlock}; it owns no chrome. */
export function TabBlock({ children }: BlockProps) {
	return <div className="flex flex-col gap-5 pt-4">{children}</div>;
}
