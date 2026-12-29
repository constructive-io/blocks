'use client';

/**
 * Multi-step wizard container nodes (`FormWizard` and `FormStep`).
 *
 * All steps share the enclosing `DocumentRenderer` form state so navigating
 * Back and Continue preserves values and final submit delivers one unified
 * payload. Each step validates only its own visible widget nodes before
 * advancing.
 */

import {
	FormWizard,
	type FormWizardProgressVariant,
	type FormWizardReviewStep,
	type FormWizardStepItem,
	type FormWizardSummaryField,
	type FormWizardSummaryGroup,
} from '@constructive-io/ui';
import { formatAcceptedAt, toTermsOfServiceValue } from '@constructive-io/ui/terms-of-service-field';
import { BlockRenderer, resolveNodeProps, useRenderer } from 'blocks-renderer';
import type { BlockProps, RendererContextValue } from 'blocks-renderer';
import {
	isNodeVisible,
	checkField,
	getFieldBindings,
	getFieldKeys,
	isTermsAccepted,
	isWidgetNode,
	resolveNodeRuleProps,
	readFieldValue,
	readRepeaterRows,
	repeaterItemRoot,
	repeaterItemScope,
	validateField,
	validateNodeRules,
	WIZARD_PROGRESS_VARIANTS,
	type UINode,
	type UINodeProps,
} from 'blocks-schema';
import { useCallback, useMemo, useRef, useState } from 'react';

type BindingScope = RendererContextValue['scope'];

function text(props: UINodeProps, key: string): string | undefined {
	const value = props[key];
	return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function progressVariant(value: unknown): FormWizardProgressVariant {
	if (typeof value === 'string' && (WIZARD_PROGRESS_VARIANTS as readonly string[]).includes(value)) {
		return value as FormWizardProgressVariant;
	}
	return 'numbered-with-bar';
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateWizardField(node: UINode, fieldProps: UINodeProps, value: unknown): string | null {
	const required = fieldProps.required === true;
	if ((node.type === 'Checkbox' || node.type === 'Switch') && required && value !== true) {
		return 'This field is required';
	}

	const baseError = validateField(value, fieldProps.constraints, required);
	if (baseError) return baseError;

	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (trimmed.length > 0) {
			const inputType = typeof fieldProps.inputType === 'string' ? fieldProps.inputType : undefined;
			if (node.type === 'EmailInput' || inputType === 'email') {
				if (!EMAIL_PATTERN.test(trimmed)) {
					return 'Enter a valid email address';
				}
			}
			if (node.type === 'UrlInput' || inputType === 'url') {
				try {
					const parsed = new URL(trimmed);
					if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
						return 'Enter a valid URL';
					}
				} catch {
					return 'Enter a valid URL';
				}
			}
		}
	}

	return null;
}

function collectVisibleWidgets(
	node: UINode,
	values: Record<string, unknown>,
	scope: BindingScope,
	out: Array<{ node: UINode; props: UINodeProps }>,
) {
	const boundProps = resolveNodeProps(node, scope);
	const resolved = resolveNodeRuleProps(node, values, boundProps, scope);
	if (resolved.hidden) return;
	if (isWidgetNode(node)) {
		out.push({ node, props: resolved });
		return;
	}
	for (const child of node.children ?? []) {
		collectVisibleWidgets(child, values, scope, out);
	}
}

/** Every form key under `root` with its error, including the fields of repeater items. */
function checkWizardFields(
	root: UINode,
	values: Record<string, unknown>,
	scope: BindingScope,
): Array<{ key: string; error: string | null }> {
	const widgets: Array<{ node: UINode; props: UINodeProps }> = [];
	collectVisibleWidgets(root, values, scope, widgets);

	return widgets.flatMap(({ node, props }) => {
		const name = text(props, 'name');
		if (node.type === 'RepeaterGroup' && name) {
			const itemErrors = new Map<string, string | null>(
				readRepeaterRows(values[name]).flatMap((row, index) =>
					checkWizardFields(repeaterItemRoot(node), row, repeaterItemScope(node, values, row, index, scope)).map(
						({ key, error }) => [`${name}.${index}.${key}`, error] as const,
					),
				),
			);
			return checkField(node, values, scope).map(({ key, error }) => ({ key, error: error ?? itemErrors.get(key) ?? null }));
		}
		if (getFieldBindings(props) || node.type === 'TermsOfServiceField') return checkField(node, values, scope);
		if (!name) return [];
		return [{ key: name, error: validateWizardField(node, props, values[name]) ?? validateNodeRules(node, values, scope) }];
	});
}

