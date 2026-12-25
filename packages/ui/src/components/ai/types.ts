/** Shared presentation types for agent surfaces (host-runtime agnostic). */

/**
 * The most urgent state across an agent's runs. Queued: about to start.
 * Approval and input: a run is still open but paused on a person.
 */
export type AgentStatus = 'idle' | 'queued' | 'running' | 'approval' | 'input' | 'failed';

export type AgentSummary = {
	id: string;
	name: string;
	/** Merged across the agent's runs by the host. Default `idle`. */
	status?: AgentStatus;
	/** A run finished since the agent was last opened. Cleared when the agent opens. */
	unread?: boolean;
	/** What the agent waits on or why it failed, shown in the row tooltip, e.g. "Post the summary to #revenue". */
	statusNote?: string;
	/** @deprecated Use `status: 'running'`. */
	running?: boolean;
	/** The project the agent belongs to. Agents without one list after the projects. */
	projectId?: string;
	/**
	 * How far the current or last run got, from 0 to 1. The `rings` indicator
	 * draws it as an arc; without it a running ring just spins.
	 */
	progress?: number;
};

/**
 * How the roster shows each agent's state. `rail` lights the agent's stretch
 * of the rail its row hangs from; `rings` draws a ring before the name whose
 * arc is the run's progress.
 */
export type AgentStatusIndicator = 'rail' | 'rings';

export type ToolStatus =
	| 'pending'
	| 'running'
	| 'success'
	| 'error'
	| 'aborted'
	// AI SDK–style part states
	| 'input-streaming'
	| 'input-available'
	| 'output-available'
	| 'output-error';

export type NormalizedToolStatus = 'pending' | 'running' | 'success' | 'error' | 'aborted';

export function normalizeToolStatus(status: ToolStatus | string | undefined): NormalizedToolStatus {
	switch (status) {
		case 'input-streaming':
		case 'pending':
			return 'pending';
		case 'input-available':
		case 'running':
			return 'running';
		case 'output-available':
		case 'success':
			return 'success';
		case 'output-error':
		case 'error':
			return 'error';
		case 'aborted':
			return 'aborted';
		default:
			return 'pending';
	}
}

export type PlanStepStatus = 'pending' | 'in_progress' | 'done';

export type PlanStep = {
	label: string;
	status: PlanStepStatus;
};

export type Plan = {
	steps: PlanStep[];
};

export type ContextUsage = {
	/** null while recomputing after compaction */
	tokens: number | null;
	percent?: number | null;
	contextWindow: number;
};

export type DiffFileChip = {
	file: string;
	add?: number;
	del?: number;
};

export type InlineDiffSource = {
	before: string;
	after: string;
	fileName?: string;
};
