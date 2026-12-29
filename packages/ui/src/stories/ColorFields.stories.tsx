import type { Meta, StoryObj } from '@storybook/react-vite';

import { ColorPickerField, ColorTokenField } from '../components/color-fields';

const meta: Meta<typeof ColorPickerField> = {
	title: 'Forms/Color Fields',
	component: ColorPickerField,
	parameters: { layout: 'centered' },
	decorators: [
		(Story) => (
			<div className="w-80">
				<Story />
			</div>
		),
	],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Popover: Story = { args: { defaultValue: '#3B82F6' } };
export const Inline: Story = { args: { variant: 'inline', defaultValue: '#10B981' } };
export const InlineWithOpacity: Story = { args: { variant: 'inline', alpha: true, defaultValue: '#8B5CF6B3' } };
export const Empty: Story = {};
export const SwatchInput: Story = { render: () => <ColorTokenField variant="input" defaultValue="#3B82F6" /> };
export const Swatches: Story = { render: () => <ColorTokenField variant="swatches" defaultValue="#8B5CF6" /> };
export const Tokens: Story = { render: () => <ColorTokenField defaultValue="blue" /> };