function resolveOptionLabel(value: unknown, options: UINodeProps['options']): string | undefined {
	if (!Array.isArray(options)) return undefined;
	for (const option of options) {
		if (option && typeof option === 'object' && 'value' in option) {
			if (option.value === value && typeof option.label === 'string') {
				return option.label;
			}
		}
	}
	return undefined;
}

function formatSummaryValue(value: unknown, options?: UINodeProps['options']): string {
	if (value === undefined || value === null || value === '') return '—';
	if (typeof value === 'boolean') return value ? 'Yes' : 'No';
	if (Array.isArray(value)) {
		if (value.length === 0) return '—';
		return value.map((item) => resolveOptionLabel(item, options) ?? String(item)).join(', ');
	}
	if (typeof value === 'object') {
		const record = value as Record<string, unknown>;
		if ('amount' in record && 'currency' in record) {
			return record.amount === null || record.amount === undefined || record.amount === ''
				? '—'
				: `${String(record.currency)} ${String(record.amount)}`;
		}
		if ('start' in record && 'end' in record) {
			const start = record.start ? String(record.start) : '';
			const end = record.end ? String(record.end) : '';
			return start || end ? `${start || '…'} – ${end || '…'}` : '—';
		}
		return JSON.stringify(value);
	}
	return resolveOptionLabel(value, options) ?? String(value);
}

function formatTranslations(value: unknown): string {
	if (!value || typeof value !== 'object') return formatSummaryValue(value);
	const texts = Object.entries(value).filter(([, translation]) => typeof translation === 'string' && translation.trim());
	return texts.length > 0 ? texts.map(([locale, translation]) => `${locale.toUpperCase()}: ${translation}`).join(', ') : '—';
}

function summarizeField(node: UINode, props: UINodeProps, value: unknown): string {
	if (node.type === 'RepeaterGroup') {
		const count = Array.isArray(value) ? value.length : 0;
		return `${count} ${count === 1 ? 'item' : 'items'}`;
	}
	if (node.type === 'TermsOfServiceField') {
		if (!isTermsAccepted(value)) return 'Not accepted';
		const acceptedAt = formatAcceptedAt(toTermsOfServiceValue(value).acceptedAt);
		return acceptedAt ? `Accepted ${acceptedAt}` : 'Accepted';
	}
	if (node.type === 'ColorThemePickerField' && value !== null && typeof value === 'object') {
		const { preset, primary, accent } = value as Record<string, unknown>;
		return typeof preset === 'string' && preset ? preset : [primary, accent].filter(Boolean).join(', ') || 'Custom';
	}
	if (getFieldBindings(props) && value !== null && typeof value === 'object' && !('start' in value)) {
		return Object.values(value).filter((part) => part !== null && part !== undefined && part !== '').join(', ') || '—';
	}
	if (node.type === 'TranslationsField') return formatTranslations(value);
	return formatSummaryValue(value, props.options);
}

