import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { ColorThemePickerField } from '../components/color-theme-picker';
import { Divider, FormFieldGroup, FormRepeater } from '../components/form-groups';
import { Input } from '../components/input';
import { TermsOfServiceField } from '../components/terms-of-service-field';

const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.\n\n'.repeat(6);

const meta: Meta = {
	title: 'Forms/Composite Fields',
	parameters: { layout: 'centered' },
	decorators: [
		(Story) => (
			<div className="w-xl max-w-full">
				<Story />
			</div>
		),
	],
};

export default meta;
type Story = StoryObj;

export const Terms: Story = { render: () => <TermsOfServiceField content={LOREM} version="2.1" required /> };
export const TermsScrollToAccept: Story = { render: () => <TermsOfServiceField content={LOREM} requireScrollToBottom /> };
export const ThemePicker: Story = {
	decorators: [
		(Story) => (
			<div className="w-5xl max-w-full">
				<Story />
			</div>
		),
	],
	render: () => <ColorThemePickerField />,
};

export const NestedGroups: Story = {
	render: () => (
		<FormFieldGroup title="Company" description="Where invoices go" icon="building" variant="card">
			<Input aria-label="Company name" />
			<Divider label="Billing" variant="dashed" />
			<FormFieldGroup title="Contact" icon="user" collapsible>
				<Input aria-label="Email" />
			</FormFieldGroup>
		</FormFieldGroup>
	),
};

function RepeaterDemo() {
	const [items, setItems] = useState(['']);
	return (
		<FormRepeater
			title="Contacts"
			icon="users"
			itemLabel="Contact"
			emptyLabel="No contacts yet"
			count={items.length}
			renderItem={(index) => (
				<Input
					aria-label="Email"
					value={items[index]}
					onChange={(event) => setItems(items.map((item, position) => (position === index ? event.target.value : item)))}
				/>
			)}
			onAdd={() => setItems([...items, ''])}
			onRemove={(index) => setItems(items.filter((_, position) => position !== index))}
			onMove={(from, to) => {
				const next = [...items];
				next.splice(to, 0, ...next.splice(from, 1));
				setItems(next);
			}}
		/>
	);
}

export const Repeater: Story = { render: () => <RepeaterDemo /> };
