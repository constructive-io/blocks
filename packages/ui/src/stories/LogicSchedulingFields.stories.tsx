import type { Meta, StoryObj } from '@storybook/react-vite';

import { AvailabilitySlots } from '../components/availability-slots';
import { ConditionBuilder } from '../components/condition-builder';
import { DurationPicker } from '../components/duration-picker';
import { FieldMapping } from '../components/field-mapping';
import { FormulaField } from '../components/formula-field';
import { KeyValuePairs } from '../components/key-value-pairs';
import { PermissionsMatrix } from '../components/permissions-matrix';
import { RangeSlider } from '../components/range-slider';
import { RecordTree } from '../components/record-tree';
import { SignaturePad } from '../components/signature-pad';
import { SlugField } from '../components/slug-field';
import { TimeZoneOverlap } from '../components/time-zone-overlap';
import { WeeklySchedule } from '../components/weekly-schedule';

const meta: Meta = {
	title: 'UI/Logic & Scheduling Fields',
	parameters: {
		layout: 'padded',
	},
};

export default meta;
type Story = StoryObj;

export const AllFields: Story = {
	render: () => (
		<div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 md:grid-cols-2">
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Weekly schedule</h3>
				<WeeklySchedule defaultValue={{ days: ['mon', 'wed', 'fri'], startTime: '09:00', endTime: '17:00' }} />
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Time-zone overlap</h3>
				<TimeZoneOverlap
					defaultValue={[
						{ id: 'sf', label: 'SF', abbreviation: 'PST', startHour: 9, endHour: 13 },
						{ id: 'nyc', label: 'NYC', abbreviation: 'EST', startHour: 11, endHour: 17 },
					]}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Availability slots</h3>
				<AvailabilitySlots
					slots={[
						{ id: '09:00', label: '9:00 AM', available: true },
						{ id: '10:30', label: '10:30 AM', available: true },
						{ id: '13:00', label: '1:00 PM', available: true },
						{ id: '14:30', label: '2:30 PM', available: false },
					]}
					defaultValue={['10:30']}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Duration picker</h3>
				<DurationPicker defaultValue={{ hours: 1, minutes: 30, seconds: 0 }} />
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Condition builder</h3>
				<ConditionBuilder
					fields={[
						{ value: 'status', label: 'Status', options: ['Active', 'Draft', 'Archived'] },
						{ value: 'score', label: 'Score' },
					]}
					defaultValue={{
						combinator: 'AND',
						rules: [
							{ id: 'r1', field: 'status', operator: 'eq', value: 'Active' },
							{ id: 'r2', field: 'score', operator: 'gte', value: '80' },
						],
					}}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Formula field</h3>
				<FormulaField
					variables={[
						{ name: 'price', label: 'Price', sampleValue: 48, tone: 'violet' },
						{ name: 'qty', label: 'Qty', sampleValue: 5, tone: 'success' },
					]}
					defaultValue={[
						{ id: 't1', kind: 'field', field: 'price', label: 'Price', tone: 'violet' },
						{ id: 't2', kind: 'operator', value: '*' },
						{ id: 't3', kind: 'field', field: 'qty', label: 'Qty', tone: 'success' },
					]}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Field mapping</h3>
				<FieldMapping
					sources={[
						{ id: 'first_name', label: 'first_name', icon: 'database' },
						{ id: 'email', label: 'email', icon: 'database' },
					]}
					targets={[
						{ id: 'name', label: 'Name', icon: 'text' },
						{ id: 'email', label: 'Email', icon: 'mail' },
					]}
					defaultValue={[
						{ source: 'first_name', target: 'email' },
						{ source: 'email', target: 'name' },
					]}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Permissions matrix</h3>
				<PermissionsMatrix
					roles={[
						{ id: 'owner', label: 'Owner', icon: 'crown' },
						{ id: 'editor', label: 'Editor', icon: 'users' },
						{ id: 'viewer', label: 'Viewer', icon: 'eye' },
					]}
					defaultValue={{
						owner: { read: true, write: true, delete: true },
						editor: { read: true, write: true, delete: false },
						viewer: { read: true, write: false, delete: false },
					}}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Key-value pairs</h3>
				<KeyValuePairs
					defaultValue={[
						{ id: 'kv-1', key: 'region', value: 'us-west' },
						{ id: 'kv-2', key: 'env', value: 'staging' },
					]}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Record tree</h3>
				<RecordTree
					nodes={[
						{
							id: 'workspace',
							label: 'Workspace',
							kind: 'folder',
							children: [
								{
									id: 'design',
									label: 'Design',
									kind: 'folder',
									children: [
										{ id: 'brand-kit', label: 'brand-kit', kind: 'record' },
										{ id: 'components', label: 'components', kind: 'record' },
									],
								},
							],
						},
					]}
					defaultValue={['components']}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Range slider</h3>
				<RangeSlider prefix="$" min={0} max={1000} step={25} defaultValue={[250, 750]} />
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Signature pad</h3>
				<SignaturePad height={120} showPrintName showSaveToggle />
			</div>
			<div className="flex flex-col gap-2">
				<h3 className="text-sm font-semibold">Slug field</h3>
				<SlugField
					prefix="constructive.io/"
					source="Quarterly Planning 2026"
					defaultValue="quarterly-planning-2026"
				/>
			</div>
		</div>
	),
};
