import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { HoldToDeleteButton } from '../components/hold-to-delete-button';

const meta: Meta<typeof HoldToDeleteButton> = {
	title: 'UI/HoldToDeleteButton',
	component: HoldToDeleteButton,
	parameters: {
		layout: 'centered',
	},
	tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

function HoldToDeleteDemo() {
	const [deleting, setDeleting] = useState(false);
	return (
		<HoldToDeleteButton
			deleting={deleting}
			onComplete={() => {
				setDeleting(true);
				setTimeout(() => setDeleting(false), 1500);
			}}
		/>
	);
}

export const Default: Story = {
	render: () => <HoldToDeleteDemo />,
};

export const Deleting: Story = {
	render: () => <HoldToDeleteButton deleting onComplete={() => {}} />,
};

export const Disabled: Story = {
	render: () => <HoldToDeleteButton disabled onComplete={() => {}} />,
};
