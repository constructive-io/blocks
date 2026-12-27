import type {
	DateOrder,
	DuplicateMode,
	FailedRow,
	ImportField,
	ImportProblem,
	MatchKeySpec,
	ProposalView,
} from '@constructive-io/tabular-import';

export type CsvLinkedImportField = ImportField & { linkOptions?: { name: string; label: string }[] };

/** tabular-import's proposal, plus what a host may have worked out about the file and its duplicates. */
export type CsvProposalView = Omit<ProposalView, 'fields'> & {
	fields: CsvLinkedImportField[];
	/** The chosen field to match each link by, keyed by field name. */
	linkMatches?: Record<string, string>;
	sourceProfile?: {
		sheet: string;
		rows: number;
		columns: { name: string; type: string }[];
		previewOnly?: string;
	};
	/** What the host changed on the card since the person last saw it. */
	notice?: string;
	duplicateMode?: DuplicateMode;
	matchKey?: MatchKeySpec;
	duplicatePreview?: { added: number; matched: number; invalid: number } | 'unavailable';
	/** The tables one sheet seems to hold, as `inferNormalization` reads it. */
	normalization?: {
		rows: number;
		parents: { table: string; keys: string[]; columns: string[]; rows: number; review: number }[];
	};
};

export type CsvWorkbookProblem = ImportProblem & { sheet: string };

export type CsvWorkbookView = {
	/** Parents first. */
	tables: {
		table: string;
		label: string;
		sheets: { name: string; columns: { header: string; field: string | null }[] }[];
		rows: number;
	}[];
	links: { from: string; column: string; to: string; key: string }[];
	/** Rows that every check passes. */
	ready: number;
	/** Rows whose only problem is a parent that is in no sheet and not in the database. */
	missingParentRows: number;
	problemRows: number;
	problems: CsvWorkbookProblem[];
	createMissingParents: boolean;
	/** A date that reads both ways, and how the rows are read now. */
	dateQuestion?: string;
	dateOrder: DateOrder;
	/** What the rows look like when the dates are read the other way. */
	otherDateOrder?: Pick<CsvWorkbookView, 'ready' | 'missingParentRows' | 'problemRows' | 'problems'>;
	blocked?: string;
};

export type CsvWorkbookReport = {
	outcome: 'done' | 'stopped' | 'cancelled';
	tables: {
		table: string;
		label: string;
		total: number;
		added: number;
		parentsCreated: number;
		failed: number;
		notSent: number;
	}[];
	/** The failed rows of each sheet, with its own header for the error report. */
	sheets: { name: string; header: string[]; failures: FailedRow[] }[];
	error?: string;
	signInCanceled?: boolean;
};

export type CsvRollbackState = { phase: 'ready' | 'rolling-back' | 'rolled-back' } | { phase: 'failed'; error: string };
