import type { LucideIcon } from 'lucide-react';

import type { NavCountValue } from '../workspace-kit/nav';

/** A view inside a page, nested under the page's row; drawn without an icon. */
export interface NavSubItem {
	id: string;
	label: string;
	href?: string;
	isActive?: boolean;
	disabled?: boolean;
	/** Quiet trailing count, e.g. open invoices. */
	count?: NavCountValue;
}

export interface NavItem {
	id: string;
	label: string;
	icon: LucideIcon;
	href?: string;
	isActive?: boolean;
	disabled?: boolean;
	/** Leads into the other lane (platform ↔ app); marked with an arrow so the crossing is never a surprise. */
	crossLane?: boolean;
	/** The page's views, nested under this row. The row itself leads to the first. */
	children?: NavSubItem[];
}

export interface NavGroup {
	id: string;
	label?: string;
	items: NavItem[];
	/** The scope the rows need is known to be missing (not merely loading): show only the section's own row, e.g. a create action. */
	unavailable?: boolean;
	/** The rows act on one selected entity whose switcher heads them; rendered as a scope card. */
	scoped?: boolean;
}

// Entity hierarchy types
export interface Entity {
	id: string;
	name: string;
	avatar?: string;
	metadata?: Record<string, unknown>;
}

export interface EntityLevel {
	id: string;
	label: string;
	labelPlural: string;
	entities: Entity[];
	activeEntityId: string | null;
	onEntityChange: (entityId: string) => void;
	onCreateNew?: () => void;
	createLabel?: string;
	/** Link to view all entities of this type */
	viewAllHref?: string;
}
