'use client';

import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import * as React from 'react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Button } from './button';

export type FormWizardProgressVariant = 'numbered' | 'bar' | 'dots' | 'tabs' | 'numbered-with-bar';

export interface FormWizardStepItem {
	id: string;
	title: string;
	description?: string;
	optional?: boolean;
	content: React.ReactNode;
}

export interface FormWizardSummaryField {
	label: string;
	value: React.ReactNode;
}

export interface FormWizardSummaryGroup {
	stepId: string;
	stepIndex: number;
	title: string;
	fields: FormWizardSummaryField[];
}

export interface FormWizardReviewStep {
	title?: string;
	description?: string;
	groups?: FormWizardSummaryGroup[];
	content?: React.ReactNode;
}

export interface FormWizardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onSubmit'> {
	title?: string;
	subtitle?: string;
	steps: FormWizardStepItem[];
	progressVariant?: FormWizardProgressVariant;
	allowStepJump?: boolean;
	submitLabel?: string;
	continueLabel?: string;
	backLabel?: string;
	step?: number;
	defaultStep?: number;
	onStepChange?: (nextStep: number, previousStep: number) => void;
	validateStep?: (stepIndex: number, step: FormWizardStepItem) => boolean | Promise<boolean>;
	onSubmit?: () => void | Promise<void>;
	reviewStep?: FormWizardReviewStep;
	isSubmitting?: boolean;
	framed?: boolean;
}

function clampStep(index: number, total: number): number {
	if (total <= 0) return 0;
	return Math.max(0, Math.min(index, total - 1));
}

function ReviewSummaryContent({
	groups,
	content,
	onEditStep,
}: {
	groups?: FormWizardSummaryGroup[];
	content?: React.ReactNode;
	onEditStep: (stepIndex: number) => void;
}) {
	return (
		<div data-slot="form-wizard-review" className="flex flex-col gap-4">
			{groups && groups.length > 0 && (
				<div className="flex flex-col gap-3">
					{groups.map((group) => (
						<div
							key={group.stepId}
							className="rounded-xl border border-border bg-muted/30 p-4"
						>
							<div className="mb-3 flex items-center justify-between gap-2">
								<h3 className="text-sm font-medium text-foreground">{group.title}</h3>
								<button
									type="button"
									onClick={() => onEditStep(group.stepIndex)}
									className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
								>
									Edit
								</button>
							</div>
							{group.fields.length === 0 ? (
								<p className="text-xs text-muted-foreground">No fields filled.</p>
							) : (
								<dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
									{group.fields.map((field, index) => (
										<div key={`${group.stepId}-${field.label}-${index}`} className="flex flex-col gap-0.5">
											<dt className="text-xs text-muted-foreground">{field.label}</dt>
											<dd className="text-sm font-medium text-foreground break-words">
												{field.value}
											</dd>
										</div>
									))}
								</dl>
							)}
						</div>
					))}
				</div>
			)}
			{content}
		</div>
	);
}