export function FormWizardBlock({ node, props }: BlockProps) {
	const { values, setError, scope, mode, onAction } = useRenderer();

	const visibleStepNodes = useMemo(() => {
		const children = node.children ?? [];
		return children.filter((child) => {
			const childProps = resolveNodeProps(child, scope);
			return isNodeVisible(child, values, childProps, scope);
		});
	}, [node.children, scope, values]);

	const steps = useMemo<FormWizardStepItem[]>(() => {
		return visibleStepNodes.map((stepNode) => {
			const stepProps = resolveNodeProps(stepNode, scope);
			return {
				id: text(stepProps, 'id') ?? stepNode.key,
				title: text(stepProps, 'title') ?? text(stepProps, 'label') ?? stepNode.key,
				description: text(stepProps, 'description'),
				optional: stepProps.optional === true,
				content: <BlockRenderer node={stepNode} />,
			};
		});
	}, [visibleStepNodes, scope]);

	const validateStep = useCallback(
		(stepIndex: number): boolean => {
			if (mode === 'edit') return true;
			const stepNode = visibleStepNodes[stepIndex];
			if (!stepNode) return true;

			let valid = true;
			for (const { key, error } of checkWizardFields(stepNode, values, scope)) {
				setError(key, error);
				if (error) valid = false;
			}
			return valid;
		},
		[mode, visibleStepNodes, scope, values, setError],
	);

	const reviewStep = useMemo<FormWizardReviewStep | undefined>(() => {
		if (props.showReview !== true) return undefined;

		const groups: FormWizardSummaryGroup[] = visibleStepNodes.map((stepNode, stepIndex) => {
			const stepProps = resolveNodeProps(stepNode, scope);
			const widgets: Array<{ node: UINode; props: UINodeProps }> = [];
			collectVisibleWidgets(stepNode, values, scope, widgets);

			const fields: FormWizardSummaryField[] = [];
			for (const { node: widgetNode, props: fieldProps } of widgets) {
				const name = text(fieldProps, 'name') ?? getFieldKeys(fieldProps)[0];
				if (!name) continue;
				fields.push({
					label: text(fieldProps, 'label') ?? text(fieldProps, 'title') ?? name,
					value: summarizeField(widgetNode, fieldProps, readFieldValue(fieldProps, values)),
				});
			}

			return {
				stepId: text(stepProps, 'id') ?? stepNode.key,
				stepIndex,
				title: text(stepProps, 'title') ?? text(stepProps, 'label') ?? stepNode.key,
				fields,
			};
		});

		return {
			title: text(props, 'reviewTitle') ?? 'Review & Submit',
			description: text(props, 'reviewDescription') ?? 'Confirm your details before submitting.',
			groups,
		};
	}, [props, visibleStepNodes, scope, values]);

	const [activeStepId, setActiveStepId] = useState<string | null>(null);
	const lastIndexRef = useRef(0);

	const totalStepSlots = steps.length + (reviewStep ? 1 : 0);
	const activeStepIndex = useMemo(() => {
		if (totalStepSlots === 0) return 0;
		if (activeStepId === '__review__' && reviewStep) {
			return steps.length;
		}
		if (activeStepId !== null) {
			const idx = steps.findIndex((s) => s.id === activeStepId);
			if (idx !== -1) return idx;
		}
		return Math.min(Math.max(0, lastIndexRef.current), totalStepSlots - 1);
	}, [activeStepId, reviewStep, steps, totalStepSlots]);
	lastIndexRef.current = activeStepIndex;

	const handleStepChange = useCallback(
		(nextIndex: number) => {
			if (reviewStep && nextIndex >= steps.length) {
				setActiveStepId('__review__');
			} else {
				setActiveStepId(steps[nextIndex]?.id ?? null);
			}
		},
		[reviewStep, steps],
	);

	const handleSubmit = useCallback(() => {
		for (let i = 0; i < steps.length; i++) {
			if (!validateStep(i)) {
				setActiveStepId(steps[i]?.id ?? null);
				return;
			}
		}
		onAction?.(node.actions?.submit ?? { type: 'handler', handler: 'submit' }, 'submit');
	}, [node.actions?.submit, onAction, steps, validateStep]);

	if (steps.length === 0) return null;

	return (
		<FormWizard
			title={text(props, 'title')}
			subtitle={text(props, 'subtitle')}
			steps={steps}
			step={activeStepIndex}
			onStepChange={handleStepChange}
			progressVariant={progressVariant(props.progressVariant)}
			allowStepJump={props.allowStepJump === true}
			submitLabel={text(props, 'submitLabel') ?? (props.mode === 'update' ? 'Save' : 'Submit')}
			continueLabel={text(props, 'continueLabel') ?? 'Continue'}
			backLabel={text(props, 'backLabel') ?? 'Back'}
			validateStep={validateStep}
			onSubmit={handleSubmit}
			reviewStep={reviewStep}
			framed={props.framed !== false}
		/>
	);
}

/** Step container rendered inside {@link FormWizardBlock}; owns no outer chrome. */
export function FormStepBlock({ children }: BlockProps) {
	return (
		<div data-slot="block-form-step" className="flex flex-col gap-4">
			{children}
		</div>
	);
}
