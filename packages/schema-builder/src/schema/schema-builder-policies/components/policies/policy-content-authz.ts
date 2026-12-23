import type { PolicyKnowMoreContent } from '@/blocks/schema/schema-builder-core/components/policies/policy-types';

/**
 * "Know More" content for the newer Authz policy types.
 */
export const AUTHZ_POLICY_KNOW_MORE_CONTENT: Record<string, PolicyKnowMoreContent> = {
	AuthzMemberOwner: {
		vibeCheck:
			"Your own records, inside your team. A user sees a row only when they own it and they are still a member of the team that the row belongs to. If someone leaves the team, their old rows stay behind, even the ones they wrote.",
		securityFeatures: ['Owner and Member Check', 'Access Ends With Membership', 'Team Scoped'],
		useCases: ['Team Drafts', 'Expense Claims', 'Personal Tasks in a Workspace'],
	},

	AuthzAppMemberOwner: {
		vibeCheck:
			'Your own records, for app members only. A user sees a row only when they own it and they are still a member of the app. If their app membership ends, they lose access to their rows too.',
		securityFeatures: ['Owner and Member Check', 'Access Ends With Membership', 'App Scoped'],
		useCases: ['Member Profiles', 'Saved Items', 'Personal Settings'],
	},

	AuthzPeerOwnership: {
		vibeCheck:
			"See what your teammates own. A user sees a row when the row's owner and the user are members of the same team. People outside that team never see it.",
		securityFeatures: ['Shared Team Check', 'Owner Based', 'Team Boundaries'],
		useCases: ['Team Activity Feeds', 'Colleague Profiles', 'Shared Calendars'],
	},

	AuthzNotReadOnly: {
		vibeCheck:
			'Stops read-only members from making changes. Members marked read-only in the team can still look, but they cannot add, edit, or delete rows. This rule does not check membership on its own, so pair it with Entity Membership.',
		securityFeatures: ['Read-only Guard', 'Write Protection', 'Pairs With Membership'],
		useCases: ['Viewer Seats', 'Auditor Access', 'Guest Members'],
	},

	AuthzRelatedMemberOwner: {
		vibeCheck:
			'Your own records, inside the team of a linked record. A user sees a row when they own it and they are a member of the team that a related row points to. If they leave that team, owning the row no longer gives them access.',
		securityFeatures: ['Owner and Member Check', 'Join-based Membership', 'Access Ends With Membership'],
		useCases: ['Comments on Team Projects', 'Notes on Shared Boards', 'Replies in Team Channels'],
	},

	AuthzRelatedPeerOwnership: {
		vibeCheck:
			"See what your teammates own, through a linked record. The owner is found on a related row, for example the sender of a message. A user sees the row when that owner and the user are members of the same team.",
		securityFeatures: ['Shared Team Check', 'Join-based Owner', 'Team Boundaries'],
		useCases: ['Message Attachments', 'Reactions', 'Read Receipts'],
	},

	AuthzValueAllowed: {
		vibeCheck:
			"Lets rows through only when a column holds an allowed value. You list the values, for example draft and live, and pick how to compare them. Rows with any other value stay hidden.",
		securityFeatures: ['Value Allow List', 'Array Comparisons', 'No Joins'],
		useCases: ['Status Filters', 'Visibility Levels', 'Allowed Categories'],
	},

	AuthzValueExists: {
		vibeCheck:
			'Lets rows through only when a matching row exists in another table. The two tables are joined on a column you pick. If there is no match, the row stays hidden.',
		securityFeatures: ['Existence Check', 'Join-based Access', 'Reference Guard'],
		useCases: ['Enabled Features', 'Active Subscriptions', 'Linked Approvals'],
	},

	AuthzValueMatch: {
		vibeCheck:
			"Lets rows through only when a matching row in another table also holds the right value. The tables are joined on a column you pick, and a column on the other table must match the values you allow.",
		securityFeatures: ['Join and Value Check', 'Array Comparisons', 'Reference Guard'],
		useCases: ['Access Channels', 'Plan Tiers', 'Approved Categories'],
	},

	AuthzFilePath: {
		vibeCheck:
			'Folder sharing for file storage. A user can open a file when someone shared its folder, or a folder above it, with them. The share must give the right permission and must not have expired. The storage module adds this rule to its file tables.',
		securityFeatures: ['Folder Shares', 'Per-action Permissions', 'Share Expiry'],
		useCases: ['Shared Folders', 'Client File Drops', 'Team Drives'],
	},

	AuthzColumnSecurity: {
		vibeCheck:
			'Guards writes to chosen columns. When someone sets a protected value, the write goes through only if they pass the rule you attach, for example being an app admin. Reads are not affected.',
		securityFeatures: ['Write Guard', 'Column Level', 'Nested Rules'],
		useCases: ['Publish Flags', 'Role Changes', 'Locked Fields'],
	},

	AuthzHumanOnly: {
		vibeCheck:
			'Only people, never machines. API keys and agents are turned away, even when they act for a user. Use it together with another rule that decides who gets in.',
		securityFeatures: ['No API Keys', 'No Agents', 'Pairs With Other Rules'],
		useCases: ['Account Settings', 'Payment Details', 'Sensitive Actions'],
	},

	AuthzDatabaseClaim: {
		vibeCheck:
			"Keeps a connection inside its own database. A row passes only when its database column matches the database that the session is bound to. A session with no database fails instead of reading nothing.",
		securityFeatures: ['Session Bound', 'Database Isolation', 'Fails Closed'],
		useCases: ['Cloud Function Access', 'Per-database Records', 'Service Connections'],
	},

	AuthzSystemOnly: {
		vibeCheck:
			'Only the system can do this. Triggers and background jobs pass, and normal user requests are denied. Use it for tables that only the platform writes to.',
		securityFeatures: ['System Role Only', 'No User Writes', 'Append-only Friendly'],
		useCases: ['Audit Logs', 'Usage Events', 'Job Results'],
	},
};