export function FormWizard({
	title,
	subtitle,
	steps,
	progressVariant = 'numbered-with-bar',
	allowStepJump = false,
	submitLabel = 'Submit',
	continueLabel = 'Continue',
	backLabel = 'Back',
	step: controlledStep,
	defaultStep = 0,
	onStepChange,
	validateStep,
	onSubmit,
	reviewStep,
	isSubmitting: externalSubmitting = false,
	framed = true,
	className,
	...props
}: FormWizardProps) {
	const [rawStep, setRawStep] = useControllableState<number>({
		prop: controlledStep,
		defaultProp: defaultStep,
	});
	const [completedIndices, setCompletedIndices] = React.useState<Set<number>>(() => new Set());
	const [internalBusy, setInternalBusy] = React.useState(false);

	const allSteps = React.useMemo<FormWizardStepItem[]>(() => {
		if (!reviewStep) return steps;
		return [
			...steps,
			{
				id: '__review__',
				title: reviewStep.title ?? 'Review & Submit',
				description: reviewStep.description ?? 'Confirm your details before submitting.',
				content: null,
			},
		];
	}, [steps, reviewStep]);

	const totalSteps = allSteps.length;
	const currentIndex = clampStep(rawStep ?? 0, totalSteps);
	const currentStep = allSteps[currentIndex];
	const isFirstStep = currentIndex === 0;
	const isLastStep = currentIndex === totalSteps - 1;
	const isReviewStep = Boolean(reviewStep) && currentIndex === totalSteps - 1;
	const busy = internalBusy || externalSubmitting;

	const goToStep = React.useCallback(
		(targetIndex: number) => {
			const clamped = clampStep(targetIndex, totalSteps);
			if (clamped === currentIndex) return;
			setRawStep(clamped);
			onStepChange?.(clamped, currentIndex);
		},
		[currentIndex, onStepChange, setRawStep, totalSteps],
	);

	const markCompleted = React.useCallback((index: number) => {
		setCompletedIndices((prev) => {
			if (prev.has(index)) return prev;
			const next = new Set(prev);
			next.add(index);
			return next;
		});
	}, []);

	const validateIndex = React.useCallback(
		async (index: number): Promise<boolean> => {
			if (!validateStep) return true;
			const target = allSteps[index];
			if (!target || target.id === '__review__') return true;
			const result = await validateStep(index, target);
			return result !== false;
		},
		[allSteps, validateStep],
	);

	const handleJumpToStep = React.useCallback(
		async (targetIndex: number) => {
			if (busy || targetIndex === currentIndex) return;
			if (!allowStepJump) return;

			if (targetIndex < currentIndex) {
				goToStep(targetIndex);
				return;
			}

			setInternalBusy(true);
			try {
				for (let index = currentIndex; index < targetIndex; index++) {
					const valid = await validateIndex(index);
					if (!valid) {
						if (index !== currentIndex) {
							goToStep(index);
						}
						return;
					}
					markCompleted(index);
				}
				goToStep(targetIndex);
			} finally {
				setInternalBusy(false);
			}
		},
		[allowStepJump, busy, currentIndex, goToStep, markCompleted, validateIndex],
	);

	const handleBack = React.useCallback(() => {
		if (busy || isFirstStep) return;
		goToStep(currentIndex - 1);
	}, [busy, currentIndex, goToStep, isFirstStep]);

	const handleFormSubmit = React.useCallback(
		async (event: React.FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			if (busy || !currentStep) return;

			setInternalBusy(true);
			try {
				const valid = await validateIndex(currentIndex);
				if (!valid) return;

				markCompleted(currentIndex);

				if (isLastStep) {
					await onSubmit?.();
				} else {
					goToStep(currentIndex + 1);
				}
			} finally {
				setInternalBusy(false);
			}
		},
		[busy, currentIndex, currentStep, goToStep, isLastStep, markCompleted, onSubmit, validateIndex],
	);

	const handleProgressKeyDown = React.useCallback(
		(event: React.KeyboardEvent<HTMLElement>) => {
			if (!allowStepJump || busy) return;
			if (
				event.key !== 'ArrowRight' &&
				event.key !== 'ArrowLeft' &&
				event.key !== 'Home' &&
				event.key !== 'End'
			) {
				return;
			}
			event.preventDefault();

			const targetEl = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>('[data-step-index]') : null;
			const focusedAttr = targetEl?.getAttribute('data-step-index');
			const parsedFocused = focusedAttr !== null && focusedAttr !== undefined ? Number.parseInt(focusedAttr, 10) : Number.NaN;
			const baseIndex = Number.isNaN(parsedFocused) ? currentIndex : parsedFocused;

			let nextIndex = baseIndex;
			if (event.key === 'ArrowRight') {
				nextIndex = Math.min(totalSteps - 1, baseIndex + 1);
			} else if (event.key === 'ArrowLeft') {
				nextIndex = Math.max(0, baseIndex - 1);
			} else if (event.key === 'Home') {
				nextIndex = 0;
			} else if (event.key === 'End') {
				nextIndex = totalSteps - 1;
			}

			const nextButton = event.currentTarget.querySelector<HTMLButtonElement>(`[data-step-index="${nextIndex}"]`);
			nextButton?.focus();
			void handleJumpToStep(nextIndex);
		},
		[allowStepJump, busy, currentIndex, handleJumpToStep, totalSteps],
	);

	if (totalSteps === 0 || !currentStep) return null;

	const progressPercent = totalSteps <= 1 ? 100 : Math.round(((currentIndex + 1) / totalSteps) * 100);
	const isStepCompleted = (index: number) => index < currentIndex || completedIndices.has(index);

	const renderTopBar = () => (
		<div
			data-slot="form-wizard-bar"
			role="progressbar"
			aria-valuenow={currentIndex + 1}
			aria-valuemin={1}
			aria-valuemax={totalSteps}
			aria-label={`Step ${currentIndex + 1} of ${totalSteps}`}
			className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
		>
			<div
				className="h-full rounded-full bg-foreground transition-[width] duration-300 ease-out motion-reduce:transition-none"
				style={{ width: `${progressPercent}%` }}
			/>
		</div>
	);

	const renderNumberedSteps = () => (
		<nav
			aria-label="Form steps"
			data-slot="form-wizard-numbered"
			onKeyDown={handleProgressKeyDown}
			className="flex w-full items-center"
		>
			{allSteps.map((item, index) => {
				const active = index === currentIndex;
				const completed = isStepCompleted(index);
				const clickable = allowStepJump && !busy;

				return (
					<React.Fragment key={item.id}>
						{index > 0 && (
							<div
								aria-hidden="true"
								className={cn(
									'h-px flex-1 transition-colors duration-200',
									index <= currentIndex ? 'bg-foreground/70' : 'bg-border',
								)}
							/>
						)}
						<button
							type="button"
							data-step-index={index}
							disabled={!allowStepJump}
							aria-disabled={busy || undefined}
							aria-current={active ? 'step' : undefined}
							aria-label={`Step ${index + 1}: ${item.title}${completed && !active ? ' (completed)' : ''}`}
							title={item.title}
							onClick={() => void handleJumpToStep(index)}
							className={cn(
								'relative flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-medium tabular-nums transition-colors duration-200 outline-none',
								'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
								active
									? 'bg-foreground text-background shadow-xs'
									: completed
										? 'bg-foreground text-background'
										: 'border border-border bg-muted text-muted-foreground',
								clickable ? 'cursor-pointer hover:opacity-90' : 'cursor-default disabled:opacity-100',
							)}
						>
							{completed && !active ? (
								<Check className="size-4" strokeWidth={2.25} aria-hidden="true" />
							) : (
								<span>{index + 1}</span>
							)}
						</button>
					</React.Fragment>
				);
			})}
		</nav>
	);

	const renderProgress = () => {
		switch (progressVariant) {
			case 'numbered-with-bar':
				return (
					<div data-slot="form-wizard-progress" data-variant={progressVariant} className="flex flex-col gap-5">
						{renderTopBar()}
						{renderNumberedSteps()}
					</div>
				);
			case 'numbered':
				return (
					<div data-slot="form-wizard-progress" data-variant={progressVariant}>
						{renderNumberedSteps()}
					</div>
				);
			case 'bar':
				return (
					<div data-slot="form-wizard-progress" data-variant={progressVariant} className="flex flex-col gap-2">
						<div className="flex items-center justify-between text-xs text-muted-foreground">
							<span className="font-medium text-foreground">
								Step {currentIndex + 1} of {totalSteps}
							</span>
							<span>{currentStep.title}</span>
						</div>
						{renderTopBar()}
					</div>
				);
			case 'dots':
				return (
					<nav
						aria-label="Form steps"
						data-slot="form-wizard-progress"
						data-variant={progressVariant}
						onKeyDown={handleProgressKeyDown}
						className="flex items-center justify-center gap-2"
					>
						{allSteps.map((item, index) => {
							const active = index === currentIndex;
							const completed = isStepCompleted(index);
							const clickable = allowStepJump && !busy;
							return (
								<button
									key={item.id}
									type="button"
									data-step-index={index}
									disabled={!allowStepJump}
									aria-disabled={busy || undefined}
									aria-current={active ? 'step' : undefined}
									aria-label={`Step ${index + 1}: ${item.title}`}
									title={item.title}
									onClick={() => void handleJumpToStep(index)}
									className={cn(
										'h-2 rounded-full transition-all duration-200 outline-none',
										'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
										active
											? 'w-7 bg-foreground'
											: completed
												? 'w-2 bg-foreground/60'
												: 'w-2 bg-muted-foreground/30',
										clickable ? 'cursor-pointer hover:bg-foreground/80' : 'cursor-default disabled:opacity-100',
									)}
								/>
							);
						})}
					</nav>
				);
			case 'tabs':
				return (
					<nav
						aria-label="Form steps"
						role="tablist"
						data-slot="form-wizard-progress"
						data-variant={progressVariant}
						onKeyDown={handleProgressKeyDown}
						className="flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-muted/50 p-1"
					>
						{allSteps.map((item, index) => {
							const active = index === currentIndex;
							const completed = isStepCompleted(index);
							const clickable = allowStepJump && !busy;
							return (
								<button
									key={item.id}
									type="button"
									role="tab"
									data-step-index={index}
									aria-selected={active}
									aria-current={active ? 'step' : undefined}
									disabled={!allowStepJump}
									aria-disabled={busy || undefined}
									onClick={() => void handleJumpToStep(index)}
									className={cn(
										'flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors outline-none',
										'focus-visible:ring-2 focus-visible:ring-ring',
										active
											? 'bg-background text-foreground shadow-xs'
											: 'text-muted-foreground',
										clickable ? 'cursor-pointer hover:text-foreground' : 'cursor-default disabled:opacity-100',
									)}
								>
									<span
										className={cn(
											'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums',
											active || completed
												? 'bg-foreground text-background'
												: 'bg-muted-foreground/15 text-muted-foreground',
										)}
									>
										{completed && !active ? (
											<Check className="size-3" strokeWidth={2.5} aria-hidden="true" />
										) : (
											index + 1
										)}
									</span>
									<span className="truncate">{item.title}</span>
								</button>
							);
						})}
					</nav>
				);
		}
	};

	return (
		<div
			data-slot="form-wizard"
			data-step={currentIndex}
			data-progress-variant={progressVariant}
			className={cn(
				'w-full',
				framed && 'rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xs sm:p-8',
				className,
			)}
			{...props}
		>
			<form className="flex flex-col gap-6" noValidate onSubmit={(event) => void handleFormSubmit(event)}>
				{(title || subtitle) && (
					<header data-slot="form-wizard-header" className="flex flex-col items-center gap-1.5 text-center">
						{title && (
							<h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
						)}
						{subtitle && (
							<p className="text-sm text-muted-foreground">{subtitle}</p>
						)}
					</header>
				)}

				{renderProgress()}

				<div data-slot="form-wizard-step" data-step-id={currentStep.id} className="flex flex-col gap-5 pt-1">
					<div className="flex flex-col gap-1">
						<div className="flex items-center gap-2">
							<h2 className="text-lg font-semibold tracking-tight text-foreground">
								{currentStep.title}
							</h2>
							{currentStep.optional && (
								<span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
									Optional
								</span>
							)}
						</div>
						{currentStep.description && (
							<p className="text-sm text-muted-foreground">{currentStep.description}</p>
						)}
					</div>

					<div className="flex flex-col gap-4">
						{isReviewStep && reviewStep ? (
							<ReviewSummaryContent
								groups={reviewStep.groups}
								content={reviewStep.content}
								onEditStep={(index) => goToStep(index)}
							/>
						) : (
							currentStep.content
						)}
					</div>
				</div>

				<footer
					data-slot="form-wizard-footer"
					className="flex items-center justify-between gap-3 pt-2"
				>
					<div>
						{!isFirstStep && (
							<Button
								type="button"
								variant="outline"
								disabled={busy}
								onClick={handleBack}
								className="gap-1.5"
							>
								<ArrowLeft className="size-4" aria-hidden="true" />
								{backLabel}
							</Button>
						)}
					</div>
					<Button
						type="submit"
						disabled={busy}
						className="gap-1.5 border-transparent bg-foreground text-background shadow-xs hover:bg-foreground/90"
					>
						{isLastStep ? submitLabel : continueLabel}
						{!isLastStep && <ArrowRight className="size-4" aria-hidden="true" />}
					</Button>
				</footer>
			</form>
		</div>
	);
}
